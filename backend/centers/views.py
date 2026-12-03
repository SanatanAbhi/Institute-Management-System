
# ============================================================
# CENTERS - VIEWS
# ASM (Acharya Skill Mission)
# ============================================================

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.generics import (
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
    RetrieveAPIView,
    ListAPIView,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from .models import (
    Center,
    CenterWallet,
    WalletTransaction,
    WalletRechargeRequest,
    ASMFinancialConfiguration,
)

from .serializers import (
    CenterSerializer,
    CenterCreateSerializer,
)

from .wallet_serializers import (
    CenterWalletSerializer,
    WalletTransactionSerializer,
    WalletRechargeRequestSerializer,
    CreateWalletRechargeRequestSerializer,
    SubmitWalletPaymentSerializer,
    ASMFinancialConfigurationSerializer,
)

from .permissions import (
    IsSuperAdmin,
    IsCenterOwner,
)

from .transaction_ids import generate_transaction_id
from .wallet_serializers import (
    WalletRechargeAdminReviewSerializer,
)

from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound, ValidationError

from django.db import transaction
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated

from .models import ASMPaymentConfiguration

from .wallet_serializers import ASMPaymentConfigurationSerializer

# ============================================================
# CENTER MANAGEMENT
# ============================================================

class CenterListCreateAPIView(ListCreateAPIView):
    """
    List all centers publicly.

    Only authenticated Super Admins can create centers.
    """

    queryset = Center.objects.all().order_by("-created_at")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return CenterCreateSerializer

        return CenterSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]

        return [
            IsAuthenticated(),
            IsSuperAdmin(),
        ]


class CenterDetailAPIView(RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update, or delete an individual center.

    Only Super Admins are allowed.
    """

    queryset = Center.objects.all()
    serializer_class = CenterSerializer

    lookup_field = "id"

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]


class CenterViewSet(ModelViewSet):
    """
    ViewSet for Super Admin center management.
    """

    queryset = Center.objects.all().order_by("-created_at")

    lookup_field = "id"

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    def get_serializer_class(self):
        if self.action == "create":
            return CenterCreateSerializer

        return CenterSerializer


# ============================================================
# CENTER WALLET DETAILS
# ============================================================

class CenterWalletAPIView(RetrieveAPIView):
    """
    Return the authenticated Center's own wallet.

    A Center cannot access another Center's wallet.
    """

    serializer_class = CenterWalletSerializer

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get_object(self):
        try:
            return CenterWallet.objects.select_related(
                "center"
            ).get(
                center__user=self.request.user
            )

        except CenterWallet.DoesNotExist:
            raise NotFound(
                "Wallet not found for this center."
            )


# ============================================================
# WALLET TRANSACTION HISTORY
# ============================================================

class WalletTransactionListAPIView(ListAPIView):
    """
    Return transaction history for the authenticated Center only.
    """

    serializer_class = WalletTransactionSerializer

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get_queryset(self):
        return (
            WalletTransaction.objects
            .filter(
                wallet__center__user=self.request.user
            )
            .select_related(
                "wallet",
                "wallet__center",
                "related_student",
            )
            .order_by("-created_at")
        )


# ============================================================
# WALLET RECHARGE REQUEST - CREATE / LIST
# ============================================================

class WalletRechargeRequestListCreateAPIView(ListCreateAPIView):
    """
    Allow a Center to:

    1. Create a wallet recharge request.
    2. View its own recharge requests.

    Creating a request does not credit the wallet.
    """

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get_queryset(self):
        return (
            WalletRechargeRequest.objects
            .filter(
                wallet__center__user=self.request.user
            )
            .select_related(
                "wallet",
                "wallet__center",
                "reviewed_by",
                "wallet_transaction",
            )
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.request.method == "POST":
            return CreateWalletRechargeRequestSerializer

        return WalletRechargeRequestSerializer

    @transaction.atomic
    def perform_create(self, serializer):
        """
        Create a recharge request for the logged-in Center.

        The wallet balance is not changed here.
        """

        try:
            wallet = (
                CenterWallet.objects
                .select_for_update()
                .select_related("center")
                .get(
                    center__user=self.request.user
                )
            )

        except CenterWallet.DoesNotExist:
            raise NotFound(
                "Wallet not found for this center."
            )

        request_id = generate_transaction_id(
            center=wallet.center,
            category="WALLETREQ",
        )

        recharge_request = WalletRechargeRequest.objects.create(
            wallet=wallet,
            request_id=request_id,
            amount=serializer.validated_data["amount"],
        )

        self.created_recharge_request = recharge_request

    def create(self, request, *args, **kwargs):
        """
        Create a recharge request and return its details.
        """

        serializer = self.get_serializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        self.perform_create(serializer)

        response_serializer = WalletRechargeRequestSerializer(
            self.created_recharge_request
        )

        return Response(
            {
                "message": (
                    "Recharge request created successfully. "
                    "Please complete the payment and submit "
                    "your payment reference."
                ),
                "recharge_request": response_serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )


# ============================================================
# WALLET PAYMENT REFERENCE SUBMISSION
# ============================================================

class SubmitWalletPaymentAPIView(APIView):
    """
    Allow a Center to submit its UPI payment reference.

    This does not verify the payment or credit the wallet.
    """

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    @transaction.atomic
    def post(self, request, pk):

        serializer = SubmitWalletPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        try:
            recharge_request = (
                WalletRechargeRequest.objects
                .select_for_update()
                .select_related(
                    "wallet",
                    "wallet__center",
                )
                .get(
                    pk=pk,
                    wallet__center__user=request.user,
                )
            )

        except WalletRechargeRequest.DoesNotExist:
            raise NotFound(
                "Recharge request not found."
            )

        if recharge_request.status != (
            WalletRechargeRequest.Status.PENDING
        ):
            return Response(
                {
                    "message": (
                        "Payment reference can only be "
                        "submitted for a pending recharge request."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        recharge_request.payment_reference = (
            serializer.validated_data["payment_reference"]
        )

        recharge_request.status = (
            WalletRechargeRequest.Status.PAYMENT_SUBMITTED
        )

        recharge_request.payment_submitted_at = timezone.now()

        try:
            # Nested atomic block creates a savepoint.
            with transaction.atomic():
                recharge_request.save(
                    update_fields=[
                        "payment_reference",
                        "status",
                        "payment_submitted_at",
                    ]
                )

        except IntegrityError:
            raise ValidationError(
                {
                    "payment_reference": (
                        "This UPI payment reference has already been used."
                    )
                }
            )

        return Response(
            {
                "message": (
                    "Payment reference submitted successfully. "
                    "Your payment is awaiting verification."
                ),
                "recharge_request": (
                    WalletRechargeRequestSerializer(
                        recharge_request
                    ).data
                ),
            },
            status=status.HTTP_200_OK,
        )

# ============================================================
# SUPER ADMIN - WALLET RECHARGE REQUEST MANAGEMENT
# ============================================================

class AdminWalletRechargeRequestListAPIView(ListAPIView):
    """
    Allow Super Admin to view submitted recharge requests.
    """

    serializer_class = WalletRechargeRequestSerializer

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    def get_queryset(self):
        return (
            WalletRechargeRequest.objects
            .filter(
                status=WalletRechargeRequest.Status.PAYMENT_SUBMITTED
            )
            .select_related(
                "wallet",
                "wallet__center",
                "reviewed_by",
                "wallet_transaction",
            )
            .order_by("created_at")
        )


class AdminWalletRechargeReviewAPIView(APIView):
    """
    Allow Super Admin to approve or reject a submitted recharge request.

    IMPORTANT:
    The Super Admin must independently verify the payment
    in the bank or UPI application before approving it.
    """

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    @transaction.atomic
    def post(self, request, pk):

        serializer = WalletRechargeAdminReviewSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data["action"]
        admin_note = serializer.validated_data.get(
            "admin_note", ""
        )

        # Step 1: Lock the recharge request.
        try:
            recharge_request = (
                WalletRechargeRequest.objects
                .select_for_update()
                .get(pk=pk)
            )
        except WalletRechargeRequest.DoesNotExist:
            raise NotFound("Recharge request not found.")

        # Step 2: Prevent repeated or invalid reviews.
        if recharge_request.status != (
            WalletRechargeRequest.Status.PAYMENT_SUBMITTED
        ):
            return Response(
                {
                    "message": (
                        "Only payment-submitted requests "
                        "can be reviewed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Step 3: Handle rejection.
        if action == "REJECT":

            recharge_request.status = (
                WalletRechargeRequest.Status.REJECTED
            )
            recharge_request.admin_note = admin_note
            recharge_request.reviewed_by = request.user
            recharge_request.reviewed_at = timezone.now()

            recharge_request.save(
                update_fields=[
                    "status",
                    "admin_note",
                    "reviewed_by",
                    "reviewed_at",
                ]
            )

            return Response(
                {
                    "message": "Recharge request rejected.",
                    "recharge_request": (
                        WalletRechargeRequestSerializer(
                            recharge_request
                        ).data
                    ),
                },
                status=status.HTTP_200_OK,
            )

        # Step 4: Lock the wallet before crediting it.
        wallet = (
            CenterWallet.objects
            .select_for_update()
            .get(pk=recharge_request.wallet_id)
        )

        # Step 5: Additional duplicate-credit protection.
        if recharge_request.wallet_transaction_id is not None:
            return Response(
                {
                    "message": (
                        "This recharge request already has "
                        "a wallet transaction."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Step 6: Update wallet balance.
        wallet.balance += recharge_request.amount
        wallet.save(update_fields=["balance", "updated_at"])

        # Step 7: Generate unique wallet transaction ID.
        transaction_id = generate_transaction_id(
            center=wallet.center,
            category="WALLET",
        )

        # Step 8: Create successful wallet transaction.
        wallet_transaction = WalletTransaction.objects.create(
            wallet=wallet,
            transaction_type=(
                WalletTransaction.TransactionType.RECHARGE
            ),
            amount=recharge_request.amount,
            balance_after=wallet.balance,
            status=WalletTransaction.Status.SUCCESS,
            transaction_id=transaction_id,
            description=(
                f"Wallet recharge approved. "
                f"Request ID: {recharge_request.request_id}"
            ),
        )

        # Step 9: Mark recharge request as approved.
        recharge_request.status = (
            WalletRechargeRequest.Status.APPROVED
        )
        recharge_request.admin_note = admin_note
        recharge_request.reviewed_by = request.user
        recharge_request.reviewed_at = timezone.now()
        recharge_request.wallet_transaction = wallet_transaction

        recharge_request.save(
            update_fields=[
                "status",
                "admin_note",
                "reviewed_by",
                "reviewed_at",
                "wallet_transaction",
            ]
        )

        return Response(
            {
                "message": "Recharge approved and wallet credited successfully.",
                "recharge_request": (
                    WalletRechargeRequestSerializer(
                        recharge_request
                    ).data
                ),
                "wallet": CenterWalletSerializer(wallet).data,
                "transaction": WalletTransactionSerializer(
                    wallet_transaction
                ).data,
            },
            status=status.HTTP_200_OK,
        )

# ============================================================
# CENTER - VIEW ACTIVE ASM PAYMENT CONFIGURATION
# ============================================================

class CenterPaymentConfigurationAPIView(APIView):
    """
    Allow authenticated Centers to view active ASM payment details.
    """

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get(self, request):
        configuration = (
            ASMPaymentConfiguration.objects
            .filter(is_active=True)
            .first()
        )

        if not configuration:
            return Response(
                {"message": "Payment details are currently unavailable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ASMPaymentConfigurationSerializer(configuration)

        return Response(serializer.data, status=status.HTTP_200_OK)


# ============================================================
# SUPER ADMIN - LIST AND CREATE PAYMENT CONFIGURATIONS
# ============================================================

class AdminPaymentConfigurationListCreateAPIView(ListCreateAPIView):

    serializer_class = ASMPaymentConfigurationSerializer

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    queryset = ASMPaymentConfiguration.objects.all()


# ============================================================
# SUPER ADMIN - UPDATE PAYMENT CONFIGURATION
# ============================================================

class AdminPaymentConfigurationDetailAPIView(RetrieveUpdateAPIView):

    serializer_class = ASMPaymentConfigurationSerializer

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    queryset = ASMPaymentConfiguration.objects.all()

    http_method_names = ["get", "patch", "head", "options"]


# ============================================================
# SUPER ADMIN - ACTIVATE PAYMENT CONFIGURATION
# ============================================================

class AdminActivatePaymentConfigurationAPIView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    @transaction.atomic
    def post(self, request, pk):

        # Lock payment configuration rows during activation.
        configurations = list(
            ASMPaymentConfiguration.objects
            .select_for_update()
            .order_by("id")
        )

        selected = next(
            (item for item in configurations if item.pk == pk),
            None,
        )

        if selected is None:
            raise NotFound("Payment configuration not found.")

        ASMPaymentConfiguration.objects.filter(
            is_active=True
        ).update(is_active=False)

        selected.is_active = True
        selected.save(update_fields=["is_active", "updated_at"])

        return Response(
            {
                "message": "Payment configuration activated successfully.",
                "configuration": ASMPaymentConfigurationSerializer(
                    selected
                ).data,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# SUPER ADMIN - ASM FINANCIAL CONFIGURATION
# ============================================================

class AdminFinancialConfigurationAPIView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    def get_configuration(self):
        configuration, created = (
            ASMFinancialConfiguration.objects.get_or_create(
                pk=1
            )
        )
        return configuration

    def get(self, request):
        configuration = self.get_configuration()

        serializer = ASMFinancialConfigurationSerializer(
            configuration
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        configuration = self.get_configuration()

        serializer = ASMFinancialConfigurationSerializer(
            configuration,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message": "ASM financial configuration updated successfully.",
                "configuration": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class CenterDashboardSummaryAPIView(APIView):
    """Return live, center-scoped figures for the Center Dashboard."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if getattr(request.user, "role", None) != "CENTER":
            return Response(
                {"detail": "Only center accounts can view this dashboard."},
                status=status.HTTP_403_FORBIDDEN,
            )

        center = getattr(request.user, "center_profile", None)
        if not center:
            return Response(
                {"detail": "Your account is not linked to a center."},
                status=status.HTTP_403_FORBIDDEN,
            )

        from decimal import Decimal
        from students.models import Student
        from admissions.models import Admission
        from batches.models import Batch
        from courses.models import Course
        from certificates.models import Certificate

        total_students = Student.objects.filter(center=center).count()
        confirmed_students = (
            Admission.objects.filter(center=center, status="CONFIRMED")
            .values("student_id")
            .distinct()
            .count()
        )
        active_courses = Course.objects.filter(status="ACTIVE").count()

        batch_qs = Batch.objects.filter(center=center)
        active_batches = batch_qs.filter(status="ACTIVE").count()
        total_batches = batch_qs.filter(status__in=["ACTIVE", "UPCOMING"]).count()

        cert_qs = Certificate.objects.filter(center=center)
        pending_certificates = cert_qs.filter(status=Certificate.PENDING).count()
        issued_certificates = cert_qs.filter(status=Certificate.ISSUED).count()

        raw_pending_fees = (
            Admission.objects.filter(center=center)
            .exclude(status="CANCELLED")
            .aggregate(total=Sum("pending_amount"))["total"]
        )
        pending_fees = (
            raw_pending_fees if raw_pending_fees is not None else Decimal("0.00")
        ).quantize(Decimal("0.01"))

        wallet = CenterWallet.objects.filter(center=center).first()
        wallet_balance = (
            wallet.balance if wallet is not None else Decimal("0.00")
        ).quantize(Decimal("0.01"))
        minimum_balance_required = Decimal("500.00")
        admission_eligible = wallet_balance >= minimum_balance_required

        return Response({
            "center_id": center.id,
            "center_name": center.center_name,
            "center_code": center.center_code,
            "total_students": total_students,
            "confirmed_students": confirmed_students,
            "active_courses": active_courses,
            "active_batches": active_batches,
            "total_batches": total_batches,
            "pending_certificates": pending_certificates,
            "issued_certificates": issued_certificates,
            "pending_fees": str(pending_fees),
            "wallet_balance": str(wallet_balance),
            "minimum_admission_balance": str(minimum_balance_required),
            "admission_eligible": admission_eligible,
        })


class CenterRecentActivityAPIView(APIView):
    """Return bounded, center-scoped recent activity records without duplicates."""
    permission_classes = [IsAuthenticated]

    PER_MODEL_LIMIT = 20
    RESPONSE_LIMIT = 30

    @staticmethod
    def _format_student_name(student):
        if not student:
            return "Student"
        full_name = " ".join(
            part.strip()
            for part in (
                getattr(student, "first_name", "") or "",
                getattr(student, "last_name", "") or "",
            )
            if part and part.strip()
        )
        return full_name or getattr(student, "registration_number", "") or "Student"

    @staticmethod
    def _format_course_name(course):
        if not course:
            return "Course"
        return (getattr(course, "course_name", "") or "").strip() or getattr(course, "course_code", "") or "Course"

    def get(self, request):
        if getattr(request.user, "role", None) != "CENTER":
            return Response(
                {"detail": "Only center accounts can view center activity."},
                status=status.HTTP_403_FORBIDDEN,
            )

        center = getattr(request.user, "center_profile", None)
        if not center:
            return Response(
                {"detail": "Your account is not linked to a center."},
                status=status.HTTP_403_FORBIDDEN,
            )

        from students.models import Student
        from admissions.models import Admission
        from fees.models import Fee
        from batches.models import Batch
        from attendance.models import Attendance
        from exams.models import Exam
        from results.models import Result
        from certificates.models import Certificate

        limit = self.PER_MODEL_LIMIT
        activities = []
        seen_ids = set()

        def append_activity(activity_id, title, description, timestamp, icon, color, bg):
            if not timestamp or activity_id in seen_ids:
                return
            seen_ids.add(activity_id)
            activities.append({
                "id": activity_id,
                "title": title,
                "description": description,
                "timestamp": timestamp.isoformat(),
                "icon": icon,
                "iconColor": color,
                "background": bg,
            })

        for obj in (
            Student.objects.filter(center=center)
            .select_related("course")
            .order_by("-created_at", "-pk")[:limit]
        ):
            append_activity(
                f"student-{obj.pk}",
                "New student registered",
                f"{self._format_student_name(obj)} · {self._format_course_name(obj.course)}",
                obj.created_at,
                "bi-person-plus-fill",
                "#2563EB",
                "#DBEAFE",
            )

        for obj in (
            Admission.objects.filter(center=center)
            .select_related("student", "course")
            .order_by("-created_at", "-pk")[:limit]
        ):
            append_activity(
                f"admission-{obj.pk}",
                "Admission created",
                f"{self._format_student_name(obj.student)} · {self._format_course_name(obj.course)} · {obj.status}",
                obj.created_at,
                "bi-file-earmark-plus",
                "#0891B2",
                "#CFFAFE",
            )

        for obj in (
            Fee.objects.filter(center=center)
            .select_related("student")
            .order_by("-created_at", "-pk")[:limit]
        ):
            append_activity(
                f"fee-{obj.pk}",
                "Fee payment recorded",
                f"₹{obj.amount} from {self._format_student_name(obj.student)} · {obj.payment_status}",
                obj.created_at,
                "bi-cash-stack",
                "#16A34A",
                "#DCFCE7",
            )

        for obj in (
            Batch.objects.filter(center=center)
            .select_related("course")
            .order_by("-created_at", "-pk")[:limit]
        ):
            batch_label = (obj.batch_name or "").strip() or (obj.batch_code or "Batch")
            append_activity(
                f"batch-{obj.pk}",
                "Batch created",
                f"{batch_label} · {self._format_course_name(obj.course)}",
                obj.created_at,
                "bi-collection-fill",
                "#9333EA",
                "#F3E8FF",
            )

        for obj in (
            Attendance.objects.filter(center=center)
            .select_related("student", "batch")
            .order_by("-created_at", "-pk")[:limit]
        ):
            batch_label = (getattr(obj.batch, "batch_name", "") or "").strip() or "Batch"
            append_activity(
                f"attendance-{obj.pk}",
                "Attendance updated",
                f"{self._format_student_name(obj.student)} · {batch_label} · {obj.status}",
                obj.created_at,
                "bi-calendar-check-fill",
                "#EA580C",
                "#FFEDD5",
            )

        for obj in (
            Exam.objects.filter(center=center)
            .select_related("batch")
            .order_by("-created_at", "-pk")[:limit]
        ):
            exam_title = (obj.title or "").strip() or "Exam"
            batch_label = (getattr(obj.batch, "batch_name", "") or "").strip() or "Batch"
            append_activity(
                f"exam-{obj.pk}",
                "Exam created",
                f"{exam_title} · {batch_label} · {obj.status}",
                obj.created_at,
                "bi-journal-text",
                "#7C3AED",
                "#EDE9FE",
            )

        for obj in (
            Result.objects.filter(center=center)
            .select_related("student", "exam")
            .order_by("-updated_at", "-created_at", "-pk")[:limit]
        ):
            exam_title = (getattr(obj.exam, "title", "") or "").strip() or "Exam"
            stamp = obj.updated_at or obj.created_at
            append_activity(
                f"result-{obj.pk}",
                "Result recorded",
                f"{self._format_student_name(obj.student)} · {exam_title} · {obj.result_status}",
                stamp,
                "bi-bar-chart-fill",
                "#0D9488",
                "#CCFBF1",
            )

        for obj in (
            Certificate.objects.filter(center=center)
            .select_related("student")
            .order_by("-updated_at", "-created_at", "-pk")[:limit]
        ):
            stamp = obj.updated_at or obj.created_at
            append_activity(
                f"certificate-{obj.pk}",
                "Certificate request updated",
                f"{self._format_student_name(obj.student)} · {obj.status}",
                stamp,
                "bi-award-fill",
                "#CA8A04",
                "#FEF9C3",
            )

        activities.sort(key=lambda item: item["timestamp"], reverse=True)
        return Response({"activities": activities[:self.RESPONSE_LIMIT]})
