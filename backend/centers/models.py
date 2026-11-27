
from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q

from accounts.models import User


# ============================================================
# CENTER MODEL
# ============================================================

class Center(models.Model):

    # -------------------- Choices --------------------

    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("ACTIVE", "Active"),
        ("INACTIVE", "Inactive"),
        ("SUSPENDED", "Suspended"),
        ("EXPIRED", "Expired"),
    ]

    DISTRICT_CHOICES = [
        ("PTN", "Patna"),
        ("GYA", "Gaya"),
        ("MUZ", "Muzaffarpur"),
        ("BGP", "Bhagalpur"),
        ("ARI", "Araria"),
        ("ARW", "Arwal"),
        ("AUR", "Aurangabad"),
        ("BAN", "Banka"),
        ("BEG", "Begusarai"),
        ("BHO", "Bhojpur"),
        ("BUX", "Buxar"),
        ("DAR", "Darbhanga"),
        ("ECH", "East Champaran"),
        ("GOP", "Gopalganj"),
        ("JAM", "Jamui"),
        ("JEH", "Jehanabad"),
        ("KAI", "Kaimur"),
        ("KAT", "Katihar"),
        ("KHG", "Khagaria"),
        ("KIS", "Kishanganj"),
        ("LAK", "Lakhisarai"),
        ("MAD", "Madhubani"),
        ("MDP", "Madhepura"),
        ("MUN", "Munger"),
        ("NAL", "Nalanda"),
        ("NAW", "Nawada"),
        ("PUR", "Purnia"),
        ("ROH", "Rohtas"),
        ("SAH", "Saharsa"),
        ("SAM", "Samastipur"),
        ("SAR", "Saran"),
        ("SHE", "Sheikhpura"),
        ("SHI", "Sheohar"),
        ("SIT", "Sitamarhi"),
        ("SIW", "Siwan"),
        ("SUP", "Supaul"),
        ("VAI", "Vaishali"),
        ("WCH", "West Champaran"),
    ]

    # -------------------- Login Information --------------------

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        limit_choices_to={"role": "CENTER"},
        related_name="center_profile",
    )

    # -------------------- Center Information --------------------

    center_code = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
    )
    center_name = models.CharField(
        max_length=200,
        unique=True,
    )

    # -------------------- Owner Information --------------------

    owner_name = models.CharField(max_length=100)
    owner_photo = models.ImageField(
        upload_to="owner_photos/",
        blank=True,
        null=True,
    )

    # -------------------- Contact Information --------------------

    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=15)

    # -------------------- Address Information --------------------

    address = models.TextField()
    state = models.CharField(
        max_length=100,
        default="Bihar",
    )
    district = models.CharField(
        max_length=10,
        choices=DISTRICT_CHOICES,
    )
    city = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)

    # -------------------- Branding --------------------

    logo = models.ImageField(
        upload_to="center_logos/",
        blank=True,
        null=True,
    )

    # Director details captured during the public Center Joining process.
    director_signature = models.ImageField(upload_to="center_signatures/", blank=True, null=True)
    director_father_name = models.CharField(max_length=120, blank=True, default="")
    director_date_of_birth = models.DateField(blank=True, null=True)
    whatsapp = models.CharField(max_length=15, blank=True, default="")
    residential_state = models.CharField(max_length=100, blank=True, default="Bihar")
    residential_district = models.CharField(max_length=10, blank=True, default="")
    residential_village = models.CharField(max_length=150, blank=True, default="")
    residential_block = models.CharField(max_length=120, blank=True, default="")
    residential_post_office = models.CharField(max_length=120, blank=True, default="")
    residential_police_station = models.CharField(max_length=120, blank=True, default="")
    residential_pincode = models.CharField(max_length=10, blank=True, default="")
    second_contact = models.CharField(max_length=15, blank=True, default="")
    computer_count = models.PositiveSmallIntegerField(default=0)
    internet_available = models.BooleanField(default=False)
    classroom_count = models.PositiveSmallIntegerField(default=0)
    other_facilities = models.TextField(blank=True, default="")

    # -------------------- Status --------------------

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="PENDING",
    )

    # -------------------- Membership --------------------

    registration_date = models.DateField(auto_now_add=True)
    expiry_date = models.DateField(
        blank=True,
        null=True,
    )
    is_lifetime = models.BooleanField(default=False)

    # -------------------- Audit Fields --------------------

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["center_name"]

    def __str__(self):
        return f"{self.center_code} - {self.center_name}"

    def save(self, *args, **kwargs):
        if not self.center_code:
            last_center = (
                Center.objects
                .filter(district=self.district)
                .order_by("-center_code")
                .first()
            )

            if last_center:
                last_number = int(
                    last_center.center_code[len(self.district):]
                )
                new_number = last_number + 1
            else:
                new_number = 1

            self.center_code = f"{self.district}{new_number:03d}"

        super().save(*args, **kwargs)


# ============================================================
# CENTER WALLET MODEL
# ============================================================

class CenterWallet(models.Model):

    center = models.OneToOneField(
        Center,
        on_delete=models.PROTECT,
        related_name="wallet",
    )

    balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[
            MinValueValidator(Decimal("0.00")),
        ],
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Center Wallet"
        verbose_name_plural = "Center Wallets"
        ordering = ["center__center_name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(balance__gte=0),
                name="center_wallet_balance_nonnegative",
            ),
        ]

    def __str__(self):
        return f"{self.center.center_code} - ₹{self.balance}"


class WalletTransactionSequence(models.Model):
    """
    Maintains a separate transaction number sequence
    for each center, transaction category, and year.
    """

    center = models.ForeignKey(
        Center,
        on_delete=models.PROTECT,
        related_name="wallet_transaction_sequences",
    )

    category = models.CharField(max_length=50)

    year = models.PositiveSmallIntegerField()

    last_number = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["center", "category", "year"],
                name="unique_center_tx_category_year",
            ),
        ]
        ordering = ["center", "category", "year"]

    def __str__(self):
        return (
            f"{self.center.center_code}/"
            f"{self.category}/{self.year}/"
            f"{self.last_number:04d}"
        )



# ============================================================
# WALLET TRANSACTION MODEL
# ============================================================

class WalletTransaction(models.Model):

    class TransactionType(models.TextChoices):
        RECHARGE = "RECHARGE", "Recharge"
        PURCHASE = "PURCHASE", "Purchase"
        REFUND = "REFUND", "Refund"
        ADJUSTMENT = "ADJUSTMENT", "Adjustment"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"

    wallet = models.ForeignKey(
        CenterWallet,
        on_delete=models.PROTECT,
        related_name="transactions",
    )

    transaction_type = models.CharField(
        max_length=20,
        choices=TransactionType.choices,
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.01")),
        ],
    )

    balance_after = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )

    transaction_id = models.CharField(
        max_length=100,
        unique=True,
    )

    description = models.CharField(
        max_length=255,
        blank=True,
    )

    related_student = models.ForeignKey(
        "students.Student",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="wallet_transactions",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Wallet Transaction"
        verbose_name_plural = "Wallet Transactions"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gt=0),
                name="wallet_transaction_amount_positive",
            ),
        ]
        indexes = [
            models.Index(
                fields=["wallet", "status", "created_at"],
                name="wallet_tx_history_idx",
            ),
        ]

    def __str__(self):
        return (
            f"{self.transaction_id} - "
            f"{self.transaction_type} - ₹{self.amount}"
        )

# ============================================================
# WALLET RECHARGE REQUEST
# ============================================================

class WalletRechargeRequest(models.Model):

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending Payment"
        PAYMENT_SUBMITTED = "PAYMENT_SUBMITTED", "Payment Submitted"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    wallet = models.ForeignKey(
        CenterWallet,
        on_delete=models.PROTECT,
        related_name="recharge_requests",
    )

    request_id = models.CharField(
        max_length=100,
        unique=True,
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.01")),
        ],
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )

    payment_reference = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        default=None,
        unique=True,
    )

    admin_note = models.CharField(
        max_length=255,
        blank=True,
    )

    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="reviewed_wallet_recharges",
    )

    reviewed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    wallet_transaction = models.OneToOneField(
        WalletTransaction,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="recharge_request",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    payment_submitted_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gt=0),
                name="recharge_request_amount_positive",
            ),
        ]

    def __str__(self):
        return (
            f"{self.request_id} - "
            f"₹{self.amount} - {self.status}"
        )

    def save(self, *args, **kwargs):
        if self.pk:
            original = WalletRechargeRequest.objects.get(pk=self.pk)

            if original.amount != self.amount:
                raise ValueError(
                    "Recharge request amount cannot be changed."
                )

            if original.request_id != self.request_id:
                raise ValueError(
                    "Recharge request ID cannot be changed."
                )

        super().save(*args, **kwargs)

# ============================================================
# ASM PAYMENT CONFIGURATION
# ============================================================

class ASMPaymentConfiguration(models.Model):
    """
    Stores ASM's bank and UPI payment details.

    Multiple configurations can be saved.
    Only one configuration should be active at a time.
    """

    bank_name = models.CharField(
        max_length=100,
        blank=True,
    )

    account_holder_name = models.CharField(
        max_length=150,
        blank=True,
    )

    account_number = models.CharField(
        max_length=30,
        blank=True,
    )

    ifsc_code = models.CharField(
        max_length=11,
        blank=True,
    )

    branch_name = models.CharField(
        max_length=150,
        blank=True,
    )

    upi_id = models.CharField(
        max_length=100,
        blank=True,
    )

    qr_code = models.ImageField(
        upload_to="asm_payment_qr/",
        blank=True,
        null=True,
    )

    is_active = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "ASM Payment Configuration"
        verbose_name_plural = "ASM Payment Configurations"
        ordering = ["-created_at"]

    def __str__(self):
        return (
            f"{self.bank_name or 'UPI Payment'} "
            f"- {'Active' if self.is_active else 'Inactive'}"
        )


# ============================================================
# ASM FINANCIAL CONFIGURATION
# ============================================================

class ASMFinancialConfiguration(models.Model):
    """
    Stores ASM-wide financial rules.
    Only Super Admin can update these settings.
    """

    minimum_recharge_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("200.00"),
        validators=[MinValueValidator(Decimal("0.01"))],
    )

    minimum_admission_balance = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("500.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    certificate_fee_6_months = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("200.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    certificate_fee_1_year = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("300.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "ASM Financial Configuration"
        verbose_name_plural = "ASM Financial Configuration"

    def __str__(self):
        return "ASM Financial Configuration"



# ============================================================
# CENTER COURSE PURCHASE MODEL
# ============================================================

class CenterCoursePurchase(models.Model):

    class Status(models.TextChoices):
        PURCHASED = "PURCHASED", "Purchased"
        REFUNDED = "REFUNDED", "Refunded"

    center = models.ForeignKey(
        Center,
        on_delete=models.PROTECT,
        related_name="course_purchases",
    )

    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.PROTECT,
        related_name="center_purchases",
    )

    purchased_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.00")),
        ],
    )

    wallet_transaction = models.OneToOneField(
        WalletTransaction,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="course_purchase",
    )

    batch = models.OneToOneField(
        "batches.Batch",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="course_purchase",
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PURCHASED,
    )

    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Center Course Purchase"
        verbose_name_plural = "Center Course Purchases"
        ordering = ["-purchased_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["center", "course"],
                name="unique_center_course_purchase",
            ),
            models.CheckConstraint(
                condition=Q(purchased_price__gte=0),
                name="center_course_purchase_price_nonnegative",
            ),
        ]

    def __str__(self):
        return (
            f"{self.center.center_code} - "
            f"{self.course.course_name} - "
            f"₹{self.purchased_price}"
        )
