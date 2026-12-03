import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


def generate_certificate_number():
    year = timezone.localdate().year
    unique_part = uuid.uuid4().hex[:10].upper()

    return f"ASM-{year}-{unique_part}"

class CertificateTemplate(models.Model):

    name = models.CharField(
        max_length=150,
        default="Default Certificate",
    )

    background_file = models.FileField(
        upload_to="certificate_templates/",
    )

    is_active = models.BooleanField(default=False)

    DOCUMENT_TYPE_CHOICES = [
        ("CERTIFICATE", "Certificate"),
        ("MARKSHEET", "Marksheet"),
    ]

    document_type = models.CharField(
        max_length=20,
        choices=DOCUMENT_TYPE_CHOICES,
        default="CERTIFICATE",
    )

    layout_config = models.JSONField(
        default=dict,
        blank=True,
    )

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_certificate_templates",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name

class Certificate(models.Model):

    # =========================
    # CERTIFICATE STATUS
    # =========================

    DRAFT = "DRAFT"
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    ISSUED = "ISSUED"
    REVOKED = "REVOKED"

    STATUS_CHOICES = [
        (DRAFT, "Draft"),
        (PENDING, "Pending Approval"),
        (APPROVED, "Approved"),
        (REJECTED, "Rejected"),
        (ISSUED, "Issued"),
        (REVOKED, "Revoked"),
    ]

    # =========================
    # GRADE
    # =========================

    GRADE_CHOICES = [
        ("O", "O"),
        ("A+", "A+"),
        ("A", "A"),
        ("B+", "B+"),
        ("B", "B"),
        ("C", "C"),
        ("D", "D"),
        ("F", "F"),
    ]

    # =========================
    # RELATIONSHIPS
    # =========================

    center = models.ForeignKey(
        "centers.Center",
        on_delete=models.PROTECT,
        related_name="certificates",
    )

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.PROTECT,
        related_name="certificates",
    )

    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.PROTECT,
        related_name="certificates",
    )

    result = models.ForeignKey(
        "results.Result",
        on_delete=models.PROTECT,
        related_name="certificates",
        null=True,
        blank=True,
    )

    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="issued_certificates",
    )

    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="certificate_requests",
    )

    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_certificates",
    )

    approved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    rejection_reason = models.TextField(
        blank=True,
        default="",
    )

    # =========================
    # PERCENTAGE VERIFICATION
    # =========================

    VERIFICATION_PENDING = "PENDING"
    VERIFICATION_VERIFIED = "VERIFIED"
    VERIFICATION_REJECTED = "REJECTED"

    VERIFICATION_STATUS_CHOICES = [
        (VERIFICATION_PENDING, "Pending Verification"),
        (VERIFICATION_VERIFIED, "Verified"),
        (VERIFICATION_REJECTED, "Rejected"),
    ]

    submitted_percentage = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
    )

    verified_percentage = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
    )

    verification_status = models.CharField(
        max_length=20,
        choices=VERIFICATION_STATUS_CHOICES,
        default=VERIFICATION_PENDING,
    )

    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_certificates",
    )

    verified_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    verification_notes = models.TextField(
        blank=True,
        default="",
    )

    declaration_accepted = models.BooleanField(default=False)

    template = models.ForeignKey(
        "certificates.CertificateTemplate",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="certificates",
    )

    marksheet_template = models.ForeignKey(
        "certificates.CertificateTemplate",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="marksheets",
    )

    generated_file = models.FileField(
        upload_to="certificates/generated/",
        null=True,
        blank=True,
    )

    generated_marksheet_file = models.FileField(
        upload_to="certificates/marksheets/",
        null=True,
        blank=True,
    )

    # =========================
    # CERTIFICATE INFORMATION
    # =========================

    certificate_number = models.CharField(
        max_length=40,
        unique=True,
        default=generate_certificate_number,
        editable=False,
    )

    completion_date = models.DateField()

    issue_date = models.DateField(
        null=True,
        blank=True,
    )

    grade = models.CharField(
        max_length=5,
        choices=GRADE_CHOICES,
        editable=False,
    )

    percentage = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        editable=False,
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=DRAFT,
    )

    remarks = models.TextField(
        blank=True,
        default="",
    )

    # =========================
    # TIMESTAMPS
    # =========================

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    # =========================
    # VALIDATION
    # =========================

    def clean(self):

        errors = {}

        if self.center_id and self.student_id:
            if self.student.center_id != self.center_id:
                errors["student"] = (
                    "Selected student does not belong "
                    "to this center."
                )

        if self.center_id and self.result_id:
            if self.result.center_id != self.center_id:
                errors["result"] = (
                    "Selected result does not belong "
                    "to this center."
                )

        if self.student_id and self.result_id:
            if self.result.student_id != self.student_id:
                errors["result"] = (
                    "Selected result does not belong "
                    "to this student."
                )

        if self.result_id and self.course_id:

            result_course_id = getattr(
                self.result.exam.batch,
                "course_id",
                None,
            )

            if result_course_id != self.course_id:
                errors["course"] = (
                    "Selected course does not match "
                    "the course associated with the result."
                )

        if self.student_id and self.course_id:

            student_course_id = getattr(
                self.student,
                "course_id",
                None,
            )

            if (
                student_course_id is not None
                and student_course_id != self.course_id
            ):
                errors["course"] = (
                    "Selected course does not match "
                    "the student's course."
                )

        # An issue date is relevant only after Super Admin issues the
        # certificate. Draft/Pending/Rejected requests may retain an old
        # issue_date value and must not fail when completion_date is set.
        if (
            self.status == self.ISSUED
            and self.issue_date
            and self.completion_date
            and self.issue_date < self.completion_date
        ):
            errors["issue_date"] = (
                "Issue date cannot be before "
                "the completion date."
            )

        if self.status == self.ISSUED and not self.issue_date:
            errors["issue_date"] = (
                "An issue date is required for an issued certificate."
            )

        if self.status == self.ISSUED and not self.approved_by_id:
            errors["approved_by"] = (
                "Only an approved certificate can be issued."
            )

        if errors:
            raise ValidationError(errors)

    # =========================
    # SAVE
    # =========================


    def save(self, *args, **kwargs):

        if self.result_id:
            self.grade = self.result.grade
            self.percentage = self.result.percentage

        else:
            percentage = (
                self.verified_percentage
                if self.verified_percentage is not None
                else self.submitted_percentage
            )

            if percentage is not None:
                self.percentage = percentage

                if percentage >= 91:
                    self.grade = "O"
                elif percentage >= 81:
                    self.grade = "A+"
                elif percentage >= 71:
                    self.grade = "A"
                elif percentage >= 61:
                    self.grade = "B+"
                elif percentage >= 51:
                    self.grade = "B"
                elif percentage >= 41:
                    self.grade = "C"
                else:
                    self.grade = "F"

        if self.status == self.ISSUED and not self.issue_date:
            self.issue_date = timezone.localdate()

        self.full_clean()
        super().save(*args, **kwargs)


    # =========================
    # META
    # =========================

    class Meta:

        ordering = [
            "-created_at",
        ]

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "student",
                    "course",
                ],
                name="unique_student_course_certificate",
            ),
        ]

        indexes = [
            models.Index(
                fields=[
                    "center",
                    "status",
                ],
                name="cert_center_status_idx",
            ),
            models.Index(
                fields=[
                    "student",
                    "course",
                ],
                name="cert_student_course_idx",
            ),
            models.Index(
                fields=[
                    "issue_date",
                    "status",
                ],
                name="cert_issue_status_idx",
            ),
        ]

    def __str__(self):

        return (
            f"{self.certificate_number} - "
            f"{self.student} - "
            f"{self.course}"
        )

class TypingCertificate(models.Model):
    student = models.ForeignKey("students.Student", on_delete=models.PROTECT, related_name="typing_certificates")
    center = models.ForeignKey("centers.Center", on_delete=models.PROTECT, related_name="typing_certificates")
    certificate_number = models.CharField(max_length=60, unique=True)
    generated_file = models.FileField(upload_to="typing_certificates/issued/")
    issue_date = models.DateField(default=timezone.localdate)
    is_active = models.BooleanField(default=True)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploaded_typing_certificates")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-issue_date", "-created_at"]

    def __str__(self):
        return f"{self.certificate_number} - {self.student.registration_number}"


class CertificateSubjectMark(models.Model):
    """Immutable subject-wise marks snapshot submitted with a certificate request."""
    certificate = models.ForeignKey(Certificate, on_delete=models.CASCADE, related_name="subject_marks")
    course_subject = models.ForeignKey("courses.CourseSubject", on_delete=models.SET_NULL, null=True, blank=True, related_name="certificate_marks")
    subject_name = models.CharField(max_length=150)
    maximum_marks = models.DecimalField(max_digits=8, decimal_places=2)
    minimum_marks = models.DecimalField(max_digits=8, decimal_places=2)
    obtained_marks = models.DecimalField(max_digits=8, decimal_places=2)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.subject_name}: {self.obtained_marks}/{self.maximum_marks}"
