import re

from decimal import Decimal
import os

from django.db import transaction
from django.core.files.base import ContentFile

from rest_framework import serializers

from .models import Admission
from students.models import Student
from courses.models import Course
from batches.models import Batch

from centers.signatures import ensure_center_director_signature
from centers.models import (
    CenterWallet,
    WalletTransaction,
    ASMFinancialConfiguration,
)

from centers.transaction_ids import generate_transaction_id

class AdmissionSerializer(serializers.ModelSerializer):

    # ----------------------------------------------------------
    # Read-only display fields
    # ----------------------------------------------------------

    student_name = serializers.SerializerMethodField()

    registration_number = serializers.CharField(
        source="student.registration_number",
        read_only=True
    )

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

    batch_code = serializers.CharField(
        source="batch.batch_code",
        read_only=True
    )

    center_name = serializers.CharField(
        source="center.center_name",
        read_only=True
    )

    def get_student_name(self, obj):
        return (
            f"{obj.student.first_name} "
            f"{obj.student.last_name}"
        ).strip()

    class Meta:

        model = Admission

        fields = [
            "id",
            "admission_number",

            "student",
            "student_name",
            "registration_number",

            "center",
            "center_name",

            "course",
            "course_name",
            "course_code",

            "batch",
            "batch_name",
            "batch_code",

            "admission_date",
            "status",

            "course_fee",
            "discount",
            "final_fee",
            "paid_amount",
            "pending_amount",
            "payment_status",

            "remarks",
            "student_declaration_accepted",
            "director_signature_snapshot",

            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "admission_number",
            "center",
            "center_name",
            "student_name",
            "registration_number",
            "course_name",
            "course_code",
            "batch_name",
            "batch_code",
            "student_declaration_accepted",
            "director_signature_snapshot",
            "final_fee",
            "pending_amount",
            "payment_status",
            "created_at",
            "updated_at",
        ]



class AdmissionCreateSerializer(serializers.ModelSerializer):

    class Meta:
        model = Admission

        fields = [
            "student",
            "course",
            "batch",
            "admission_date",
            "status",
            "course_fee",
            "discount",
            "paid_amount",
            "remarks",
            "student_declaration_accepted",
        ]

    def validate(self, attrs):

        request = self.context["request"]

        center = getattr(request.user, "center_profile", None)

        if center is None:
            raise serializers.ValidationError(
                "Center profile not found for this user."
            )
        ensure_center_director_signature(center)
        if not center.director_signature:
            raise serializers.ValidationError({
                "director_signature": "Director signature is missing from the Center profile. Ask Super Admin to update it before taking admissions."
            })

        student = attrs.get("student")
        course = attrs.get("course")
        batch = attrs.get("batch")

        admission_status = attrs.get("status", "CONFIRMED")

        if admission_status in ["CANCELLED", "COMPLETED"]:
            raise serializers.ValidationError({
                "status": "New admissions cannot start as cancelled or completed."
            })

        if student.center_id != center.id:
            raise serializers.ValidationError({
                "student": "Selected student does not belong to your center."
            })

        if student.course_id != course.id:
            raise serializers.ValidationError({
                "course": "Selected course does not match the student's course."
            })

        if batch.center_id != center.id:
            raise serializers.ValidationError({
                "batch": "Selected batch does not belong to your center."
            })

        if batch.course_id != course.id:
            raise serializers.ValidationError({
                "batch": "Selected batch does not belong to the selected course."
            })

        existing_admission = Admission.objects.filter(
            student=student,
            status__in=["PENDING", "CONFIRMED"]
        ).exists()

        if existing_admission:
            raise serializers.ValidationError({
                "student": "This student already has an active admission."
            })

        course_fee = attrs.get("course_fee", Decimal("0.00"))
        discount = attrs.get("discount", Decimal("0.00"))
        paid_amount = attrs.get("paid_amount", Decimal("0.00"))

        if course_fee < 0:
            raise serializers.ValidationError({
                "course_fee": "Course fee cannot be negative."
            })

        if discount < 0:
            raise serializers.ValidationError({
                "discount": "Discount cannot be negative."
            })

        if paid_amount < 0:
            raise serializers.ValidationError({
                "paid_amount": "Paid amount cannot be negative."
            })

        if not attrs.get("student_declaration_accepted", False):
            raise serializers.ValidationError({
                "student_declaration_accepted": "Student declaration and agreement must be accepted."
            })

        if discount > course_fee:
            raise serializers.ValidationError({
                "discount": "Discount cannot be greater than course fee."
            })

        final_fee = course_fee - discount

        if paid_amount > final_fee:
            raise serializers.ValidationError({
                "paid_amount": "Paid amount cannot be greater than final fee."
            })

        return attrs

    # ----------------------------------------------------------
    # CERTIFICATE FEE CALCULATION
    # ----------------------------------------------------------

    @staticmethod
    def get_certificate_fee(course, configuration):

        duration = str(course.duration).strip().lower()

        match = re.search(
            r"(\d+)\s*(months?|years?|yrs?)\b",
            duration
        )

        if not match:
            raise serializers.ValidationError({
                "course": (
                    f"Unsupported course duration: {course.duration}"
                )
            })

        duration_number = int(match.group(1))
        duration_unit = match.group(2)

        if duration_unit.startswith("year") or duration_unit.startswith("yr"):
            duration_months = duration_number * 12
        else:
            duration_months = duration_number

        if duration_months == 6:
            return configuration.certificate_fee_6_months

        if duration_months == 12:
            return configuration.certificate_fee_1_year

        raise serializers.ValidationError({
            "course": (
                f"No certificate fee rule exists for "
                f"{course.duration}."
            )
        })

    # ----------------------------------------------------------
    # ATOMIC ADMISSION + WALLET DEDUCTION
    # ----------------------------------------------------------

    @transaction.atomic
    def create(self, validated_data):

        request = self.context["request"]
        center = request.user.center_profile

        student = validated_data["student"]
        course = validated_data["course"]

        # Step 1: Lock student to prevent concurrent duplicate admissions.
        student = Student.objects.select_for_update().get(
            pk=student.pk
        )

        # Step 2: Recheck duplicate admission after obtaining the lock.
        if Admission.objects.filter(
            student=student,
            status__in=["PENDING", "CONFIRMED"]
        ).exists():

            raise serializers.ValidationError({
                "student": "This student already has an active admission."
            })

        # Step 3: Get and lock ASM financial configuration.
        ASMFinancialConfiguration.objects.get_or_create(pk=1)

        configuration = (
            ASMFinancialConfiguration.objects
            .select_for_update()
            .get(pk=1)
        )

        certificate_fee = self.get_certificate_fee(
            course,
            configuration
        )

        minimum_balance = configuration.minimum_admission_balance

        # Step 4: Lock center wallet.
        try:
            wallet = (
                CenterWallet.objects
                .select_for_update()
                .get(center=center)
            )
        except CenterWallet.DoesNotExist:
            raise serializers.ValidationError({
                "wallet": "Center wallet not found. Please contact Super Admin."
            })

        # Step 5: Check minimum required balance.
        if wallet.balance < minimum_balance:
            raise serializers.ValidationError({
                "wallet": (
                    f"Insufficient wallet balance. "
                    f"Your wallet must contain at least "
                    f"₹{minimum_balance:.2f} before admission. "
                    f"Current balance: ₹{wallet.balance:.2f}."
                )
            })

        # Step 6: Create admission first.
        # If anything below fails, the atomic transaction rolls it back.
        admission = Admission.objects.create(
            center=center,
            **validated_data
        )
        with center.director_signature.open("rb") as signature_file:
            admission.director_signature_snapshot.save(
                os.path.basename(center.director_signature.name),
                ContentFile(signature_file.read()),
                save=False,
            )
        admission.save(update_fields=["director_signature_snapshot", "updated_at"])

        # Step 7: Deduct certificate fee when fee is greater than zero.
        if certificate_fee > 0:

            wallet.balance -= certificate_fee

            wallet.save(
                update_fields=["balance", "updated_at"]
            )

            # Step 8: Generate transaction ID using existing system.
            transaction_id = generate_transaction_id(
                center=center,
                category="WALLET",
            )

            # Step 9: Create successful debit transaction.
            WalletTransaction.objects.create(
                wallet=wallet,
                transaction_type=WalletTransaction.TransactionType.PURCHASE,
                amount=certificate_fee,
                balance_after=wallet.balance,
                status=WalletTransaction.Status.SUCCESS,
                transaction_id=transaction_id,
                related_student=student,
                description=(
                    f"Certificate fee for admission "
                    f"{admission.admission_number}. "
                    f"Course: {course.course_name}. "
                    f"Duration: {course.duration}."
                ),
            )

        return admission


class AdmissionUpdateSerializer(serializers.ModelSerializer):

    class Meta:

        model = Admission

        fields = [
            "course",
            "batch",
            "admission_date",
            "status",
            "course_fee",
            "discount",
            "paid_amount",
            "remarks",
        ]

    def validate(self, attrs):

        admission = self.instance

        request = self.context["request"]

        center = getattr(
            request.user,
            "center_profile",
            None
        )

        if center is None:
            raise serializers.ValidationError(
                "Center profile not found for this user."
            )
        ensure_center_director_signature(center)

        # ------------------------------------------------------
        # Security check
        # ------------------------------------------------------

        if admission.center_id != center.id:
            raise serializers.ValidationError(
                "You cannot update this admission."
            )

        course = attrs.get(
            "course",
            admission.course
        )

        batch = attrs.get(
            "batch",
            admission.batch
        )

        # ------------------------------------------------------
        # Batch center validation
        # ------------------------------------------------------

        if batch.center_id != center.id:
            raise serializers.ValidationError({
                "batch": (
                    "Selected batch does not belong "
                    "to your center."
                )
            })

        # ------------------------------------------------------
        # Batch course validation
        # ------------------------------------------------------

        if batch.course_id != course.id:
            raise serializers.ValidationError({
                "batch": (
                    "Selected batch does not belong "
                    "to the selected course."
                )
            })

        # ------------------------------------------------------
        # Student course validation
        # ------------------------------------------------------

        if admission.student.course_id != course.id:
            raise serializers.ValidationError({
                "course": (
                    "Selected course does not match "
                    "the student's course."
                )
            })

        # ------------------------------------------------------
        # Fee validation
        # ------------------------------------------------------

        course_fee = attrs.get(
            "course_fee",
            admission.course_fee
        )

        discount = attrs.get(
            "discount",
            admission.discount
        )

        paid_amount = attrs.get(
            "paid_amount",
            admission.paid_amount
        )

        if course_fee < 0:
            raise serializers.ValidationError({
                "course_fee": "Course fee cannot be negative."
        })

        if discount < 0:
            raise serializers.ValidationError({
                "discount": "Discount cannot be negative."
            })

        if paid_amount < 0:
            raise serializers.ValidationError({
                "paid_amount": "Paid amount cannot be negative."
            })

        if discount > course_fee:
            raise serializers.ValidationError({
                "discount": (
                    "Discount cannot be greater "
                    "than course fee."
                )
            })

        final_fee = course_fee - discount

        if paid_amount > final_fee:
            raise serializers.ValidationError({
                "paid_amount": (
                    "Paid amount cannot be greater "
                    "than final fee."
                )
            })

        return attrs