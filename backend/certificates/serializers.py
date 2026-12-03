from decimal import Decimal, InvalidOperation
from django.utils import timezone
from rest_framework import serializers

from .models import Certificate, CertificateTemplate, TypingCertificate, CertificateSubjectMark
from courses.models import CourseSubject

class CertificateSerializer(serializers.ModelSerializer):

    completion_date = serializers.DateField(read_only=True)
    center_name = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    father_name = serializers.SerializerMethodField()
    student_registration_number = serializers.SerializerMethodField()
    course_name = serializers.SerializerMethodField()
    result_status = serializers.SerializerMethodField()
    result_grade = serializers.SerializerMethodField()
    result_percentage = serializers.SerializerMethodField()
    issued_by_name = serializers.SerializerMethodField()
    official_percentage = serializers.SerializerMethodField()
    verified_by_name = serializers.SerializerMethodField()
    subject_marks = serializers.ListField(child=serializers.DictField(), write_only=True, required=False)
    subject_marks_details = serializers.SerializerMethodField()

    class Meta:
        model = Certificate

        fields = [
            "id",

            # Center
            "center",
            "center_name",

            # Student
            "student",
            "student_name",
            "father_name",
            "student_registration_number",

            # Course
            "course",
            "course_name",

            # Result
            "result",
            "result_status",
            "result_grade",
            "result_percentage",
            "official_percentage",
            "subject_marks",
            "subject_marks_details",

            # Percentage verification
            "submitted_percentage",
            "verified_percentage",
            "verification_status",
            "verified_by",
            "verified_by_name",
            "verified_at",
            "verification_notes",
            "declaration_accepted",

            # Certificate details
            "certificate_number",
            "completion_date",
            "issue_date",
            "grade",
            "percentage",
            "status",
            "remarks",

            # Request and approval
            "requested_by",
            "approved_by",
            "approved_at",
            "rejection_reason",

            # Template and generated document
            "template",
            "marksheet_template",
            "generated_file",
            "generated_marksheet_file",

            "marksheet_template",
            "generated_marksheet_file",

            # Issuance details
            "issued_by",
            "issued_by_name",

            # Timestamps
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "center",
            "center_name",

            "student_name",
            "father_name",
            "student_registration_number",
            "course_name",

            "result_status",
            "result_grade",
            "result_percentage",
            "official_percentage",
            "verified_percentage",
            "verification_status",
            "verified_by",
            "verified_by_name",
            "verified_at",
            "verification_notes",

            "certificate_number",
            "issue_date",
            "grade",
            "percentage",

            "status",
            "requested_by",
            "approved_by",
            "approved_at",
            "rejection_reason",

            "template",
            "marksheet_template",
            "generated_file",
            "generated_marksheet_file",

            "marksheet_template",
            "generated_marksheet_file",

            "issued_by",
            "issued_by_name",

            "created_at",
            "updated_at",
        ]

    def get_center_name(self, obj):
        return str(obj.center)

    def get_student_name(self, obj):

        student = obj.student

        full_name = (
            f"{student.first_name} {student.last_name}"
        ).strip()

        return full_name or str(student)

    def get_father_name(self, obj):
        return getattr(obj.student, "father_name", "") or ""

    def get_student_registration_number(self, obj):

        return getattr(
            obj.student,
            "registration_number",
            None,
        )

    def get_course_name(self, obj):

        return getattr(
            obj.course,
            "course_name",
            str(obj.course),
        )

    def get_result_status(self, obj):
        return obj.result.get_result_status_display() if obj.result_id else None

    def get_result_grade(self, obj):
        return obj.result.grade if obj.result_id else None

    def get_result_percentage(self, obj):
        # This field represents the linked official examination result only.
        # Do not echo the Center-submitted percentage as an "official" result.
        return obj.result.percentage if obj.result_id else None

    def get_official_percentage(self, obj):
        return obj.result.percentage if obj.result_id else None

    def get_subject_marks_details(self, obj):
        return [{
            "id": row.id, "course_subject": row.course_subject_id, "subject_name": row.subject_name,
            "maximum_marks": str(row.maximum_marks),
            "minimum_marks": str(row.minimum_marks),
            "obtained_marks": str(row.obtained_marks),
        } for row in obj.subject_marks.all()]

    def get_verified_by_name(self, obj):
        if not obj.verified_by:
            return None
        return obj.verified_by.get_full_name() or obj.verified_by.username

    def get_issued_by_name(self, obj):

        if not obj.issued_by:
            return None

        full_name = (
            f"{obj.issued_by.first_name} "
            f"{obj.issued_by.last_name}"
        ).strip()

        return full_name or obj.issued_by.username

    def validate(self, attrs):

        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError(
                "Authentication is required."
            )

        user = request.user

        if getattr(user, "role", None) != "CENTER":
            raise serializers.ValidationError(
                "Only Center users can manage certificates."
            )

        center = getattr(user, "center_profile", None)

        if center is None:
            raise serializers.ValidationError(
                "No center is associated with this account."
            )

        student = attrs.get(
            "student",
            getattr(self.instance, "student", None),
        )

        course = attrs.get(
            "course",
            getattr(self.instance, "course", None),
        )

        completion_date = attrs.get(
            "completion_date",
            getattr(self.instance, "completion_date", None),
        )

        issue_date = attrs.get(
            "issue_date",
            getattr(self.instance, "issue_date", None),
        )

        status = attrs.get(
            "status",
            getattr(self.instance, "status", Certificate.DRAFT),
        )

        if student is None:
            raise serializers.ValidationError({
                "student": "A student must be selected."
            })

        if course is None:
            raise serializers.ValidationError({
                "course": "A course must be selected."
            })

        if student.center_id != center.id:
            raise serializers.ValidationError({
                "student": (
                    "Selected student does not belong "
                    "to your center."
                )
            })

        student_course_id = getattr(student, "course_id", None)

        if (
            student_course_id is not None
            and student_course_id != course.id
        ):
            raise serializers.ValidationError({
                "course": (
                    "Selected course does not match "
                    "the student's course."
                )
            })

        linked_result = attrs.get(
            "result",
            getattr(self.instance, "result", None),
        )
        if linked_result is not None:
            result_course_id = getattr(
                getattr(linked_result.exam, "batch", None),
                "course_id",
                None,
            )
            if (
                linked_result.student_id != student.id
                or linked_result.center_id != center.id
                or result_course_id != course.id
            ):
                raise serializers.ValidationError({
                    "result": "The selected official result must belong to this student, center and course."
                })

        incoming_marks = attrs.get("subject_marks")
        configured_subjects = list(CourseSubject.objects.filter(course=course, is_active=True))
        if configured_subjects:
            if incoming_marks is None and not self.instance:
                raise serializers.ValidationError({"subject_marks": "Enter marks for every configured course subject."})
            if incoming_marks is not None:
                submitted_by_id = {str(item.get("course_subject")): item for item in incoming_marks}
                if len(submitted_by_id) != len(configured_subjects) or set(submitted_by_id) != {str(item.id) for item in configured_subjects}:
                    raise serializers.ValidationError({"subject_marks": "Marks must be supplied for every active subject exactly once."})
                total_maximum = Decimal("0")
                total_obtained = Decimal("0")
                for subject in configured_subjects:
                    row = submitted_by_id[str(subject.id)]
                    try:
                        obtained = Decimal(str(row.get("obtained_marks")))
                    except (TypeError, ValueError, InvalidOperation):
                        raise serializers.ValidationError({"subject_marks": f"Enter valid marks for {subject.name}."})
                    if not obtained.is_finite() or obtained < 0 or obtained > subject.maximum_marks:
                        raise serializers.ValidationError({"subject_marks": f"Obtained marks for {subject.name} must be between 0 and {subject.maximum_marks}."})
                    total_maximum += subject.maximum_marks
                    total_obtained += obtained
                submitted_percentage = (total_obtained / total_maximum * Decimal("100")).quantize(Decimal("0.01")) if total_maximum else Decimal("0.00")
                attrs["submitted_percentage"] = submitted_percentage
        else:
            raise serializers.ValidationError({"subject_marks": "Super Admin must configure subjects and marks for this course before certificate requests can be submitted."})

        declaration_accepted = attrs.get(
            "declaration_accepted",
            getattr(self.instance, "declaration_accepted", False),
        )

        if not declaration_accepted:
            raise serializers.ValidationError({
                "declaration_accepted": (
                    "Please accept the declaration before "
                    "submitting the request."
                )
            })

        if (
            self.instance
            and self.instance.status != Certificate.REJECTED
            and self.instance.submitted_percentage is not None
        ):
            incoming = attrs.get(
                "submitted_percentage",
                self.instance.submitted_percentage,
            )

            if incoming != self.instance.submitted_percentage:
                raise serializers.ValidationError({
                    "submitted_percentage": (
                        "The original submitted percentage "
                        "cannot be changed."
                    )
                })

        if (
            completion_date
            and completion_date > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "completion_date": (
                    "Completion date cannot be in the future."
                )
            })

        if (
            status == Certificate.ISSUED
            and issue_date
            and completion_date
            and issue_date < completion_date
        ):
            raise serializers.ValidationError({
                "issue_date": (
                    "Issue date cannot be before "
                    "the completion date."
                )
            })

        if (
            status == Certificate.ISSUED
            and issue_date
            and issue_date > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "issue_date": (
                    "Issue date cannot be in the future."
                )
            })

        duplicate_query = Certificate.objects.filter(
            student=student,
            course=course,
        )

        if self.instance:
            duplicate_query = duplicate_query.exclude(
                pk=self.instance.pk
            )

        if duplicate_query.exists():
            raise serializers.ValidationError({
                "student": (
                    "A certificate already exists "
                    "for this student and course."
                )
            })

        return attrs

    def create(self, validated_data):

        request = self.context["request"]
        user = request.user

        center = getattr(user, "center_profile", None)

        if center is None:
            raise serializers.ValidationError(
                "No center is associated with this account."
            )

        validated_data["center"] = center
        validated_data["requested_by"] = user
        validated_data["issued_by"] = None
        validated_data["status"] = Certificate.PENDING
        validated_data["verification_status"] = Certificate.VERIFICATION_PENDING

        marks_data = validated_data.pop("subject_marks", None)
        certificate = Certificate.objects.create(**validated_data)
        if marks_data is not None:
            self._save_subject_marks(certificate, marks_data)
        return certificate

    def _save_subject_marks(self, certificate, marks_data):
        configured = {str(item.id): item for item in CourseSubject.objects.filter(course=certificate.course, is_active=True)}
        CertificateSubjectMark.objects.filter(certificate=certificate).delete()
        rows = []
        for item in marks_data:
            subject = configured[str(item["course_subject"])]
            rows.append(CertificateSubjectMark(
                certificate=certificate, course_subject=subject,
                subject_name=subject.name, maximum_marks=subject.maximum_marks,
                minimum_marks=subject.minimum_marks, obtained_marks=item["obtained_marks"],
            ))
        CertificateSubjectMark.objects.bulk_create(rows)

    def update(self, instance, validated_data):

        if instance.status not in [
            Certificate.DRAFT,
            Certificate.REJECTED,
        ]:
            raise serializers.ValidationError(
                "This certificate request can no longer be edited."
            )

        marks_data = validated_data.pop("subject_marks", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)

        instance.status = Certificate.PENDING
        instance.verification_status = Certificate.VERIFICATION_PENDING
        instance.verified_percentage = None
        instance.verified_by = None
        instance.verified_at = None
        instance.verification_notes = ""
        instance.rejection_reason = ""
        instance.requested_by = self.context["request"].user
        instance.issued_by = None

        instance.save()
        if marks_data is not None:
            self._save_subject_marks(instance, marks_data)

        return instance



class CertificateTemplateSerializer(serializers.ModelSerializer):
    page_width = serializers.SerializerMethodField()
    page_height = serializers.SerializerMethodField()

    def get_page_dimensions(self, obj):
        if not obj.background_file:
            return (595.32, 841.92)
        name = obj.background_file.name.lower()
        try:
            if name.endswith(".pdf"):
                from pypdf import PdfReader
                reader = PdfReader(obj.background_file.path)
                page = reader.pages[0]
                return (float(page.mediabox.width), float(page.mediabox.height))
            from PIL import Image
            with Image.open(obj.background_file.path) as image:
                # Raster backgrounds are rendered at 72 dpi for consistent PDF points.
                return (float(image.width), float(image.height))
        except Exception:
            return (595.32, 841.92)

    def get_page_width(self, obj):
        return self.get_page_dimensions(obj)[0]

    def get_page_height(self, obj):
        return self.get_page_dimensions(obj)[1]

    def validate_background_file(self, value):
        allowed_extensions = {".pdf", ".png", ".jpg", ".jpeg"}
        import os
        extension = os.path.splitext(value.name)[1].lower()
        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Template must be a PDF, PNG, JPG or JPEG file."
            )
        return value

    class Meta:
        model = CertificateTemplate

        fields = [
            "id",
            "name",
            "document_type",
            "background_file",
            "layout_config",
            "page_width",
            "page_height",
            "is_active",
            "uploaded_by",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_active",
            "uploaded_by",
            "created_at",
            "updated_at",
        ]

    def validate_background_file(self, file):
        allowed_extensions = [".pdf", ".png", ".jpg", ".jpeg"]
        extension = file.name.lower().rsplit(".", 1)[-1]

        if f".{extension}" not in allowed_extensions:
            raise serializers.ValidationError(
                "Only PDF, PNG, JPG and JPEG files are allowed."
            )

        return file


class TypingCertificateSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    registration_number = serializers.CharField(source="student.registration_number", read_only=True)
    center_name = serializers.CharField(source="center.center_name", read_only=True)

    class Meta:
        model = TypingCertificate
        fields = [
            "id", "student", "student_name", "registration_number",
            "center", "center_name", "certificate_number", "generated_file",
            "issue_date", "is_active", "uploaded_by", "created_at",
        ]
        read_only_fields = ["id", "student", "student_name", "registration_number", "center", "center_name", "uploaded_by", "created_at"]

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip()

    def validate_generated_file(self, value):
        if not value.name.lower().endswith(".pdf"):
            raise serializers.ValidationError("Typing Certificate must be uploaded as a PDF file.")
        return value
