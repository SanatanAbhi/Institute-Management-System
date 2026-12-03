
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


class CenterDashboardSummaryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.center_user = User.objects.create_user(
            username="dashboard_summary_center",
            password="TestPassword123!",
            role="CENTER",
        )
        cls.center = Center.objects.create(
            user=cls.center_user,
            center_name="Dashboard Summary Center",
            owner_name="Dashboard Owner",
            email="dashboard-summary@example.com",
            phone="9876501234",
            address="Test Address",
            district="PTN",
            city="Patna",
            pincode="800001",
        )
        cls.wallet = CenterWallet.objects.create(
            center=cls.center,
            balance=Decimal("750.00"),
        )

        cls.other_user = User.objects.create_user(
            username="other_center_user",
            password="TestPassword123!",
            role="CENTER",
        )
        cls.other_center = Center.objects.create(
            user=cls.other_user,
            center_name="Other Center",
            owner_name="Other Owner",
            email="other-center@example.com",
            phone="9876509999",
            address="Other Address",
            district="GAY",
            city="Gaya",
            pincode="823001",
        )
        CenterWallet.objects.create(
            center=cls.other_center,
            balance=Decimal("1200.00"),
        )

    def test_empty_database_dashboard_summary_and_activities(self):
        client = APIClient()
        client.force_authenticate(user=self.center_user)

        summary_res = client.get(reverse("center-dashboard-summary"))
        self.assertEqual(summary_res.status_code, 200)
        self.assertEqual(summary_res.data["center_name"], self.center.center_name)
        self.assertEqual(summary_res.data["center_code"], self.center.center_code)
        self.assertEqual(summary_res.data["total_students"], 0)
        self.assertEqual(summary_res.data["confirmed_students"], 0)
        self.assertEqual(summary_res.data["active_courses"], 0)
        self.assertEqual(summary_res.data["active_batches"], 0)
        self.assertEqual(summary_res.data["total_batches"], 0)
        self.assertEqual(summary_res.data["pending_certificates"], 0)
        self.assertEqual(summary_res.data["issued_certificates"], 0)
        self.assertEqual(summary_res.data["pending_fees"], "0.00")
        self.assertEqual(summary_res.data["wallet_balance"], "750.00")
        self.assertTrue(summary_res.data["admission_eligible"])

        activity_res = client.get(reverse("center-recent-activity"))
        self.assertEqual(activity_res.status_code, 200)
        self.assertEqual(activity_res.data["activities"], [])

    def test_dashboard_metrics_isolation_batches_certificates_fees_and_activities(self):
        from datetime import date, timedelta
        from django.utils import timezone
        from courses.models import Course
        from batches.models import Batch
        from students.models import Student
        from admissions.models import Admission
        from certificates.models import Certificate

        active_course = Course.objects.create(
            course_code="DCA01",
            course_name="Diploma in Computer Applications",
            duration="6 Months",
            fee=Decimal("5000.00"),
            status="ACTIVE",
        )
        Course.objects.create(
            course_code="OLD01",
            course_name="Legacy Inactive Course",
            duration="3 Months",
            fee=Decimal("2000.00"),
            status="INACTIVE",
        )

        today = timezone.localdate()
        active_batch = Batch.objects.create(
            batch_name="Morning Batch",
            center=self.center,
            course=active_course,
            start_date=today - timedelta(days=10),
            end_date=today + timedelta(days=90),
            status="ACTIVE",
        )
        upcoming_batch = Batch.objects.create(
            batch_name="Upcoming Batch",
            center=self.center,
            course=active_course,
            start_date=today + timedelta(days=5),
            end_date=today + timedelta(days=100),
            status="UPCOMING",
        )
        Batch.objects.create(
            batch_name="Cancelled Batch",
            center=self.center,
            course=active_course,
            start_date=today - timedelta(days=20),
            end_date=today + timedelta(days=30),
            status="CANCELLED",
        )
        Batch.objects.create(
            batch_name="Other Center Active Batch",
            center=self.other_center,
            course=active_course,
            start_date=today - timedelta(days=5),
            end_date=today + timedelta(days=60),
            status="ACTIVE",
        )

        u1 = User.objects.create_user(username="stu_dash_1", password="TestPassword123!", role="STUDENT")
        s1 = Student.objects.create(
            user=u1,
            center=self.center,
            course=active_course,
            batch=active_batch,
            first_name="Aarav",
            last_name="",
            father_name="Ramesh",
            date_of_birth=date(2002, 5, 1),
            gender="MALE",
            phone="9876543211",
            address="Patna Road",
            district="PTN",
            city="Patna",
            pincode="800001",
        )
        Admission.objects.create(
            student=s1,
            center=self.center,
            course=active_course,
            batch=active_batch,
            status="CONFIRMED",
            course_fee=Decimal("5000.00"),
            discount=Decimal("500.00"),
            paid_amount=Decimal("2000.00"),
        )
        Admission.objects.create(
            student=s1,
            center=self.center,
            course=active_course,
            batch=upcoming_batch,
            status="CANCELLED",
            course_fee=Decimal("5000.00"),
            discount=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
        )

        u2 = User.objects.create_user(username="stu_dash_2", password="TestPassword123!", role="STUDENT")
        s2 = Student.objects.create(
            user=u2,
            center=self.center,
            course=active_course,
            batch=active_batch,
            first_name="Priya",
            last_name="Kumari",
            father_name="Suresh",
            date_of_birth=date(2003, 8, 12),
            gender="FEMALE",
            phone="9876543212",
            address="Kankarbagh",
            district="PTN",
            city="Patna",
            pincode="800020",
        )
        Admission.objects.create(
            student=s2,
            center=self.center,
            course=active_course,
            batch=active_batch,
            status="PENDING",
            course_fee=Decimal("4000.00"),
            discount=Decimal("0.00"),
            paid_amount=Decimal("1000.00"),
        )
        Certificate.objects.create(
            center=self.center,
            student=s2,
            course=active_course,
            completion_date=today,
            submitted_percentage=Decimal("78.50"),
            status=Certificate.PENDING,
        )

        u3 = User.objects.create_user(username="stu_dash_3", password="TestPassword123!", role="STUDENT")
        s3 = Student.objects.create(
            user=u3,
            center=self.center,
            course=active_course,
            batch=active_batch,
            first_name="Vikash",
            last_name="Singh",
            father_name="Mahesh",
            date_of_birth=date(2001, 11, 20),
            gender="MALE",
            phone="9876543213",
            address="Boring Road",
            district="PTN",
            city="Patna",
            pincode="800001",
        )
        Admission.objects.create(
            student=s3,
            center=self.center,
            course=active_course,
            batch=active_batch,
            status="CONFIRMED",
            course_fee=Decimal("3000.00"),
            discount=Decimal("0.00"),
            paid_amount=Decimal("3000.00"),
        )
        Certificate.objects.create(
            center=self.center,
            student=s3,
            course=active_course,
            completion_date=today - timedelta(days=15),
            issue_date=today - timedelta(days=2),
            approved_by=User.objects.create_user(username="cert_issuer_admin", password="TestPassword123!", role="SUPER_ADMIN"),
            submitted_percentage=Decimal("88.00"),
            status=Certificate.ISSUED,
        )

        u_other = User.objects.create_user(username="stu_other_center", password="TestPassword123!", role="STUDENT")
        s_other = Student.objects.create(
            user=u_other,
            center=self.other_center,
            course=active_course,
            batch=Batch.objects.filter(center=self.other_center).first(),
            first_name="Outsider",
            last_name="Student",
            father_name="Parent",
            date_of_birth=date(2002, 1, 1),
            gender="OTHER",
            phone="9876543299",
            address="Gaya Road",
            district="GAY",
            city="Gaya",
            pincode="823001",
        )
        Admission.objects.create(
            student=s_other,
            center=self.other_center,
            course=active_course,
            batch=Batch.objects.filter(center=self.other_center).first(),
            status="CONFIRMED",
            course_fee=Decimal("9000.00"),
            discount=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
        )

        client = APIClient()
        client.force_authenticate(user=self.center_user)

        summary_res = client.get(reverse("center-dashboard-summary"))
        self.assertEqual(summary_res.status_code, 200)
        self.assertEqual(summary_res.data["total_students"], 3)
        self.assertEqual(summary_res.data["confirmed_students"], 2)
        self.assertEqual(summary_res.data["active_courses"], 1)
        self.assertEqual(summary_res.data["active_batches"], 1)
        self.assertEqual(summary_res.data["total_batches"], 2)
        self.assertEqual(summary_res.data["pending_certificates"], 1)
        self.assertEqual(summary_res.data["issued_certificates"], 1)
        self.assertEqual(summary_res.data["pending_fees"], "5500.00")

        activity_res = client.get(reverse("center-recent-activity"))
        self.assertEqual(activity_res.status_code, 200)
        activities = activity_res.data["activities"]
        self.assertGreater(len(activities), 0)
        ids = [item["id"] for item in activities]
        self.assertEqual(len(ids), len(set(ids)))
        timestamps = [item["timestamp"] for item in activities]
        self.assertEqual(timestamps, sorted(timestamps, reverse=True))
        combined_text = " ".join(
            f"{item['title']} {item['description']}" for item in activities
        )
        self.assertIn("Aarav", combined_text)
        self.assertNotIn("None", combined_text)
        self.assertNotIn("Outsider", combined_text)

    def test_non_center_user_cannot_access_center_dashboard_summary(self):
        admin = User.objects.create_user(
            username="dashboard_summary_admin",
            password="TestPassword123!",
            role="SUPER_ADMIN",
        )
        client = APIClient()
        client.force_authenticate(user=admin)

        response = client.get(reverse("center-dashboard-summary"))
        self.assertEqual(response.status_code, 403)

        activity_response = client.get(reverse("center-recent-activity"))
        self.assertEqual(activity_response.status_code, 403)
