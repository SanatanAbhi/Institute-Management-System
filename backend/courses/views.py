from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.shortcuts import get_object_or_404

from accounts.permissions import IsSuperAdmin
from .models import Course, CourseSubject
from .serializers import CourseSerializer, CourseSubjectSerializer


class CourseListAPIView(ListCreateAPIView):
    """Public users see active courses; Super Admins manage all courses."""
    serializer_class = CourseSerializer

    def get_queryset(self):
        queryset = Course.objects.all().order_by("course_name")
        user = self.request.user
        if not (user.is_authenticated and getattr(user, "role", None) == "SUPER_ADMIN"):
            queryset = queryset.filter(status="ACTIVE")
        return queryset

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAuthenticated(), IsSuperAdmin()]


class CourseDetailAPIView(RetrieveUpdateDestroyAPIView):
    serializer_class = CourseSerializer
    queryset = Course.objects.all()
    permission_classes = [IsAuthenticated, IsSuperAdmin]


class CourseSubjectListCreateAPIView(ListCreateAPIView):
    serializer_class = CourseSubjectSerializer
    permission_classes = [IsAuthenticated]

    def get_course(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only Super Admin can manage course subjects.")
        return get_object_or_404(Course, pk=self.kwargs["course_id"])

    def get_queryset(self):
        role = getattr(self.request.user, "role", None)
        if role == "SUPER_ADMIN":
            return CourseSubject.objects.filter(course_id=self.kwargs["course_id"])
        if role == "CENTER":
            return CourseSubject.objects.filter(course_id=self.kwargs["course_id"], is_active=True, course__status="ACTIVE")
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied("Only Center and Super Admin accounts can view course subjects.")

    def perform_create(self, serializer):
        serializer.save(course=self.get_course())


class CourseSubjectDetailAPIView(RetrieveUpdateDestroyAPIView):
    serializer_class = CourseSubjectSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only Super Admin can manage course subjects.")
        return CourseSubject.objects.filter(course_id=self.kwargs["course_id"])
