from django.utils import timezone
from rest_framework import serializers

from .models import Certificate, CertificateTemplate, TypingCertificate

class CertificateSerializer(serializers.ModelSerializer):

    completion_date = serializers.DateField(read_only=True)
    center_name = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    father_name = serializers.SerializerMethodField()
    student_registration_number = serializers.SerializerMethodField()
    course_name = serializers.SerializerMethodField()
    result_status = serializers.SerializerMethodField()
    result_grade = serializers.SerializerMethodField()
    result_percentage = serializers.SerializerMethodField()
    issued_by_name = serializers.SerializerMethodField()
    official_percentage = serializers.SerializerMethodField()
    verified_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Certificate

        fields = [
            "id",

            # Center
            "center",
            "center_name",

            # Student
            "student",
            "student_name",
            "father_name",
            "student_registration_number",

            # Course
            "course",
            "course_name",

            # Result
            "result",
            "result_status",
            "result_grade",
            "result_percentage",
            "official_percentage",

            # Percentage verification
            "submitted_percentage",
            "verified_percentage",
            "verification_status",
            "verified_by",
            "verified_by_name",
            "verified_at",
            "verification_notes",
            "declaration_accepted",

            # Certificate details
            "certificate_number",
            "completion_date",
            "issue_date",
            "grade",
            "percentage",
            "status",
            "remarks",

            # Request and approval
            "requested_by",
            "approved_by",
            "approved_at",
            "rejection_reason",

            # Template and generated document
            "template",
            "marksheet_template",
            "generated_file",
            "generated_marksheet_file",

            "marksheet_template",
            "generated_marksheet_file",

            # Issuance details
            "issued_by",
            "issued_by_name",

            # Timestamps
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "center",
            "center_name",

            "student_name",
            "father_name",
            "student_registration_number",
            "course_name",

            "result_status",
            "result_grade",
            "result_percentage",
            "official_percentage",
            "verified_percentage",
            "verification_status",
            "verified_by",
            "verified_by_name",
            "verified_at",
            "verification_notes",

            "certificate_number",
            "issue_date",
            "grade",
            "percentage",

            "status",
            "requested_by",
            "approved_by",
            "approved_at",
            "rejection_reason",

            "template",
            "marksheet_template",
            "generated_file",
            "generated_marksheet_file",

            "marksheet_template",
            "generated_marksheet_file",

            "issued_by",
            "issued_by_name",

            "created_at",
            "updated_at",
        ]

    def get_center_name(self, obj):
        return str(obj.center)

    def get_student_name(self, obj):

        student = obj.student

        full_name = (
            f"{student.first_name} {student.last_name}"
        ).strip()

        return full_name or str(student)

    def get_father_name(self, obj):
        return getattr(obj.student, "father_name", "") or ""

    def get_student_registration_number(self, obj):

        return getattr(
            obj.student,
            "registration_number",
            None,
        )

    def get_course_name(self, obj):

        return getattr(
            obj.course,
            "course_name",
            str(obj.course),
        )

    def get_result_status(self, obj):
        return obj.result.get_result_status_display() if obj.result_id else None

    def get_result_grade(self, obj):
        return obj.grade

    def get_result_percentage(self, obj):
        return obj.percentage

    def get_official_percentage(self, obj):
        return obj.verified_percentage

    def get_verified_by_name(self, obj):
        if not obj.verified_by:
            return None
        return obj.verified_by.get_full_name() or obj.verified_by.username

    def get_issued_by_name(self, obj):

        if not obj.issued_by:
            return None

        full_name = (
            f"{obj.issued_by.first_name} "
            f"{obj.issued_by.last_name}"
        ).strip()

        return full_name or obj.issued_by.username

    def validate(self, attrs):

        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError(
                "Authentication is required."
            )

        user = request.user

        if getattr(user, "role", None) != "CENTER":
            raise serializers.ValidationError(
                "Only Center users can manage certificates."
            )

        center = getattr(user, "center_profile", None)

        if center is None:
            raise serializers.ValidationError(
                "No center is associated with this account."
            )

        student = attrs.get(
            "student",
            getattr(self.instance, "student", None),
        )

        course = attrs.get(
            "course",
            getattr(self.instance, "course", None),
        )

        completion_date = attrs.get(
            "completion_date",
            getattr(self.instance, "completion_date", None),
        )

        issue_date = attrs.get(
            "issue_date",
            getattr(self.instance, "issue_date", None),
        )

        status = attrs.get(
            "status",
            getattr(self.instance, "status", Certificate.DRAFT),
        )

        if student is None:
            raise serializers.ValidationError({
                "student": "A student must be selected."
            })

        if course is None:
            raise serializers.ValidationError({
                "course": "A course must be selected."
            })

        if student.center_id != center.id:
            raise serializers.ValidationError({
                "student": (
                    "Selected student does not belong "
                    "to your center."
                )
            })

        student_course_id = getattr(student, "course_id", None)

        if (
            student_course_id is not None
            and student_course_id != course.id
        ):
            raise serializers.ValidationError({
                "course": (
                    "Selected course does not match "
                    "the student's course."
                )
            })

        submitted_percentage = attrs.get(
            "submitted_percentage",
            getattr(self.instance, "submitted_percentage", None),
        )

        if submitted_percentage is None:
            raise serializers.ValidationError({
                "submitted_percentage": (
                    "Please enter the student's percentage."
                )
            })

        if submitted_percentage < 0 or submitted_percentage > 100:
            raise serializers.ValidationError({
                "submitted_percentage": (
                    "Percentage must be between 0 and 100."
                )
            })

        declaration_accepted = attrs.get(
            "declaration_accepted",
            getattr(self.instance, "declaration_accepted", False),
        )

        if not declaration_accepted:
            raise serializers.ValidationError({
                "declaration_accepted": (
                    "Please accept the declaration before "
                    "submitting the request."
                )
            })

        if (
            self.instance
            and self.instance.status != Certificate.REJECTED
            and self.instance.submitted_percentage is not None
        ):
            incoming = attrs.get(
                "submitted_percentage",
                self.instance.submitted_percentage,
            )

            if incoming != self.instance.submitted_percentage:
                raise serializers.ValidationError({
                    "submitted_percentage": (
                        "The original submitted percentage "
                        "cannot be changed."
                    )
                })

        if (
            completion_date
            and completion_date > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "completion_date": (
                    "Completion date cannot be in the future."
                )
            })

        if (
            status == Certificate.ISSUED
            and issue_date
            and completion_date
            and issue_date < completion_date
        ):
            raise serializers.ValidationError({
                "issue_date": (
                    "Issue date cannot be before "
                    "the completion date."
                )
            })

        if (
            status == Certificate.ISSUED
            and issue_date
            and issue_date > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "issue_date": (
                    "Issue date cannot be in the future."
                )
            })

        duplicate_query = Certificate.objects.filter(
            student=student,
            course=course,
        )

        if self.instance:
            duplicate_query = duplicate_query.exclude(
                pk=self.instance.pk
            )

        if duplicate_query.exists():
            raise serializers.ValidationError({
                "student": (
                    "A certificate already exists "
                    "for this student and course."
                )
            })

        return attrs

    def create(self, validated_data):

        request = self.context["request"]
        user = request.user

        center = getattr(user, "center_profile", None)

        if center is None:
            raise serializers.ValidationError(
                "No center is associated with this account."
            )

        validated_data["center"] = center
        validated_data["requested_by"] = user
        validated_data["issued_by"] = None
        validated_data["status"] = Certificate.PENDING
        validated_data["verification_status"] = Certificate.VERIFICATION_PENDING

        return Certificate.objects.create(**validated_data)

    def update(self, instance, validated_data):

        if instance.status not in [
            Certificate.DRAFT,
            Certificate.REJECTED,
        ]:
            raise serializers.ValidationError(
                "This certificate request can no longer be edited."
            )

        for field, value in validated_data.items():
            setattr(instance, field, value)

        instance.status = Certificate.PENDING
        instance.verification_status = Certificate.VERIFICATION_PENDING
        instance.verified_percentage = None
        instance.verified_by = None
        instance.verified_at = None
        instance.verification_notes = ""
        instance.rejection_reason = ""
        instance.requested_by = self.context["request"].user
        instance.issued_by = None

        instance.save()

        return instance



class CertificateTemplateSerializer(serializers.ModelSerializer):

    class Meta:
        model = CertificateTemplate

        fields = [
            "id",
            "name",
            "document_type",
            "background_file",
            "layout_config",
            "is_active",
            "uploaded_by",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_active",
            "uploaded_by",
            "created_at",
            "updated_at",
        ]

    def validate_background_file(self, file):
        allowed_extensions = [".pdf", ".png", ".jpg", ".jpeg"]
        extension = file.name.lower().rsplit(".", 1)[-1]

        if f".{extension}" not in allowed_extensions:
            raise serializers.ValidationError(
                "Only PDF, PNG, JPG and JPEG files are allowed."
            )

        return file


class TypingCertificateSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    registration_number = serializers.CharField(source="student.registration_number", read_only=True)
    center_name = serializers.CharField(source="center.center_name", read_only=True)

    class Meta:
        model = TypingCertificate
        fields = [
            "id", "student", "student_name", "registration_number",
            "center", "center_name", "certificate_number", "generated_file",
            "issue_date", "is_active", "uploaded_by", "created_at",
        ]
        read_only_fields = ["id", "student", "student_name", "registration_number", "center", "center_name", "uploaded_by", "created_at"]

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip()

    def validate_generated_file(self, value):
        if not value.name.lower().endswith(".pdf"):
            raise serializers.ValidationError("Typing Certificate must be uploaded as a PDF file.")
        return value
