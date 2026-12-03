from rest_framework import serializers
from .models import Course


class CourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = [
            "id", "course_code", "course_name", "duration", "fee",
            "status", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_fee(self, value):
        if value < 0:
            raise serializers.ValidationError("Fee cannot be negative.")
        return value

    def validate_course_code(self, value):
        return value.strip().upper()

    def validate_course_name(self, value):
        return value.strip()

    def validate_duration(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Duration is required.")
        return value


from .models import CourseSubject

class CourseSubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseSubject
        fields = ["id", "course", "name", "maximum_marks", "minimum_marks", "display_order", "is_active"]
        read_only_fields = ["id", "course"]

    def validate(self, attrs):
        maximum = attrs.get("maximum_marks", getattr(self.instance, "maximum_marks", 100))
        minimum = attrs.get("minimum_marks", getattr(self.instance, "minimum_marks", 0))
        if maximum <= 0:
            raise serializers.ValidationError({"maximum_marks": "Maximum marks must be greater than zero."})
        if minimum < 0 or minimum > maximum:
            raise serializers.ValidationError({"minimum_marks": "Minimum marks cannot exceed maximum marks."})
        return attrs
