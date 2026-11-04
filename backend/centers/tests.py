
from decimal import Decimal

from django.test import TestCase
from django.urls import reverse

from rest_framework.test import APIClient

from accounts.models import User
from centers.models import (
    Center,
    CenterWallet,
    WalletRechargeRequest,
    WalletTransaction,
)
from centers.transaction_ids import generate_transaction_id


# ============================================================
# TRANSACTION ID GENERATOR TESTS
# ============================================================

class TransactionIDGeneratorTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username="testcenteruser",
            password="TestPassword123!",
            role="CENTER",
        )

        cls.center = Center.objects.create(
            user=cls.user,
            center_name="Test Center",
            owner_name="Test Owner",
            email="testcenter@example.com",
            phone="9876543210",
            address="Test Address",
            district="BGP",
            city="Bhagalpur",
            pincode="812001",
        )

    def test_generates_first_transaction_id(self):
        transaction_id = generate_transaction_id(
            center=self.center,
            category="WALLET",
            year=2026,
        )

        self.assertEqual(
            transaction_id,
            f"{self.center.center_code}/WALLET/2026/0001",
        )

    def test_increments_transaction_number(self):
        first_id = generate_transaction_id(
            center=self.center,
            category="WALLET",
            year=2026,
        )

        second_id = generate_transaction_id(
            center=self.center,
            category="WALLET",
            year=2026,
        )

        self.assertEqual(
            first_id,
            f"{self.center.center_code}/WALLET/2026/0001",
        )

        self.assertEqual(
            second_id,
            f"{self.center.center_code}/WALLET/2026/0002",
        )

    def test_separate_categories_have_separate_sequences(self):
        wallet_id = generate_transaction_id(
            center=self.center,
            category="WALLET",
            year=2026,
        )

        course_id = generate_transaction_id(
            center=self.center,
            category="COURSE01",
            year=2026,
        )

        self.assertEqual(
            wallet_id,
            f"{self.center.center_code}/WALLET/2026/0001",
        )

        self.assertEqual(
            course_id,
            f"{self.center.center_code}/COURSE01/2026/0001",
        )

    def test_category_is_normalized(self):
        transaction_id = generate_transaction_id(
            center=self.center,
            category=" wallet ",
            year=2026,
        )

        self.assertEqual(
            transaction_id,
            f"{self.center.center_code}/WALLET/2026/0001",
        )


# ============================================================
# WALLET RECHARGE APPROVAL TESTS
# ============================================================

class WalletRechargeApprovalTests(TestCase):

    @classmethod
    def setUpTestData(cls):

        # Create Super Admin.
        cls.admin = User.objects.create_user(
            username="wallet_test_admin",
            password="TestPassword123!",
            role="SUPER_ADMIN",
        )

        # Create Center Owner.
        cls.center_user = User.objects.create_user(
            username="wallet_test_center",
            password="TestPassword123!",
            role="CENTER",
        )

        # Create test Center.
        cls.center = Center.objects.create(
            user=cls.center_user,
            center_name="Wallet Automated Test Center",
            owner_name="Test Owner",
            email="wallet-test@example.com",
            phone="9999999999",
            address="Test Address",
            district="BGP",
            city="Bhagalpur",
            pincode="812002",
        )

        # Create test wallet.
        cls.wallet = CenterWallet.objects.create(
            center=cls.center,
            balance=Decimal("200.00"),
        )

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)

    def get_review_url(self, recharge_request):
        return reverse(
            "admin-wallet-recharge-review",
            kwargs={"pk": recharge_request.pk},
        )

    def create_recharge_request(self, request_status):

        return WalletRechargeRequest.objects.create(
            wallet=self.wallet,
            request_id=(
                f"TEST-WALLET-{request_status}"
            ),
            amount=Decimal("300.00"),
            status=request_status,
            payment_reference=(
                f"REF-{request_status}"
            ),
        )

    # --------------------------------------------------------
    # TEST 1: Successful Recharge Approval
    # --------------------------------------------------------

    def test_successful_approval_credits_wallet_once(self):

        recharge_request = self.create_recharge_request(
            WalletRechargeRequest.Status.PAYMENT_SUBMITTED
        )

        response = self.client.post(
            self.get_review_url(recharge_request),
            {
                "action": "APPROVE",
                "admin_note": "Automated test approval",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        # Refresh database objects.
        self.wallet.refresh_from_db()
        recharge_request.refresh_from_db()

        # Verify wallet balance.
        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00"),
        )

        # Verify recharge request.
        self.assertEqual(
            recharge_request.status,
            WalletRechargeRequest.Status.APPROVED,
        )

        self.assertIsNotNone(
            recharge_request.wallet_transaction_id
        )

        # Verify linked wallet transaction.
        wallet_transaction = recharge_request.wallet_transaction

        self.assertEqual(
            wallet_transaction.amount,
            Decimal("300.00"),
        )

        self.assertEqual(
            wallet_transaction.transaction_type,
            WalletTransaction.TransactionType.RECHARGE,
        )

        self.assertEqual(
            wallet_transaction.status,
            WalletTransaction.Status.SUCCESS,
        )

        self.assertEqual(
            wallet_transaction.balance_after,
            Decimal("500.00"),
        )

        # Exactly one recharge transaction must exist.
        self.assertEqual(
            WalletTransaction.objects.filter(
                wallet=self.wallet,
                transaction_type=(
                    WalletTransaction.TransactionType.RECHARGE
                ),
            ).count(),
            1,
        )

        # Try approving the same request again.
        second_response = self.client.post(
            self.get_review_url(recharge_request),
            {"action": "APPROVE"},
            format="json",
        )

        self.assertEqual(
            second_response.status_code,
            400,
        )

        # Balance must not increase again.
        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00"),
        )

    # --------------------------------------------------------
    # TEST 2: Pending Request Cannot Be Approved
    # --------------------------------------------------------

    def test_pending_request_cannot_be_approved(self):

        recharge_request = self.create_recharge_request(
            WalletRechargeRequest.Status.PENDING
        )

        response = self.client.post(
            self.get_review_url(recharge_request),
            {"action": "APPROVE"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("200.00"),
        )

        recharge_request.refresh_from_db()

        self.assertEqual(
            recharge_request.status,
            WalletRechargeRequest.Status.PENDING,
        )

    # --------------------------------------------------------
    # TEST 3: Rejected Request Cannot Be Approved
    # --------------------------------------------------------

    def test_rejected_request_cannot_be_approved(self):

        recharge_request = self.create_recharge_request(
            WalletRechargeRequest.Status.REJECTED
        )

        response = self.client.post(
            self.get_review_url(recharge_request),
            {"action": "APPROVE"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("200.00"),
        )

        recharge_request.refresh_from_db()

        self.assertEqual(
            recharge_request.status,
            WalletRechargeRequest.Status.REJECTED,
        )
