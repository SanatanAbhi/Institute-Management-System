
from decimal import Decimal

from django.conf import settings
from rest_framework import serializers
from .models import ASMFinancialConfiguration

from .models import (
    CenterWallet,
    WalletTransaction,
    WalletRechargeRequest,
    ASMPaymentConfiguration,
)


# ============================================================
# CENTER WALLET SERIALIZER
# ============================================================

class CenterWalletSerializer(serializers.ModelSerializer):
    center_code = serializers.CharField(
        source="center.center_code",
        read_only=True,
    )

    center_name = serializers.CharField(
        source="center.center_name",
        read_only=True,
    )
    center_place = serializers.CharField(source="center.city", read_only=True)
    director_signature = serializers.SerializerMethodField()
    certificate_fee_6_months = serializers.SerializerMethodField()
    certificate_fee_1_year = serializers.SerializerMethodField()

    def get_certificate_fee_6_months(self, obj):
        config = ASMFinancialConfiguration.objects.filter(pk=1).first()
        return str(config.certificate_fee_6_months if config else "200.00")

    def get_certificate_fee_1_year(self, obj):
        config = ASMFinancialConfiguration.objects.filter(pk=1).first()
        return str(config.certificate_fee_1_year if config else "300.00")

    def get_director_signature(self, obj):
        request = self.context.get("request")
        if not obj.center.director_signature:
            return None
        url = obj.center.director_signature.url
        return request.build_absolute_uri(url) if request else url

    class Meta:
        model = CenterWallet
        fields = [
            "id",
            "center",
            "center_code",
            "center_name",
            "center_place",
            "director_signature",
            "certificate_fee_6_months",
            "certificate_fee_1_year",
            "balance",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


# ============================================================
# WALLET TRANSACTION SERIALIZER
# ============================================================

class WalletTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = WalletTransaction
        fields = [
            "id",
            "transaction_id",
            "transaction_type",
            "amount",
            "balance_after",
            "status",
            "description",
            "related_student",
            "created_at",
        ]
        read_only_fields = fields


# ============================================================
# WALLET RECHARGE REQUEST SERIALIZER
# Used for viewing recharge requests
# ============================================================

class WalletRechargeRequestSerializer(serializers.ModelSerializer):
    center_id = serializers.IntegerField(
        source="wallet.center.id",
        read_only=True,
    )

    center_name = serializers.CharField(
        source="wallet.center.center_name",
        read_only=True,
    )

    center_code = serializers.CharField(
        source="wallet.center.center_code",
        read_only=True,
    )

    class Meta:
        model = WalletRechargeRequest
        fields = [
            "id",
            "request_id",
            "center_id",
            "center_name",
            "center_code",
            "amount",
            "status",
            "payment_reference",
            "admin_note",
            "created_at",
            "payment_submitted_at",
            "reviewed_at",
        ]
        read_only_fields = fields


# ============================================================
# CREATE WALLET RECHARGE REQUEST SERIALIZER
# Used when a Center creates a recharge request
# ============================================================

class CreateWalletRechargeRequestSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )

    class Meta:
        model = WalletRechargeRequest
        fields = [
            "amount",
        ]


    def validate_amount(self, value):
        minimum_amount = (
            ASMFinancialConfiguration.objects
            .filter(pk=1)
            .values_list("minimum_recharge_amount", flat=True)
            .first()
        )

        # Default amount if financial configuration
        # has not been created yet.
        if minimum_amount is None:
            minimum_amount = Decimal("200.00")

        if value < minimum_amount:
            raise serializers.ValidationError(
                f"Minimum wallet recharge amount is ₹{minimum_amount}."
            )

        return value



# ============================================================
# SUBMIT WALLET PAYMENT REFERENCE SERIALIZER
# ============================================================

class SubmitWalletPaymentSerializer(serializers.Serializer):
    payment_reference = serializers.CharField(
        max_length=100,
        trim_whitespace=True,
    )

    def validate_payment_reference(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "UPI payment reference is required."
            )

        duplicate_exists = WalletRechargeRequest.objects.filter(
            payment_reference=value
        ).exists()

        if duplicate_exists:
            raise serializers.ValidationError(
                "This UPI payment reference has already been used."
            )

        return value


# ============================================================
# SUPER ADMIN - REVIEW WALLET RECHARGE SERIALIZER
# ============================================================

class WalletRechargeAdminReviewSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=[
            ("APPROVE", "Approve"),
            ("REJECT", "Reject"),
        ]
    )

    admin_note = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        trim_whitespace=True,
    )


# ============================================================
# ASM PAYMENT CONFIGURATION SERIALIZER
# ============================================================

class ASMPaymentConfigurationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ASMPaymentConfiguration
        fields = [
            "id",
            "bank_name",
            "account_holder_name",
            "account_number",
            "ifsc_code",
            "branch_name",
            "upi_id",
            "qr_code",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_active",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        bank_name = attrs.get(
            "bank_name",
            getattr(self.instance, "bank_name", ""),
        )

        account_number = attrs.get(
            "account_number",
            getattr(self.instance, "account_number", ""),
        )

        ifsc_code = attrs.get(
            "ifsc_code",
            getattr(self.instance, "ifsc_code", ""),
        )

        upi_id = attrs.get(
            "upi_id",
            getattr(self.instance, "upi_id", ""),
        )

        has_bank_details = all([
            bank_name,
            account_number,
            ifsc_code,
        ])

        has_upi = bool(upi_id)

        if not has_bank_details and not has_upi:
            raise serializers.ValidationError(
                "Provide complete bank details or a UPI ID."
            )

        return attrs



class ASMFinancialConfigurationSerializer(serializers.ModelSerializer):

    class Meta:
        model = ASMFinancialConfiguration
        fields = [
            "id",
            "minimum_recharge_amount",
            "minimum_admission_balance",
            "certificate_fee_6_months",
            "certificate_fee_1_year",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate_minimum_recharge_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Minimum recharge amount must be greater than zero."
            )
        return value

    def validate_minimum_admission_balance(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Minimum admission balance cannot be negative."
            )
        return value

    def validate_certificate_fee_6_months(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Certificate fee cannot be negative."
            )
        return value

    def validate_certificate_fee_1_year(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Certificate fee cannot be negative."
            )
        return value
