
from rest_framework.generics import (
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import (
    NotFound,
    PermissionDenied,
    ValidationError,
)

from accounts.permissions import IsSuperAdmin
from centers.models import Center
from .models import Batch
from .serializers import BatchSerializer


class BatchListAPIView(ListCreateAPIView):
    serializer_class = BatchSerializer

    def get_queryset(self):
        queryset = (
            Batch.objects.select_related("center", "course")
            .all()
            .order_by("start_date")
        )

        user = self.request.user
        role = getattr(user, "role", None)

        if role == "CENTER":
            try:
                center = Center.objects.get(user=user)
            except Center.DoesNotExist:
                return queryset.none()

            queryset = queryset.filter(
                center=center,
                status__in=["UPCOMING", "ACTIVE"],
            )

        elif role != "SUPER_ADMIN":
            queryset = queryset.filter(
                status__in=["UPCOMING", "ACTIVE"],
            )

        center_id = self.request.query_params.get("center")
        course_id = self.request.query_params.get("course")

        if center_id:
            queryset = queryset.filter(center_id=center_id)

        if course_id:
            queryset = queryset.filter(course_id=course_id)

        return queryset

    def get_permissions(self):
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        user = self.request.user
        role = getattr(user, "role", None)

        # Super Admin can create batches for any selected center.
        if role == "SUPER_ADMIN":
            if not serializer.validated_data.get("center"):
                raise ValidationError({
                    "center": "Center is required."
                })

            serializer.save()
            return

        # Center can create batches only for itself.
        if role != "CENTER":
            raise PermissionDenied(
                "You are not allowed to create batches."
            )

        try:
            center = Center.objects.get(user=user)
        except Center.DoesNotExist:
            raise NotFound("Center profile not found.")

        course = serializer.validated_data.get("course")

        if not course:
            raise ValidationError({
                "course": "Course is required."
            })

        serializer.save(center=center)


class BatchDetailAPIView(RetrieveUpdateDestroyAPIView):
    serializer_class = BatchSerializer
    queryset = Batch.objects.select_related(
        "center",
        "course",
    ).all()
    permission_classes = [
        IsAuthenticated,
        IsSuperAdmin,
    ]
