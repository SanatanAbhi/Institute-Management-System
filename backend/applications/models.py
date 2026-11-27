from django.db import models


class Application(models.Model):
    class Status(models.TextChoices):
        NEW = "NEW", "New"
        CONTACTED = "CONTACTED", "Contacted"
        IN_REVIEW = "IN_REVIEW", "In Review"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"

    full_name = models.CharField(max_length=150)

    phone = models.CharField(max_length=20)

    email = models.EmailField(max_length=254)

    course = models.CharField(max_length=150)

    qualification = models.CharField(max_length=150)

    city = models.CharField(max_length=100)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
        db_index=True,
    )

    remarks = models.TextField(
        blank=True,
        help_text="Internal notes entered by authorized staff.",
    )

    applied_at = models.DateTimeField(
        auto_now_add=True,
        db_index=True,
    )

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-applied_at"]
        verbose_name = "Application"
        verbose_name_plural = "Applications"
        indexes = [
            models.Index(
                fields=["phone", "applied_at"],
                name="app_phone_date_idx",
            ),
        ]

    def __str__(self):
        return f"{self.full_name} - {self.course} ({self.status})"

class CenterApplication(models.Model):
    """Public applications to become an ASM affiliated center."""

    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("APPROVED", "Approved"),
        ("REJECTED", "Rejected"),
    ]

    DISTRICT_CHOICES = [
        ("PTN", "Patna"), ("GYA", "Gaya"), ("MUZ", "Muzaffarpur"),
        ("BGP", "Bhagalpur"), ("ARI", "Araria"), ("ARW", "Arwal"),
        ("AUR", "Aurangabad"), ("BAN", "Banka"), ("BEG", "Begusarai"),
        ("BHO", "Bhojpur"), ("BUX", "Buxar"), ("DAR", "Darbhanga"),
        ("ECH", "East Champaran"), ("GOP", "Gopalganj"), ("JAM", "Jamui"),
        ("JEH", "Jehanabad"), ("KAI", "Kaimur"), ("KAT", "Katihar"),
        ("KHG", "Khagaria"), ("KIS", "Kishanganj"), ("LAK", "Lakhisarai"),
        ("MAD", "Madhubani"), ("MDP", "Madhepura"), ("MUN", "Munger"),
        ("NAL", "Nalanda"), ("NAW", "Nawada"), ("PUR", "Purnia"),
        ("ROH", "Rohtas"), ("SAH", "Saharsa"), ("SAM", "Samastipur"),
        ("SAR", "Saran"), ("SHE", "Sheikhpura"), ("SHI", "Sheohar"),
        ("SIT", "Sitamarhi"), ("SIW", "Siwan"), ("SUP", "Supaul"),
        ("VAI", "Vaishali"), ("WCH", "West Champaran"),
    ]

    center_name = models.CharField(max_length=200)
    director_name = models.CharField(max_length=120)
    father_name = models.CharField(max_length=120)
    date_of_birth = models.DateField()
    phone = models.CharField(max_length=15)
    email = models.EmailField()

    center_state = models.CharField(max_length=100, default="Bihar")
    center_district = models.CharField(max_length=10, choices=DISTRICT_CHOICES)
    center_place = models.CharField(max_length=150)
    center_block = models.CharField(max_length=120)
    center_post_office = models.CharField(max_length=120)
    center_police_station = models.CharField(max_length=120)
    center_pincode = models.CharField(max_length=10)
    whatsapp = models.CharField(max_length=15, blank=True)

    residential_state = models.CharField(max_length=100, default="Bihar")
    residential_district = models.CharField(max_length=10, choices=DISTRICT_CHOICES)
    residential_village = models.CharField(max_length=150)
    residential_block = models.CharField(max_length=120)
    residential_post_office = models.CharField(max_length=120)
    residential_police_station = models.CharField(max_length=120)
    residential_pincode = models.CharField(max_length=10)
    second_contact = models.CharField(max_length=15, blank=True)

    computer_count = models.PositiveSmallIntegerField(default=0)
    internet_available = models.BooleanField(default=False)
    classroom_count = models.PositiveSmallIntegerField(default=0)
    other_facilities = models.TextField(blank=True)

    director_photo = models.ImageField(upload_to="center_applications/director_photos/")
    director_signature = models.ImageField(upload_to="center_applications/signatures/")
    identity_document = models.FileField(upload_to="center_applications/identity_documents/")
    qualification_document = models.FileField(upload_to="center_applications/qualification_documents/")

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING", db_index=True)
    rejection_reason = models.TextField(blank=True)
    reviewed_by = models.ForeignKey("accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_center_applications")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_center = models.OneToOneField("centers.Center", null=True, blank=True, on_delete=models.SET_NULL, related_name="source_application")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.center_name} - {self.status}"
