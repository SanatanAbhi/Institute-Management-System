from django.urls import path

from .views import (
    CenterCertificateListCreateAPIView,
    CenterCertificateDetailAPIView,
    CenterCertificateRequestsExportAPIView,
    SuperAdminPendingCertificatesAPIView,
    SuperAdminApproveCertificateAPIView,
    SuperAdminVerifyCertificatePercentageAPIView,
    SuperAdminRejectCertificateAPIView,
    SuperAdminCertificateTemplateListCreateAPIView,
    SuperAdminCertificateTemplateDetailAPIView,
    SuperAdminActivateCertificateTemplateAPIView,
    SuperAdminIssueCertificateAPIView,
    PublicDocumentLookupAPIView,
    SuperAdminPreviewCertificateAPIView,
    SuperAdminTypingCertificateListCreateAPIView,
)


urlpatterns = [
    path("public/download/", PublicDocumentLookupAPIView.as_view(), name="public-document-lookup"),
    path("admin/typing-certificates/", SuperAdminTypingCertificateListCreateAPIView.as_view(), name="admin-typing-certificates"),
    # Center certificate APIs
    path(
        "center/",
        CenterCertificateListCreateAPIView.as_view(),
        name="center-certificate-list-create",
    ),
    path(
        "center/export/",
        CenterCertificateRequestsExportAPIView.as_view(),
        name="center-certificate-requests-export",
    ),
    path(
        "center/<int:pk>/",
        CenterCertificateDetailAPIView.as_view(),
        name="center-certificate-detail",
    ),

    # Super Admin approval APIs
    path(
        "admin/pending/",
        SuperAdminPendingCertificatesAPIView.as_view(),
        name="admin-pending-certificates",
    ),
    path(
        "admin/<int:pk>/verify-percentage/",
        SuperAdminVerifyCertificatePercentageAPIView.as_view(),
        name="admin-verify-certificate-percentage",
    ),
    path(
        "admin/<int:pk>/approve/",
        SuperAdminApproveCertificateAPIView.as_view(),
        name="admin-approve-certificate",
    ),
    path(
        "admin/<int:pk>/reject/",
        SuperAdminRejectCertificateAPIView.as_view(),
        name="admin-reject-certificate",
    ),

    # Super Admin template APIs
    path(
        "admin/templates/",
        SuperAdminCertificateTemplateListCreateAPIView.as_view(),
        name="admin-certificate-templates",
    ),
    path(
        "admin/templates/<int:pk>/",
        SuperAdminCertificateTemplateDetailAPIView.as_view(),
        name="admin-certificate-template-detail",
    ),
    path(
        "admin/templates/<int:pk>/activate/",
        SuperAdminActivateCertificateTemplateAPIView.as_view(),
        name="admin-activate-certificate-template",
    ),
    path(
        "admin/<int:pk>/preview/",
        SuperAdminPreviewCertificateAPIView.as_view(),
        name="admin-preview-certificate",
    ),
    path(
        "admin/<int:pk>/issue/",
        SuperAdminIssueCertificateAPIView.as_view(),
        name="admin-issue-certificate",
    ),
]