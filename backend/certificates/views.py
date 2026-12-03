
from django.db import transaction
import calendar
import re

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from .models import Certificate, TypingCertificate
from admissions.models import Admission
from students.models import Student
from .serializers import CertificateSerializer, TypingCertificateSerializer

from django.shortcuts import get_object_or_404
from django.utils import timezone
from datetime import timedelta

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser

from django.core.files.base import ContentFile
from django.http import HttpResponse

from .services.pdf_generator import (
    generate_certificate_pdf,
    generate_marksheet_pdf,
)

def _add_months(value, months):
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, calendar.monthrange(year, month)[1])
    return value.replace(year=year, month=month, day=day)


def ensure_course_duration_completed(center, student, course):
    admission = Admission.objects.filter(
        center=center,
        student=student,
        course=course,
        status__in=["CONFIRMED", "COMPLETED"],
    ).order_by("admission_date").first()
    if not admission:
        raise PermissionDenied("A confirmed admission record is required before requesting a certificate.")

    match = re.search(r"(\d+)\s*(months?|years?|yrs?)\b", str(course.duration).strip().lower())
    if not match:
        raise PermissionDenied(f"The course duration '{course.duration}' cannot be evaluated. Contact Super Admin.")
    count = int(match.group(1))
    unit = match.group(2)
    months = count * 12 if unit.startswith("year") or unit.startswith("yr") else count
    eligible_date = _add_months(admission.admission_date, months)
    today = timezone.localdate()
    if today < eligible_date:
        raise PermissionDenied(f"Course duration is not complete. Certificate requests are available from {eligible_date:%d %b %Y}.")
    deadline = eligible_date + timedelta(days=30)
    if today > deadline:
        raise PermissionDenied(f"The 30-day certificate request window ended on {deadline:%d %b %Y}.")
    return eligible_date

class CenterCertificateListCreateAPIView(
    generics.ListCreateAPIView
):
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_center(self):
        user = self.request.user

        if getattr(user, "role", None) != "CENTER":
            raise PermissionDenied(
                "Only Center users can access certificates."
            )

        center = getattr(user, "center_profile", None)

        if center is None:
            raise PermissionDenied(
                "No center is associated with this account."
            )

        return center

    def get_queryset(self):
        center = self.get_center()

        return (
            Certificate.objects
            .filter(center=center)
            .select_related(
                "center",
                "student",
                "course",
                "result",
                "result__exam",
                "result__exam__batch",
                "issued_by",
                "requested_by",
                "approved_by",
                "template",
            )
            .order_by("-created_at")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        center = self.get_center()

        student = serializer.validated_data["student"]
        course = serializer.validated_data["course"]

        student = student.__class__.objects.select_for_update().get(
            pk=student.pk
        )

        if student.center_id != center.id:
            raise PermissionDenied(
                "Selected student does not belong to your center."
            )

        if (
            student.course_id is not None
            and student.course_id != course.id
        ):
            raise PermissionDenied(
                "Selected course does not match the student's course."
            )

        completion_date = ensure_course_duration_completed(
            center,
            student,
            course,
        )

        # Exam result is not required for certificate requests.
        # Keep an optional, validated official result if the Center supplied one.
        # Subject-wise marks remain sufficient when no exam result is linked.
        serializer.save(completion_date=completion_date)


class CenterCertificateRequestsExportAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if getattr(request.user, "role", None) != "CENTER":
            raise PermissionDenied("Only Center users can export certificate requests.")
        center = getattr(request.user, "center_profile", None)
        if center is None:
            raise PermissionDenied("No center is associated with this account.")

        from io import BytesIO
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment

        records = Certificate.objects.filter(center=center).select_related(
            "student", "course", "result"
        ).order_by("-created_at")
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Certificate Requests"
        headers = [
            "Student Name",
            "Father's Name",
            "Registration Number",
            "Course",
            "Percentage Submitted",
            "Percentage Verified",
            "Verification Status",
            "Request Date",
            "Status",
            "Rejection Reason",
        ]
        sheet.append(headers)
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="173B67")
            cell.alignment = Alignment(horizontal="center")
        for item in records:
            student_name = f"{item.student.first_name} {item.student.last_name}".strip()
            sheet.append([
                student_name,
                item.student.father_name,
                item.student.registration_number,
                item.course.course_name,
                float(item.submitted_percentage) if item.submitted_percentage is not None else None,
                float(item.verified_percentage) if item.verified_percentage is not None else None,
                item.verification_status,
                item.created_at.strftime("%Y-%m-%d"),
                item.status,
                item.rejection_reason,
            ])
        for column_cells in sheet.columns:
            max_length = max((len(str(cell.value or "")) for cell in column_cells), default=12)
            sheet.column_dimensions[column_cells[0].column_letter].width = min(max(max_length + 2, 14), 36)
        output = BytesIO()
        workbook.save(output)
        response = HttpResponse(output.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        response["Content-Disposition"] = 'attachment; filename="ASM-Certificate-Requests.xlsx"'
        return response


class CenterCertificateDetailAPIView(
    generics.RetrieveUpdateAPIView
):
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_center(self):
        user = self.request.user

        if getattr(user, "role", None) != "CENTER":
            raise PermissionDenied(
                "Only Center users can manage certificates."
            )

        center = getattr(user, "center_profile", None)

        if center is None:
            raise PermissionDenied(
                "No center is associated with this account."
            )

        return center

    def get_queryset(self):
        center = self.get_center()

        return (
            Certificate.objects
            .filter(center=center)
            .select_related(
                "center",
                "student",
                "course",
                "result",
                "result__exam",
                "result__exam__batch",
                "issued_by",
                "requested_by",
                "approved_by",
                "template",
            )
        )


    @transaction.atomic
    def perform_update(self, serializer):
        center = self.get_center()

        student = serializer.validated_data.get(
            "student",
            serializer.instance.student,
        )

        course = serializer.validated_data.get(
            "course",
            serializer.instance.course,
        )

        student = student.__class__.objects.select_for_update().get(
            pk=student.pk
        )

        if student.center_id != center.id:
            raise PermissionDenied(
                "Selected student does not belong to your center."
            )

        if (
            student.course_id is not None
            and student.course_id != course.id
        ):
            raise PermissionDenied(
                "Selected course does not match the student's course."
            )

        completion_date = ensure_course_duration_completed(
            center,
            student,
            course,
        )

        # Exam result is not required for certificate requests.
        # Keep an optional, validated official result if the Center supplied one.
        # Subject-wise marks remain sufficient when no exam result is linked.
        serializer.save(completion_date=completion_date)



class SuperAdminPendingCertificatesAPIView(
    generics.ListAPIView
):
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can view certificate requests."
            )

        return (
            Certificate.objects
            .filter(status__in=[Certificate.PENDING, Certificate.APPROVED])
            .select_related(
                "center",
                "student",
                "course",
            )
            .order_by("created_at")
        )



class SuperAdminVerifyCertificatePercentageAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can verify submitted percentages."
            )

        certificate = get_object_or_404(
            Certificate.objects.select_for_update(),
            pk=pk,
        )

        if certificate.status != Certificate.PENDING:
            return Response(
                {"detail": "Only pending certificate requests can be verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = str(request.data.get("action", "VERIFY")).upper()
        notes = str(request.data.get("notes", "")).strip()
        submitted = certificate.submitted_percentage
        subject_rows = list(certificate.subject_marks.all())

        if submitted is None:
            return Response(
                {"detail": "The Center has not submitted a percentage."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == "REJECT":
            if not notes:
                return Response(
                    {"notes": "A reason is required when rejecting verification."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            certificate.verification_status = Certificate.VERIFICATION_REJECTED
            certificate.rejection_reason = notes
            certificate.verification_notes = notes
            certificate.status = Certificate.REJECTED

        elif action in {"VERIFY", "CORRECT"}:
            if not subject_rows:
                return Response(
                    {"detail": "Subject-wise marks are missing. The Center must submit marks against the configured course modules."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            failed_subjects = [
                row.subject_name
                for row in subject_rows
                if row.obtained_marks < row.minimum_marks
            ]
            if failed_subjects:
                return Response(
                    {"detail": "Student has not passed the minimum marks in: " + ", ".join(failed_subjects)},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # When an official result is linked, it is authoritative and must be PASS.
            # When no exam result exists, verification is based on the immutable
            # subject-wise marks snapshot submitted with this request.
            if certificate.result_id:
                if certificate.result.result_status != "PASS":
                    return Response(
                        {"detail": "The linked official examination result is not PASS. This request cannot be approved for issuance."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                official_percentage = certificate.result.percentage
                if action == "CORRECT":
                    if not notes:
                        return Response(
                            {"notes": "A reason is required when correcting the submitted percentage."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    certificate.verified_percentage = official_percentage
                else:
                    if submitted != official_percentage:
                        return Response(
                            {"detail": "The submitted percentage differs from the official result. Use CORRECT with an evidence-based note."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    certificate.verified_percentage = submitted
            else:
                if action == "CORRECT":
                    return Response(
                        {"detail": "No official examination result is linked. Verify the submitted subject-wise marks instead."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                certificate.verified_percentage = submitted

            certificate.verification_status = Certificate.VERIFICATION_VERIFIED
            certificate.verification_notes = notes

        else:
            return Response(
                {"action": "Use VERIFY, CORRECT or REJECT."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        certificate.verified_by = request.user
        certificate.verified_at = timezone.now()
        certificate.save()

        return Response(
            {
                "detail": "Percentage verification updated.",
                "certificate": CertificateSerializer(certificate).data,
            },
            status=status.HTTP_200_OK,
        )


class SuperAdminApproveCertificateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):

        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can approve certificates."
            )

        certificate = get_object_or_404(
            Certificate.objects.select_for_update(),
            pk=pk,
        )

        if certificate.status != Certificate.PENDING:
            return Response(
                {"detail": "Only pending requests can be approved."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if certificate.verification_status != Certificate.VERIFICATION_VERIFIED:
            return Response(
                {
                    "detail": (
                        "Verify the Center-submitted percentage "
                        "before approving the certificate."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if certificate.verified_percentage is None:
            return Response(
                {"detail": "A verified percentage is required before approval."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        certificate.status = Certificate.APPROVED
        certificate.approved_by = request.user
        certificate.approved_at = timezone.now()
        certificate.rejection_reason = ""

        certificate.save()

        return Response(
            {
                "message": "Certificate request approved successfully.",
                "certificate": CertificateSerializer(certificate).data,
            },
            status=status.HTTP_200_OK,
        )


class SuperAdminRejectCertificateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):

        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can reject certificates."
            )

        certificate = get_object_or_404(
            Certificate.objects.select_for_update(),
            pk=pk,
        )

        if certificate.status != Certificate.PENDING:
            return Response(
                {"detail": "Only pending requests can be rejected."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = str(request.data.get("reason", "")).strip()

        if not reason:
            return Response(
                {"reason": "Rejection reason is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        certificate.status = Certificate.REJECTED
        certificate.rejection_reason = reason
        certificate.verification_status = Certificate.VERIFICATION_REJECTED
        certificate.verification_notes = reason
        certificate.verified_by = request.user
        certificate.verified_at = timezone.now()
        certificate.approved_by = None
        certificate.approved_at = None

        certificate.save()

        return Response(
            {
                "message": "Certificate request rejected.",
                "certificate": CertificateSerializer(certificate).data,
            },
            status=status.HTTP_200_OK,
        )


class SuperAdminTypingCertificateListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = TypingCertificateSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can manage typing certificates.")
        return TypingCertificate.objects.select_related("student", "center", "uploaded_by")

    def create(self, request, *args, **kwargs):
        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can issue typing certificates.")
        registration_number = str(request.data.get("registration_number", "")).strip()
        if not registration_number:
            raise ValidationError({"registration_number": "Registration Number is required."})
        student = get_object_or_404(Student.objects.select_related("center"), registration_number=registration_number)
        payload = {
            "certificate_number": request.data.get("certificate_number", ""),
            "generated_file": request.FILES.get("generated_file"),
            "issue_date": request.data.get("issue_date") or timezone.localdate(),
            "is_active": True,
        }
        serializer = self.get_serializer(data=payload)
        serializer.is_valid(raise_exception=True)
        serializer.save(student=student, center=student.center, uploaded_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class PublicDocumentLookupAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        registration_number = str(request.query_params.get("registration_number", "")).strip()
        document_type = str(request.query_params.get("document", "")).strip().lower()
        if not registration_number:
            return Response({"available": False, "message": "Enter a Registration Number."}, status=status.HTTP_400_BAD_REQUEST)
        if document_type not in {"certificate", "marksheet", "typing"}:
            return Response({"available": False, "message": "Select a valid document type."}, status=status.HTTP_400_BAD_REQUEST)

        if document_type == "typing":
            record = TypingCertificate.objects.select_related("student").filter(
                student__registration_number=registration_number,
                is_active=True,
            ).first()
            file_field = record.generated_file if record else None
        else:
            record = Certificate.objects.select_related("student").filter(
                student__registration_number=registration_number,
                status=Certificate.ISSUED,
            ).first()
            file_field = (record.generated_file if document_type == "certificate" else record.generated_marksheet_file) if record else None

        if not record or not file_field:
            label = {"certificate": "Certificate", "marksheet": "Marksheet", "typing": "Typing Certificate"}[document_type]
            return Response({"available": False, "message": f"{label} has not been issued for this Registration Number."}, status=status.HTTP_200_OK)

        return Response({
            "available": True,
            "document": document_type,
            "registration_number": registration_number,
            "certificate_number": getattr(record, "certificate_number", ""),
            "url": request.build_absolute_uri(file_field.url),
            "message": "Document found.",
        }, status=status.HTTP_200_OK)


from .models import CertificateTemplate
from .serializers import CertificateTemplateSerializer


class SuperAdminCertificateTemplateListCreateAPIView(
    generics.ListCreateAPIView
):
    serializer_class = CertificateTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can manage certificate templates."
            )

        return CertificateTemplate.objects.all()

    def perform_create(self, serializer):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can upload certificate templates."
            )

        serializer.save(
            uploaded_by=self.request.user,
            is_active=False,
        )


class SuperAdminActivateCertificateTemplateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):

        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can activate certificate templates."
            )

        template = get_object_or_404(
            CertificateTemplate.objects.select_for_update(),
            pk=pk,
        )

        CertificateTemplate.objects.filter(
            document_type=template.document_type,
        ).exclude(
            pk=template.pk
        ).update(is_active=False)

        template.is_active = True
        template.save(update_fields=["is_active", "updated_at"])

        return Response(
            {
                "message": "Certificate template activated successfully.",
                "template_id": template.id,
                "template_name": template.name,
            },
            status=status.HTTP_200_OK,
        )

class SuperAdminPreviewCertificateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can preview documents.")
        certificate = get_object_or_404(Certificate.objects.select_related("result", "student", "center", "course"), pk=pk)
        if certificate.status != Certificate.APPROVED or certificate.verification_status != Certificate.VERIFICATION_VERIFIED:
            return Response({"detail": "Approve the verified request before previewing documents."}, status=status.HTTP_400_BAD_REQUEST)
        document_type = str(request.query_params.get("document", "certificate")).lower()
        if document_type == "certificate":
            template = CertificateTemplate.objects.filter(document_type="CERTIFICATE", is_active=True).first()
            generator = generate_certificate_pdf
            filename = f"{certificate.certificate_number}_preview.pdf"
        elif document_type == "marksheet":
            template = CertificateTemplate.objects.filter(document_type="MARKSHEET", is_active=True).first()
            generator = generate_marksheet_pdf
            filename = f"{certificate.certificate_number}_marksheet_preview.pdf"
        else:
            return Response({"detail": "Document must be certificate or marksheet."}, status=status.HTTP_400_BAD_REQUEST)
        if not template:
            return Response({"detail": f"No active {document_type} template is configured."}, status=status.HTTP_400_BAD_REQUEST)
        # Preview should show the same issue date that the Issue action will
        # persist when the request is issued today. Do not save this provisional
        # date to the database during preview.
        if certificate.issue_date is None:
            certificate.issue_date = timezone.localdate()

        pdf_bytes = generator(certificate, template)
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response


class SuperAdminIssueCertificateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):

        if getattr(request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied(
                "Only Super Admin can issue certificates."
            )

        certificate = get_object_or_404(
            Certificate.objects.select_for_update(),
            pk=pk,
        )

        if certificate.status != Certificate.APPROVED:
            return Response(
                {"detail": "Only approved certificates can be issued."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if certificate.verification_status != Certificate.VERIFICATION_VERIFIED:
            return Response(
                {"detail": "The examination percentage must be verified before issuing documents."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        certificate_template = CertificateTemplate.objects.filter(
            document_type="CERTIFICATE",
            is_active=True,
        ).first()

        marksheet_template = CertificateTemplate.objects.filter(
            document_type="MARKSHEET",
            is_active=True,
        ).first()

        if not certificate_template or not marksheet_template:
            return Response(
                {
                    "detail": (
                        "Please activate both Certificate and "
                        "Marksheet templates before issuing."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        certificate.issue_date = timezone.localdate()
        certificate.template = certificate_template
        certificate.marksheet_template = marksheet_template

        certificate_pdf = generate_certificate_pdf(
            certificate,
            certificate_template,
        )

        marksheet_pdf = generate_marksheet_pdf(
            certificate,
            marksheet_template,
        )

        certificate.generated_file.save(
            f"{certificate.certificate_number}.pdf",
            ContentFile(certificate_pdf),
            save=False,
        )

        certificate.generated_marksheet_file.save(
            f"{certificate.certificate_number}_marksheet.pdf",
            ContentFile(marksheet_pdf),
            save=False,
        )

        certificate.status = Certificate.ISSUED
        certificate.issued_by = request.user

        certificate.save()

        return Response(
            {
                "message": "Certificate and marksheet issued successfully.",
                "certificate": CertificateSerializer(certificate).data,
            },
            status=status.HTTP_200_OK,
        )

class SuperAdminCertificateTemplateDetailAPIView(generics.RetrieveUpdateAPIView):
    """Allow Super Admin to update a template's saved visual layout."""
    serializer_class = CertificateTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = CertificateTemplate.objects.all()
    http_method_names = ["get", "patch", "put", "head", "options"]

    def get_object(self):
        if getattr(self.request.user, "role", None) != "SUPER_ADMIN":
            raise PermissionDenied("Only Super Admin can edit certificate templates.")
        return get_object_or_404(CertificateTemplate, pk=self.kwargs["pk"])

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", True)
        instance = self.get_object()
        data = request.data.copy()
        # Layout edits must never replace the uploaded background or activation state.
        data.pop("background_file", None)
        data.pop("is_active", None)
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
