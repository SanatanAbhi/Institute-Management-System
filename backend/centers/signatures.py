import os

from django.core.files.base import ContentFile


def ensure_center_director_signature(center):
    """Restore a missing Center signature from its approved Apply Now record."""
    if center is None:
        return False

    if center.director_signature:
        return True

    from applications.models import CenterApplication

    application = (
        CenterApplication.objects
        .filter(created_center_id=center.pk, status="APPROVED")
        .order_by("-reviewed_at", "-created_at")
        .first()
    )

    # Older/manual center records may not have created_center populated.
    # Match by unique email first; otherwise require both center name and phone.
    if application is None and getattr(center, "email", None):
        matches = CenterApplication.objects.filter(
            status="APPROVED", email__iexact=center.email
        ).order_by("-reviewed_at", "-created_at")
        if matches.count() == 1:
            application = matches.first()

    if application is None and getattr(center, "center_name", None) and getattr(center, "phone", None):
        matches = CenterApplication.objects.filter(
            status="APPROVED",
            center_name__iexact=center.center_name,
            phone=center.phone,
        ).order_by("-reviewed_at", "-created_at")
        if matches.count() == 1:
            application = matches.first()

    if application is None or not application.director_signature:
        return False

    source = application.director_signature
    try:
        source.open("rb")
        try:
            content = source.read()
        finally:
            source.close()
        if not content:
            return False
        filename = os.path.basename(source.name) or "director-signature.jpg"
        center.director_signature.save(filename, ContentFile(content), save=True)
        return bool(center.director_signature)
    except (OSError, ValueError):
        return False
