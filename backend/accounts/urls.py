from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    SuperAdminDashboardView,
    SuperAdminUserViewSet,
    PasswordResetRequestView,
    PasswordResetConfirmView,
    SuperAdminFeeRecordsView,
)


router = DefaultRouter()

router.register(
    "users",
    SuperAdminUserViewSet,
    basename="superadmin-users",
)


urlpatterns = [
    path("password-reset/", PasswordResetRequestView.as_view(), name="password-reset-request"),
    path("password-reset/confirm/", PasswordResetConfirmView.as_view(), name="password-reset-confirm"),
    path("fee-records/", SuperAdminFeeRecordsView.as_view(), name="superadmin-fee-records"),
    # Super Admin Dashboard
    path(
        "dashboard/",
        SuperAdminDashboardView.as_view(),
        name="superadmin-dashboard",
    ),

    # Super Admin User Management
    path(
        "",
        include(router.urls),
    ),
]