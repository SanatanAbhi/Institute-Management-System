
from io import BytesIO

from django.core.files.base import ContentFile
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, black
from reportlab.lib.utils import ImageReader
from pypdf import PdfReader, PdfWriter
from PIL import Image


DEFAULT_CERTIFICATE_LAYOUT = {
    "student_name": {"x": 300, "y": 390, "font_size": 20, "align": "center"},
    "father_name": {"x": 300, "y": 355, "font_size": 12, "align": "center"},
    "registration_number": {"x": 300, "y": 320, "font_size": 12, "align": "center"},
    "course_name": {"x": 300, "y": 285, "font_size": 16, "align": "center"},
    "course_duration": {"x": 300, "y": 255, "font_size": 12, "align": "center"},
    "center_name": {"x": 300, "y": 225, "font_size": 12, "align": "center"},
    "certificate_number": {"x": 80, "y": 550, "font_size": 10},
    "completion_date": {"x": 450, "y": 550, "font_size": 10},
    "issue_date": {"x": 450, "y": 70, "font_size": 10},
    "grade": {"x": 300, "y": 100, "font_size": 14, "align": "center"},
}

DEFAULT_MARKSHEET_LAYOUT = {
    "student_name": {"x": 300, "y": 450, "font_size": 16, "align": "center"},
    "father_name": {"x": 300, "y": 428, "font_size": 11, "align": "center"},
    "registration_number": {"x": 100, "y": 405, "font_size": 11},
    "course_name": {"x": 300, "y": 380, "font_size": 13, "align": "center"},
    "course_duration": {"x": 300, "y": 360, "font_size": 11, "align": "center"},
    "center_name": {"x": 300, "y": 340, "font_size": 11, "align": "center"},
    "certificate_number": {"x": 100, "y": 310, "font_size": 10},
    "completion_date": {"x": 450, "y": 310, "font_size": 10},
    "exam_title": {"x": 300, "y": 285, "font_size": 13, "align": "center"},
    "marks_obtained": {"x": 150, "y": 270, "font_size": 12},
    "maximum_marks": {"x": 300, "y": 270, "font_size": 12},
    "percentage": {"x": 400, "y": 270, "font_size": 12},
    "grade": {"x": 150, "y": 220, "font_size": 12},
    "result_status": {"x": 300, "y": 220, "font_size": 12},
    "issue_date": {"x": 450, "y": 70, "font_size": 10},
}


def _get_document_size(template):
    name = template.background_file.name.lower()

    if name.endswith(".pdf"):
        reader = PdfReader(template.background_file.path)
        page = reader.pages[0]
        return float(page.mediabox.width), float(page.mediabox.height)

    with Image.open(template.background_file.path) as image:
        return float(image.width), float(image.height)


def _draw_text(pdf_canvas, layout, values):
    for field, value in values.items():
        if value is None:
            continue

        config = layout.get(field)
        if not config:
            continue

        x = float(config.get("x", 100))
        y = float(config.get("y", 100))
        font_size = float(config.get("font_size", 12))
        color = HexColor(config.get("color", "#000000"))
        alignment = config.get("align", "left")

        pdf_canvas.setFillColor(color)
        pdf_canvas.setFont("Helvetica", font_size)

        text = str(value)

        if alignment == "center":
            pdf_canvas.drawCentredString(x, y, text)
        elif alignment == "right":
            pdf_canvas.drawRightString(x, y, text)
        else:
            pdf_canvas.drawString(x, y, text)


def generate_document_pdf(template, values, default_layout):
    width, height = _get_document_size(template)
    layout = {**default_layout, **(template.layout_config or {})}

    overlay_buffer = BytesIO()
    pdf_canvas = canvas.Canvas(
        overlay_buffer,
        pagesize=(width, height),
    )

    if not template.background_file.name.lower().endswith(".pdf"):
        pdf_canvas.drawImage(
            ImageReader(template.background_file.path),
            0,
            0,
            width=width,
            height=height,
        )

    _draw_text(pdf_canvas, layout, values)
    pdf_canvas.save()
    overlay_buffer.seek(0)

    overlay_reader = PdfReader(overlay_buffer)
    overlay_page = overlay_reader.pages[0]

    if template.background_file.name.lower().endswith(".pdf"):
        background_reader = PdfReader(template.background_file.path)
        background_page = background_reader.pages[0]
        background_page.merge_page(overlay_page)
        final_page = background_page
    else:
        final_page = overlay_page

    writer = PdfWriter()
    writer.add_page(final_page)

    output = BytesIO()
    writer.write(output)
    output.seek(0)

    return output.getvalue()


def generate_certificate_pdf(certificate, template):
    student = certificate.student
    course = certificate.course
    center = certificate.center

    values = {
        "student_name": f"{student.first_name} {student.last_name}".strip(),
        "father_name": getattr(student, "father_name", ""),
        "registration_number": getattr(student, "registration_number", ""),
        "course_name": getattr(course, "course_name", str(course)),
        "course_duration": getattr(course, "duration", ""),
        "center_name": str(center),
        "certificate_number": certificate.certificate_number,
        "completion_date": certificate.completion_date,
        "issue_date": certificate.issue_date,
        "grade": certificate.grade,
    }

    return generate_document_pdf(
        template,
        values,
        DEFAULT_CERTIFICATE_LAYOUT,
    )



def generate_marksheet_pdf(certificate, template):
    percentage = (
        certificate.verified_percentage
        if certificate.verified_percentage is not None
        else certificate.submitted_percentage
    )

    grade = certificate.grade or ""

    values = {
        "student_name": (
            f"{certificate.student.first_name} "
            f"{certificate.student.last_name}"
        ).strip(),
        "father_name": getattr(
            certificate.student,
            "father_name",
            "",
        ),
        "registration_number": getattr(
            certificate.student,
            "registration_number",
            "",
        ),
        "course_name": getattr(
            certificate.course,
            "course_name",
            str(certificate.course),
        ),
        "course_duration": getattr(
            certificate.course,
            "duration",
            "",
        ),
        "center_name": str(certificate.center),
        "certificate_number": certificate.certificate_number,
        "completion_date": certificate.completion_date,
        "exam_title": "",
        "marks_obtained": "",
        "maximum_marks": "",
        "percentage": percentage,
        "grade": grade,
        "result_status": "",
        "issue_date": certificate.issue_date,
    }

    return generate_document_pdf(
        template,
        values,
        DEFAULT_MARKSHEET_LAYOUT,
    )
