from django.urls import path
from .views import (
    PublicApplicationCreateAPIView,
    PublicCenterApplicationCreateAPIView,
    SuperAdminCenterApplicationListAPIView,
    SuperAdminApproveCenterApplicationAPIView,
    SuperAdminRejectCenterApplicationAPIView,
)

urlpatterns = [
    path("", PublicApplicationCreateAPIView.as_view(), name="public-application-create"),
    path("center-joining/", PublicCenterApplicationCreateAPIView.as_view(), name="public-center-joining"),
    path("admin/center-joining/", SuperAdminCenterApplicationListAPIView.as_view(), name="admin-center-joining-list"),
    path("admin/center-joining/<int:pk>/approve/", SuperAdminApproveCenterApplicationAPIView.as_view(), name="admin-center-joining-approve"),
    path("admin/center-joining/<int:pk>/reject/", SuperAdminRejectCenterApplicationAPIView.as_view(), name="admin-center-joining-reject"),
]
