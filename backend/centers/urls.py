
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    CenterListCreateAPIView,
    CenterDetailAPIView,
    CenterViewSet,
    CenterWalletAPIView,
    WalletTransactionListAPIView,
    WalletRechargeRequestListCreateAPIView,
    SubmitWalletPaymentAPIView,
    AdminWalletRechargeRequestListAPIView,
    AdminWalletRechargeReviewAPIView,
    CenterPaymentConfigurationAPIView,
    AdminPaymentConfigurationListCreateAPIView,
    AdminPaymentConfigurationDetailAPIView,
    AdminActivatePaymentConfigurationAPIView,
    AdminFinancialConfigurationAPIView,
    CenterRecentActivityAPIView,
    CenterDashboardSummaryAPIView,
)

router = DefaultRouter()

router.register(
    "centers-v2",
    CenterViewSet,
    basename="centers-v2",
)

urlpatterns = [
    path("dashboard/summary/", CenterDashboardSummaryAPIView.as_view(), name="center-dashboard-summary"),
    path("dashboard/recent-activity/", CenterRecentActivityAPIView.as_view(), name="center-recent-activity"),
    # Center routes
    path(
        "",
        CenterListCreateAPIView.as_view(),
        name="center-list-create",
    ),
    path(
        "<int:id>/",
        CenterDetailAPIView.as_view(),
        name="center-detail",
    ),
    path("", include(router.urls)),

    # Wallet routes
    path(
        "wallet/",
        CenterWalletAPIView.as_view(),
        name="center-wallet",
    ),
    path(
        "wallet/transactions/",
        WalletTransactionListAPIView.as_view(),
        name="wallet-transactions",
    ),

    # Wallet recharge request routes
    path(
        "wallet/recharge-requests/",
        WalletRechargeRequestListCreateAPIView.as_view(),
        name="wallet-recharge-requests",
    ),
    path(
        "wallet/recharge-requests/<int:pk>/submit-payment/",
        SubmitWalletPaymentAPIView.as_view(),
        name="wallet-submit-payment",
    ),
    # Super Admin - Wallet Recharge Management
    path(
        "admin/wallet/recharge-requests/",
        AdminWalletRechargeRequestListAPIView.as_view(),
        name="admin-wallet-recharge-requests",
    ),
    path(
        "admin/wallet/recharge-requests/<int:pk>/review/",
        AdminWalletRechargeReviewAPIView.as_view(),
        name="admin-wallet-recharge-review",
    ),
    # ASM Payment Configuration

    path(
        "payment-config/",
        CenterPaymentConfigurationAPIView.as_view(),
        name="center-payment-config",
    ),

    path(
        "admin/payment-config/",
        AdminPaymentConfigurationListCreateAPIView.as_view(),
        name="admin-payment-config-list-create",
    ),

    path(
        "admin/payment-config/<int:pk>/",
        AdminPaymentConfigurationDetailAPIView.as_view(),
        name="admin-payment-config-detail",
    ),

    path(
        "admin/payment-config/<int:pk>/activate/",
        AdminActivatePaymentConfigurationAPIView.as_view(),
        name="admin-payment-config-activate",
    ),
    path(
        "admin/financial-configuration/",
        AdminFinancialConfigurationAPIView.as_view(),
        name="admin-financial-configuration",
    ),
]
