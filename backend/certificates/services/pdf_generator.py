
from io import BytesIO

from django.core.files.base import ContentFile
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, black
from reportlab.lib.utils import ImageReader
from reportlab.lib.utils import simpleSplit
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
    "percentage": {"x": 400, "y": 110, "font_size": 11},
    "grade": {"x": 150, "y": 110, "font_size": 11},
    "result_status": {"x": 300, "y": 110, "font_size": 11},
    "total_obtained_marks": {"x": 560, "y": 130, "font_size": 10},
    "total_maximum_marks": {"x": 650, "y": 130, "font_size": 10},
    "issue_date": {"x": 450, "y": 70, "font_size": 10},
    **{f"subject_{i}_name": {"x": 70, "y": 290 - (i - 1) * 10, "font_size": 8} for i in range(1, 16)},
    **{f"subject_{i}_maximum": {"x": 500, "y": 290 - (i - 1) * 10, "font_size": 8} for i in range(1, 16)},
    **{f"subject_{i}_minimum": {"x": 600, "y": 290 - (i - 1) * 10, "font_size": 8} for i in range(1, 16)},
    **{f"subject_{i}_obtained": {"x": 700, "y": 290 - (i - 1) * 10, "font_size": 8} for i in range(1, 16)},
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

        if field == "student_photo":
            if value:
                try:
                    if "x_pct" in config or "y_pct" in config:
                        px = float(config.get("x_pct", 0)) * pdf_canvas._pagesize[0] / 100
                        py = pdf_canvas._pagesize[1] - (float(config.get("y_pct", 0)) + float(config.get("height_pct", 12))) * pdf_canvas._pagesize[1] / 100
                        pw = float(config.get("width_pct", 10)) * pdf_canvas._pagesize[0] / 100
                        ph = float(config.get("height_pct", 12)) * pdf_canvas._pagesize[1] / 100
                    else:
                        px, py = float(config.get("x", 100)), float(config.get("y", 100))
                        pw, ph = float(config.get("width", 70)), float(config.get("height", 85))
                    pdf_canvas.drawImage(value, px, py, width=pw, height=ph, preserveAspectRatio=True, anchor="c", mask="auto")
                except (OSError, ValueError, TypeError):
                    pass
            continue

        page_width, page_height = pdf_canvas._pagesize
        if "x_pct" in config or "y_pct" in config:
            x = float(config.get("x_pct", 0)) * page_width / 100
            top = float(config.get("y_pct", 0)) * page_height / 100
            box_width = float(config.get("width_pct", 22)) * page_width / 100
            box_height = float(config.get("height_pct", 3)) * page_height / 100
            # Editor coordinates describe the top-left of a field box.
            y = page_height - top - max(box_height, float(config.get("font_size", 12)))
        else:
            x = float(config.get("x", 100))
            y = float(config.get("y", 100))
            box_width = float(config.get("width", 0) or 0)
            box_height = float(config.get("height", 0) or 0)
        font_size = float(config.get("font_size", 12))
        color = HexColor(config.get("color", "#000000"))
        alignment = config.get("align", "left")

        pdf_canvas.setFillColor(color)
        pdf_canvas.setFont("Helvetica", font_size)
        text = str(value)

        # Width is honored for editor layouts so long names do not spill into
        # adjacent columns. Legacy point-based layouts retain single-line output.
        if box_width > 0 and ("x_pct" in config or "y_pct" in config):
            lines = simpleSplit(text, "Helvetica", font_size, box_width)
            line_y = y + max(0, (box_height - font_size) / 2) + font_size
            for line in lines:
                if alignment == "center":
                    pdf_canvas.drawCentredString(x + box_width / 2, line_y, line)
                elif alignment == "right":
                    pdf_canvas.drawRightString(x + box_width, line_y, line)
                else:
                    pdf_canvas.drawString(x, line_y, line)
                line_y -= font_size * 1.2
        elif alignment == "center":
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
        # Attach the background page to a writer before mutating it (pypdf 7+).
        writer = PdfWriter(clone_from=template.background_file.path)
        writer.pages[0].merge_page(overlay_page)
    else:
        writer = PdfWriter()
        writer.add_page(overlay_page)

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
        "issue_date": certificate.issue_date.strftime("%d-%m-%Y") if certificate.issue_date else "",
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
        "student_photo": certificate.student.photo.path if getattr(certificate.student, "photo", None) and certificate.student.photo.name else None,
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
        "result_status": "PASS" if percentage is not None and float(percentage) >= 40 else "FAIL",
        "issue_date": certificate.issue_date.strftime("%d-%m-%Y") if certificate.issue_date else "",
    }

    marks = list(certificate.subject_marks.all())
    total_maximum = sum((row.maximum_marks for row in marks), 0)
    total_obtained = sum((row.obtained_marks for row in marks), 0)
    values["result_status"] = "PASS" if marks and all(row.obtained_marks >= row.minimum_marks for row in marks) else "FAIL"
    values["total_obtained_marks"] = total_obtained
    values["total_maximum_marks"] = total_maximum
    for index, row in enumerate(marks[:15], start=1):
        values[f"subject_{index}_name"] = row.subject_name
        values[f"subject_{index}_maximum"] = row.maximum_marks
        values[f"subject_{index}_minimum"] = row.minimum_marks
        values[f"subject_{index}_obtained"] = row.obtained_marks

    return generate_document_pdf(
        template,
        values,
        DEFAULT_MARKSHEET_LAYOUT,
    )
