
from django.db.models import Count, Sum, Q
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode

from rest_framework import serializers, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.filters import SearchFilter

from .models import User
from centers.models import Center
from centers.permissions import IsSuperAdmin
from courses.models import Course
from batches.models import Batch
from students.models import Student
from admissions.models import Admission
from fees.models import Fee
from attendance.models import Attendance
from exams.models import Exam
from results.models import Result
from certificates.models import Certificate
from applications.models import Application


class SuperAdminUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=False,
        style={"input_type": "password"},
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "role",
            "password",
            "is_active",
            "date_joined",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "date_joined",
            "created_at",
            "updated_at",
        ]

    def create(self, validated_data):
        password = validated_data.pop("password", None)

        user = User(**validated_data)

        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()

        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if password:
            instance.set_password(password)

        instance.save()
        return instance


class SuperAdminDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):

        # --------------------------------------------------
        # USER METRICS
        # --------------------------------------------------

        user_counts = User.objects.aggregate(
            total_users=Count("id"),
        )

        super_admins = User.objects.filter(
            role="SUPER_ADMIN"
        ).count()

        active_users = User.objects.filter(
            is_active=True
        ).count()

        # --------------------------------------------------
        # CENTER METRICS
        # --------------------------------------------------

        total_centers = Center.objects.count()

        active_centers = Center.objects.filter(
            status="ACTIVE"
        ).count()

        # --------------------------------------------------
        # STUDENT METRICS
        # --------------------------------------------------

        total_students = Student.objects.count()

        active_students = Student.objects.filter(
            status="ACTIVE"
        ).count()

        # --------------------------------------------------
        # COURSE METRICS
        # --------------------------------------------------

        total_courses = Course.objects.count()

        active_courses = Course.objects.filter(
            status="ACTIVE"
        ).count()

        # --------------------------------------------------
        # BATCH METRICS
        # --------------------------------------------------

        total_batches = Batch.objects.count()

        active_batches = Batch.objects.filter(
            status="ACTIVE"
        ).count()

        # --------------------------------------------------
        # ADMISSION METRICS
        # --------------------------------------------------

        total_admissions = Admission.objects.count()

        confirmed_admissions = Admission.objects.filter(
            status="CONFIRMED"
        ).count()

        # --------------------------------------------------
        # FEE METRICS
        # --------------------------------------------------

        fee_metrics = Fee.objects.aggregate(
            total_fee_collected=Sum(
                "amount",
                filter=Q(payment_status="SUCCESS"),
            )
        )

        total_fee_records = Fee.objects.count()

        successful_payments = Fee.objects.filter(
            payment_status="SUCCESS"
        ).count()

        pending_payments = Fee.objects.filter(
            payment_status="PENDING"
        ).count()

        # --------------------------------------------------
        # ATTENDANCE METRICS
        # --------------------------------------------------

        total_attendance_records = Attendance.objects.count()

        present_records = Attendance.objects.filter(
            status="PRESENT"
        ).count()

        # --------------------------------------------------
        # EXAM METRICS
        # --------------------------------------------------

        total_exams = Exam.objects.count()

        completed_exams = Exam.objects.filter(
            status="COMPLETED"
        ).count()

        scheduled_exams = Exam.objects.filter(
            status="SCHEDULED"
        ).count()

        # --------------------------------------------------
        # RESULT METRICS
        # --------------------------------------------------

        total_results = Result.objects.count()

        passed_results = Result.objects.filter(
            result_status="PASS"
        ).count()

        failed_results = Result.objects.filter(
            result_status="FAIL"
        ).count()

        # --------------------------------------------------
        # CERTIFICATE METRICS
        # --------------------------------------------------

        total_certificates = Certificate.objects.count()

        issued_certificates = Certificate.objects.filter(
            status="ISSUED"
        ).count()

        # --------------------------------------------------
        # APPLICATION METRICS
        # --------------------------------------------------

        total_applications = Application.objects.count()

        new_applications = Application.objects.filter(
            status="NEW"
        ).count()

        # --------------------------------------------------
        # RESPONSE
        # --------------------------------------------------

        return Response(
            {
                "message": (
                    "Super Admin dashboard data retrieved successfully."
                ),

                "total_users": user_counts["total_users"],
                "active_users": active_users,
                "super_admins": super_admins,

                "total_centers": total_centers,
                "centers": total_centers,
                "active_centers": active_centers,

                "total_students": total_students,
                "students": total_students,
                "active_students": active_students,

                "total_courses": total_courses,
                "active_courses": active_courses,

                "total_batches": total_batches,
                "active_batches": active_batches,

                "total_admissions": total_admissions,
                "confirmed_admissions": confirmed_admissions,

                "total_fee_records": total_fee_records,
                "successful_payments": successful_payments,
                "pending_payments": pending_payments,
                "total_fee_collected": (
                    fee_metrics["total_fee_collected"] or 0
                ),

                "total_attendance_records": total_attendance_records,
                "present_records": present_records,

                "total_exams": total_exams,
                "completed_exams": completed_exams,
                "scheduled_exams": scheduled_exams,

                "total_results": total_results,
                "passed_results": passed_results,
                "failed_results": failed_results,

                "total_certificates": total_certificates,
                "issued_certificates": issued_certificates,

                "total_applications": total_applications,
                "new_applications": new_applications,
            },
            status=status.HTTP_200_OK,
        )


class SuperAdminUserViewSet(viewsets.ModelViewSet):
    serializer_class = SuperAdminUserSerializer

    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]

    queryset = User.objects.all().order_by("-created_at")

    # Enable search through the API's ?search= parameter.
    filter_backends = [SearchFilter]

    search_fields = [
        "username",
        "first_name",
        "last_name",
        "email",
    ]


class PasswordResetRequestView(APIView):
    permission_classes = []
    authentication_classes = []

    def post(self, request):
        email = str(request.data.get("email", "")).strip()
        # Keep the response identical whether the address exists or not.
        user = User.objects.filter(email__iexact=email, is_active=True).first() if email else None
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
            reset_url = f"{frontend_url}/reset-password?uid={uid}&token={token}"
            send_mail(
                subject="ASM Password Reset",
                message=(
                    f"Hello {user.get_full_name() or user.username},\n\n"
                    f"Use this link to reset your ASM password: {reset_url}\n\n"
                    "If you did not request this, ignore this email."
                ),
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", None),
                recipient_list=[user.email],
                fail_silently=False,
            )
        return Response({"detail": "If an active account uses this email, a password reset link has been sent."}, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = []
    authentication_classes = []

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        password = request.data.get("password")
        if not uid or not token or not password:
            return Response({"detail": "Reset link and new password are required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None
        if not user or not default_token_generator.check_token(user, token):
            return Response({"detail": "This password reset link is invalid or has expired."}, status=status.HTTP_400_BAD_REQUEST)
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(password, user=user)
        except ValidationError as exc:
            return Response({"password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save(update_fields=["password"])
        return Response({"detail": "Your password has been reset successfully."}, status=status.HTTP_200_OK)


class SuperAdminFeeRecordsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        fees = Fee.objects.filter(payment_status="SUCCESS").select_related("student", "center", "admission", "admission__course").order_by("-payment_date", "-created_at")
        total = fees.aggregate(total=Sum("amount"))["total"] or 0
        successful_count = fees.count()
        records = [{
            "id": fee.id,
            "receipt_number": fee.receipt_number,
            "student_name": f"{fee.student.first_name} {fee.student.last_name}".strip(),
            "registration_number": fee.student.registration_number,
            "center_name": getattr(fee.center, "center_name", str(fee.center)),
            "course_name": getattr(fee.admission.course, "course_name", "") if fee.admission_id else "",
            "amount": str(fee.amount),
            "payment_date": fee.payment_date.isoformat(),
            "payment_mode": fee.payment_mode,
            "transaction_reference": fee.transaction_reference,
        } for fee in fees[:500]]
        return Response({"total_fee_collected": str(total), "successful_payments": successful_count, "records": records})
