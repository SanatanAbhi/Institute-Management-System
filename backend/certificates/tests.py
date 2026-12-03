from datetime import date, timedelta
from decimal import Decimal
from types import SimpleNamespace

from django.test import TestCase

from accounts.models import User
from centers.models import Center
from courses.models import Course, CourseSubject
from students.models import Student
from certificates.models import Certificate, CertificateSubjectMark
from certificates.serializers import CertificateSerializer


class RejectedCertificateResubmissionTests(TestCase):
    def setUp(self):
        self.center_user = User.objects.create_user(
            username="certificate_center",
            password="test-password",
            role="CENTER",
        )
        self.center = Center.objects.create(
            user=self.center_user,
            center_name="Certificate Test Center",
            owner_name="Center Owner",
            email="certificate-center@example.test",
            phone="9000000001",
            address="Test Address",
            district="PTN",
            city="Patna",
            pincode="800001",
        )
        self.student_user = User.objects.create_user(
            username="certificate_student",
            password="test-password",
            role="STUDENT",
        )
        self.course = Course.objects.create(
            course_code="CERT001",
            course_name="Certificate Test Course",
            duration="6 months",
            fee="0.00",
            status="ACTIVE",
        )
        self.student = Student.objects.create(
            user=self.student_user,
            center=self.center,
            course=self.course,
            first_name="Test",
            last_name="Student",
            father_name="Parent",
            date_of_birth=date(2000, 1, 1),
            gender="MALE",
            phone="9000000002",
            address="Student Address",
            district="Patna",
            city="Patna",
            pincode="800002",
        )
        self.subject = CourseSubject.objects.create(
            course=self.course,
            name="Theory",
            maximum_marks=100,
            minimum_marks=30,
            display_order=1,
            is_active=True,
        )
        self.certificate = Certificate.objects.create(
            center=self.center,
            student=self.student,
            course=self.course,
            completion_date=date.today() - timedelta(days=1),
            submitted_percentage=Decimal("50.00"),
            declaration_accepted=True,
            status=Certificate.REJECTED,
            verification_status=Certificate.VERIFICATION_REJECTED,
        )
        CertificateSubjectMark.objects.create(
            certificate=self.certificate,
            course_subject=self.subject,
            subject_name="Theory",
            maximum_marks=100,
            minimum_marks=30,
            obtained_marks=50,
        )

    def test_rejected_request_resubmission_replaces_subject_marks_snapshot(self):
        request = SimpleNamespace(user=self.center_user)
        serializer = CertificateSerializer(
            self.certificate,
            data={
                "student": self.student.id,
                "course": self.course.id,
                "submitted_percentage": "80.00",
                "subject_marks": [
                    {"course_subject": self.subject.id, "obtained_marks": "80.00"}
                ],
                "declaration_accepted": True,
            },
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()

        self.assertEqual(updated.status, Certificate.PENDING)
        self.assertEqual(updated.submitted_percentage, Decimal("80.00"))
        marks = list(updated.subject_marks.all())
        self.assertEqual(len(marks), 1)
        self.assertEqual(marks[0].obtained_marks, Decimal("80.00"))


class MarksheetPDFGenerationTests(TestCase):
    def test_generated_document_is_single_page_and_subject_rows_stay_on_page(self):
        from io import BytesIO
        from tempfile import TemporaryDirectory

        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from pypdf import PdfReader

        from certificates.models import CertificateTemplate
        from certificates.services.pdf_generator import (
            DEFAULT_MARKSHEET_LAYOUT,
            generate_document_pdf,
        )

        image_buffer = BytesIO()
        Image.new("RGB", (842, 595), "white").save(image_buffer, format="PNG")
        image_buffer.seek(0)

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                template = CertificateTemplate.objects.create(
                    name="Test Marksheet Background",
                    document_type="MARKSHEET",
                    background_file=SimpleUploadedFile(
                        "marksheet-background.png",
                        image_buffer.getvalue(),
                        content_type="image/png",
                    ),
                )
                generated = generate_document_pdf(
                    template,
                    {"student_name": "Test Student"},
                    DEFAULT_MARKSHEET_LAYOUT,
                )
                reader = PdfReader(BytesIO(generated))
                self.assertEqual(len(reader.pages), 1)

        last_subject_y = DEFAULT_MARKSHEET_LAYOUT["subject_15_name"]["y"]
        self.assertGreater(last_subject_y, 0)
