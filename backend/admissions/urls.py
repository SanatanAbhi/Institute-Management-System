from django.urls import path

from .views import (
    CenterAdmissionListCreateAPIView,
    CenterAdmissionDetailAPIView,
    CenterNewAdmissionAPIView,
)


urlpatterns = [
    path("center/new/", CenterNewAdmissionAPIView.as_view(), name="center-new-admission"),
    path(
        "center/",
        CenterAdmissionListCreateAPIView.as_view(),
        name="center-admission-list-create",
    ),

    path(
        "center/<int:pk>/",
        CenterAdmissionDetailAPIView.as_view(),
        name="center-admission-detail",
    ),
]