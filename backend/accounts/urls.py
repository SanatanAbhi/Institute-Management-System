from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    SuperAdminDashboardView,
    SuperAdminUserViewSet,
)


router = DefaultRouter()

router.register(
    "users",
    SuperAdminUserViewSet,
    basename="superadmin-users",
)


urlpatterns = [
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