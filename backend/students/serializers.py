from django.db import transaction
import calendar
import re
from django.utils import timezone
from datetime import timedelta
from rest_framework import serializers

from .models import Student
from accounts.models import User


class CenterStudentSerializer(serializers.ModelSerializer):

    course_name = serializers.CharField(
        source="course.course_name",
        read_only=True
    )

    course_code = serializers.CharField(
        source="course.course_code",
        read_only=True
    )

    batch_name = serializers.CharField(
        source="batch.batch_name",
        read_only=True
    )

    username = serializers.CharField(
        source="user.username",
        read_only=True
    )

    course_duration_complete = serializers.SerializerMethodField()
    duration_completion_date = serializers.SerializerMethodField()
    certificate_eligible = serializers.SerializerMethodField()
    confirmed_on = serializers.SerializerMethodField()

    def get_confirmed_on(self, obj):
        admission = obj.admissions.filter(status="CONFIRMED").order_by("created_at").first()
        return admission.created_at.date().isoformat() if admission and admission.created_at else None

    def _duration_end_date(self, obj):
        admission = obj.admissions.filter(status__in=["CONFIRMED", "COMPLETED"]).order_by("admission_date").first()
        start = admission.admission_date if admission else obj.admission_date
        duration = str(obj.course.duration).strip().lower()
        match = re.search(r"(\d+)\s*(months?|years?|yrs?)\b", duration)
        if not match:
            return None
        count = int(match.group(1))
        unit = match.group(2)
        months = count * 12 if unit.startswith("year") or unit.startswith("yr") else count
        index = start.month - 1 + months
        year = start.year + index // 12
        month = index % 12 + 1
        day = min(start.day, calendar.monthrange(year, month)[1])
        return start.replace(year=year, month=month, day=day)

    def get_duration_completion_date(self, obj):
        value = self._duration_end_date(obj)
        return value.isoformat() if value else None

    def get_course_duration_complete(self, obj):
        value = self._duration_end_date(obj)
        return bool(value and timezone.localdate() >= value)

    def get_certificate_eligible(self, obj):
        value = self._duration_end_date(obj)
        today = timezone.localdate()
        return bool(value and value <= today <= value + timedelta(days=30))

    class Meta:
        model = Student

        fields = [
            "id",
            "username",
            "registration_number",
            "course_duration_complete",
            "duration_completion_date",
            "certificate_eligible",
            "confirmed_on",
            "first_name",
            "last_name",
            "father_name",
            "qualification",
            "nationality",
            "photo",
            "mother_name",
            "date_of_birth",
            "gender",
            "email",
            "phone",
            "alternate_phone",
            "address",
            "state",
            "district",
            "city",
            "pincode",
            "course",
            "course_name",
            "course_code",
            "batch",
            "batch_name",
            "admission_date",
            "status",
            "created_at",
            "updated_at",
        ]


class CenterStudentCreateSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        write_only=True,
        max_length=150
    )

    password = serializers.CharField(
        write_only=True,
        min_length=6
    )

    class Meta:
        model = Student

        fields = [
            "username",
            "password",
            "first_name",
            "last_name",
            "father_name",
            "qualification",
            "nationality",
            "photo",
            "mother_name",
            "date_of_birth",
            "gender",
            "email",
            "phone",
            "alternate_phone",
            "address",
            "state",
            "district",
            "city",
            "pincode",
            "course",
            "batch",
            "status",
        ]

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "This username already exists."
            )

        return value

    def validate(self, attrs):

        center = self.context["request"].user.center_profile

        if str(attrs.get("state", "Bihar")).strip().lower() != "bihar":
            raise serializers.ValidationError({"state": "Student registrations are currently limited to Bihar."})

        batch = attrs.get("batch")
        course = attrs.get("course")

        if batch:

            if batch.center_id != center.id:
                raise serializers.ValidationError({
                    "batch": "Selected batch does not belong to your center."
                })

            if batch.course_id != course.id:
                raise serializers.ValidationError({
                    "batch": "Selected batch does not belong to the selected course."
                })

        return attrs

        self.context["request"].user.center_profile

        batch = attrs.get("batch")
        course = attrs.get("course")

        if batch:

            if batch.center_id != center.id:
                raise serializers.ValidationError({
                    "batch": "Selected batch does not belong to your center."
                })

            if batch.course_id != course.id:
                raise serializers.ValidationError({
                    "batch": "Selected batch does not belong to the selected course."
                })

        return attrs

    @transaction.atomic
    def create(self, validated_data):

        username = validated_data.pop("username")
        password = validated_data.pop("password")

        center = self.context["request"].user.center_profile

        user = User.objects.create_user(
            username=username,
            password=password,
            role="STUDENT"
        )

        student = Student.objects.create(
            user=user,
            center=center,
            **validated_data
        )

        return student