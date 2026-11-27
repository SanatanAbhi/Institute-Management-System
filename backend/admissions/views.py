import secrets
import uuid
import re
import calendar
from datetime import date
from django.utils import timezone

from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateAPIView
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from courses.models import Course
from batches.models import Batch
from students.permissions import IsCenterOwner
from centers.signatures import ensure_center_director_signature
from students.serializers import CenterStudentCreateSerializer, CenterStudentSerializer
from .models import Admission
from .serializers import AdmissionSerializer, AdmissionCreateSerializer, AdmissionUpdateSerializer

class CenterAdmissionListCreateAPIView(ListCreateAPIView):
    """
    List all admissions belonging to the logged-in center
    and create a new admission.
    """

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get_queryset(self):

        center = self.request.user.center_profile

        queryset = (
            Admission.objects
            .filter(center=center)
            .select_related(
                "student",
                "center",
                "course",
                "batch",
            )
            .order_by("-created_at")
        )

        # ------------------------------------------------------
        # Search
        # ------------------------------------------------------

        search = self.request.query_params.get(
            "search"
        )

        if search:

            queryset = queryset.filter(
                student__first_name__icontains=search
            ) | queryset.filter(
                student__last_name__icontains=search
            ) | queryset.filter(
                student__registration_number__icontains=search
            ) | queryset.filter(
                admission_number__icontains=search
            ) | queryset.filter(
                course__course_name__icontains=search
            ) | queryset.filter(
                batch__batch_name__icontains=search
            )

        # ------------------------------------------------------
        # Status filter
        # ------------------------------------------------------

        status = self.request.query_params.get(
            "status"
        )

        if status:
            queryset = queryset.filter(
                status=status
            )

        # ------------------------------------------------------
        # Payment status filter
        # ------------------------------------------------------

        payment_status = self.request.query_params.get(
            "payment_status"
        )

        if payment_status:
            queryset = queryset.filter(
                payment_status=payment_status
            )

        return queryset.distinct()

    def get_serializer_class(self):

        if self.request.method == "POST":
            return AdmissionCreateSerializer

        return AdmissionSerializer


class CenterAdmissionDetailAPIView(
    RetrieveUpdateAPIView
):
    """
    View, update and delete a center's admission.
    """

    permission_classes = [
        IsAuthenticated,
        IsCenterOwner,
    ]

    def get_queryset(self):

        center = self.request.user.center_profile

        return (
            Admission.objects
            .filter(center=center)
            .select_related(
                "student",
                "center",
                "course",
                "batch",
            )
        )

    def get_serializer_class(self):

        if self.request.method in [
            "PUT",
            "PATCH",
        ]:
            return AdmissionUpdateSerializer

        return AdmissionSerializer

class CenterNewAdmissionAPIView(APIView):
    """Create the student and confirmed admission in one atomic operation."""
    permission_classes = [IsAuthenticated, IsCenterOwner]
    parser_classes = [MultiPartParser, FormParser]

    @transaction.atomic
    def post(self, request):
        center = getattr(request.user, "center_profile", None)
        if center is None:
            raise PermissionDenied("Center profile not found.")
        ensure_center_director_signature(center)
        if not center.director_signature:
            raise ValidationError({"director_signature": "Director signature was not found in the Center profile or its approved Apply Now application. Please contact Super Admin to verify the application record."})

        photo = request.FILES.get("photo")
        if not photo:
            raise ValidationError({"photo": "Student photo is required."})
        if not photo.name.lower().endswith((".jpg", ".jpeg")) or photo.content_type not in ("image/jpeg", "image/pjpeg"):
            raise ValidationError({"photo": "Student photo must be a JPG/JPEG file."})
        if photo.size > 250 * 1024:
            raise ValidationError({"photo": "Student photo must not exceed 250 KB."})

        course_id = request.data.get("course")
        try:
            course = Course.objects.get(pk=course_id, status="ACTIVE")
        except (Course.DoesNotExist, TypeError, ValueError):
            raise ValidationError({"course": "Select a valid active course."})

        # A Center does not need to purchase a course or select a batch.
        # Reuse its active batch for this course, or create one automatically.
        admission_date_raw = request.data.get("admission_date")
        try:
            batch_start = date.fromisoformat(admission_date_raw) if admission_date_raw else timezone.localdate()
        except (TypeError, ValueError):
            batch_start = timezone.localdate()

        batch = Batch.objects.filter(center=center, course=course, status="ACTIVE").order_by("-start_date").first()
        if batch is None:
            duration_match = re.search(r"(\d+)\s*(months?|years?|yrs?)\b", str(course.duration).strip().lower())
            if not duration_match:
                raise ValidationError({"course": f"Unsupported course duration: {course.duration}"})
            count = int(duration_match.group(1))
            unit = duration_match.group(2)
            months = count * 12 if unit.startswith("year") or unit.startswith("yr") else count
            month_index = batch_start.month - 1 + months
            end_year = batch_start.year + month_index // 12
            end_month = month_index % 12 + 1
            end_day = min(batch_start.day, calendar.monthrange(end_year, end_month)[1])
            batch_end = batch_start.replace(year=end_year, month=end_month, day=end_day)
            batch = Batch.objects.create(
                center=center,
                course=course,
                batch_name=f"{course.course_name} - {center.center_code}"[:100],
                start_date=batch_start,
                end_date=batch_end,
                capacity=30,
                status="ACTIVE",
            )
        batch_id = batch.pk

        username = f"asmstudent_{uuid.uuid4().hex[:12]}"
        student_payload = {
            "username": username,
            "password": secrets.token_urlsafe(24),
            "first_name": request.data.get("first_name", ""),
            "last_name": request.data.get("last_name", ""),
            "father_name": request.data.get("father_name", ""),
            "mother_name": request.data.get("mother_name", ""),
            "qualification": request.data.get("qualification", ""),
            "nationality": request.data.get("nationality", "Indian"),
            "photo": request.FILES.get("photo"),
            "date_of_birth": request.data.get("date_of_birth"),
            "gender": request.data.get("gender"),
            "email": request.data.get("email", ""),
            "phone": request.data.get("phone", ""),
            "alternate_phone": request.data.get("alternate_phone", ""),
            "address": request.data.get("address", ""),
            "state": request.data.get("state", "Bihar"),
            "district": request.data.get("district", ""),
            "city": request.data.get("city") or center.city,
            "pincode": request.data.get("pincode", ""),
            "course": course.pk,
            "batch": batch_id,
            "status": "ACTIVE",
        }
        student_serializer = CenterStudentCreateSerializer(data=student_payload, context={"request": request})
        student_serializer.is_valid(raise_exception=True)
        student = student_serializer.save()

        admission_payload = {
            "student": student.pk,
            "course": course.pk,
            "batch": batch_id,
            "admission_date": request.data.get("admission_date"),
            "status": "CONFIRMED",
            "course_fee": "0.00",
            "discount": "0.00",
            "paid_amount": "0.00",
            "remarks": request.data.get("remarks", ""),
            "student_declaration_accepted": str(request.data.get("student_declaration_accepted", "")).lower() in ("true", "1", "yes", "on"),
        }
        admission_serializer = AdmissionCreateSerializer(data=admission_payload, context={"request": request})
        admission_serializer.is_valid(raise_exception=True)
        admission = admission_serializer.save()



        return Response({
            "detail": "Student admission completed successfully.",
            "student": CenterStudentSerializer(student).data,
            "admission": AdmissionSerializer(admission).data,
        }, status=status.HTTP_201_CREATED)
