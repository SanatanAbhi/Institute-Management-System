import re
from rest_framework import serializers
from .models import CenterApplication


class CenterApplicationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = CenterApplication
        exclude = ["status", "rejection_reason", "reviewed_by", "reviewed_at", "created_center", "created_at", "updated_at"]

    def validate(self, attrs):
        if str(attrs.get("center_state", "Bihar")).strip().lower() != "bihar":
            raise serializers.ValidationError({"center_state": "ASM center applications are currently limited to Bihar."})
        if str(attrs.get("residential_state", "Bihar")).strip().lower() != "bihar":
            raise serializers.ValidationError({"residential_state": "This launch application is currently limited to Bihar."})
        for field in ("phone", "whatsapp", "second_contact"):
            value = attrs.get(field)
            if value and not re.fullmatch(r"[0-9]{10}", value):
                raise serializers.ValidationError({field: "Enter a valid 10-digit mobile number."})
        for field in ("center_pincode", "residential_pincode"):
            if not re.fullmatch(r"[0-9]{6}", attrs.get(field, "")):
                raise serializers.ValidationError({field: "Enter a valid 6-digit PIN code."})
        return attrs


class CenterApplicationAdminSerializer(serializers.ModelSerializer):
    reviewed_by_name = serializers.CharField(source="reviewed_by.username", read_only=True)
    created_center_code = serializers.CharField(source="created_center.center_code", read_only=True)

    class Meta:
        model = CenterApplication
        fields = "__all__"

    def get_fields(self):
        fields = super().get_fields()
        for field in fields.values():
            field.read_only = True
        return fields
