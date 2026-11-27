from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView

from centers.models import Center, CenterWallet
from .models import Application, CenterApplication
from .serializers import ApplicationCreateSerializer
from .center_serializers import CenterApplicationCreateSerializer, CenterApplicationAdminSerializer

User = get_user_model()


class PublicApplicationCreateAPIView(generics.CreateAPIView):
    queryset = Application.objects.all()
    serializer_class = ApplicationCreateSerializer
    permission_classes = [permissions.AllowAny]


class PublicCenterApplicationCreateAPIView(generics.CreateAPIView):
    queryset = CenterApplication.objects.all()
    serializer_class = CenterApplicationCreateSerializer
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]


class SuperAdminCenterApplicationListAPIView(generics.ListAPIView):
    serializer_class = CenterApplicationAdminSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can review center applications.")
        queryset = CenterApplication.objects.select_related("reviewed_by", "created_center")
        status_filter = self.request.query_params.get("status")
        return queryset.filter(status=status_filter) if status_filter else queryset


class SuperAdminApproveCenterApplicationAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can approve center applications.")
        application = CenterApplication.objects.select_for_update().get(pk=pk)
        if application.status != "PENDING":
            return Response({"detail": "Only pending applications can be approved."}, status=status.HTTP_400_BAD_REQUEST)

        username = str(request.data.get("username", "")).strip()
        password = request.data.get("password", "")
        if not username:
            raise ValidationError({"username": "Director login username is required."})
        if User.objects.filter(username=username).exists():
            raise ValidationError({"username": "This username is already in use."})
        if User.objects.filter(email__iexact=application.email).exists() or Center.objects.filter(email__iexact=application.email).exists():
            raise ValidationError({"email": "This email is already associated with an account or center."})
        if Center.objects.filter(center_name__iexact=application.center_name).exists():
            raise ValidationError({"center_name": "A center with this name already exists."})
        try:
            validate_password(password)
        except DjangoValidationError as exc:
            raise ValidationError({"password": list(exc.messages)})

        user = User(username=username, email=application.email, role="CENTER", is_active=True,
                    first_name=application.director_name.split(" ")[0], last_name=" ".join(application.director_name.split(" ")[1:]))
        user.set_password(password)
        user.save()

        center = Center.objects.create(
            user=user,
            center_name=application.center_name,
            owner_name=application.director_name,
            owner_photo=application.director_photo,
            email=application.email,
            phone=application.phone,
            address=", ".join([application.center_place, application.center_block, application.center_post_office, application.center_police_station]),
            state=application.center_state,
            district=application.center_district,
            city=application.center_place,
            pincode=application.center_pincode,
            director_signature=application.director_signature,
            director_father_name=application.father_name,
            director_date_of_birth=application.date_of_birth,
            whatsapp=application.whatsapp,
            residential_state=application.residential_state,
            residential_district=application.residential_district,
            residential_village=application.residential_village,
            residential_block=application.residential_block,
            residential_post_office=application.residential_post_office,
            residential_police_station=application.residential_police_station,
            residential_pincode=application.residential_pincode,
            second_contact=application.second_contact,
            computer_count=application.computer_count,
            internet_available=application.internet_available,
            classroom_count=application.classroom_count,
            other_facilities=application.other_facilities,
            status="ACTIVE",
        )
        CenterWallet.objects.create(center=center, balance="0.00")
        application.status = "APPROVED"
        application.reviewed_by = request.user
        application.reviewed_at = timezone.now()
        application.created_center = center
        application.rejection_reason = ""
        application.save(update_fields=["status", "reviewed_by", "reviewed_at", "created_center", "rejection_reason", "updated_at"])
        return Response({"detail": "Center approved and Director credentials provisioned.", "center_id": center.id, "center_code": center.center_code, "username": username}, status=status.HTTP_200_OK)


class SuperAdminRejectCenterApplicationAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can reject center applications.")
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "A rejection reason is required."})
        application = CenterApplication.objects.get(pk=pk)
        if application.status != "PENDING":
            return Response({"detail": "Only pending applications can be rejected."}, status=status.HTTP_400_BAD_REQUEST)
        application.status = "REJECTED"
        application.rejection_reason = reason
        application.reviewed_by = request.user
        application.reviewed_at = timezone.now()
        application.save(update_fields=["status", "rejection_reason", "reviewed_by", "reviewed_at", "updated_at"])
        return Response({"detail": "Center application rejected."}, status=status.HTTP_200_OK)
