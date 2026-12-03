from django.contrib import admin
from .models import CertificateSubjectMark, Certificate, CertificateTemplate, TypingCertificate


@admin.register(TypingCertificate)
class TypingCertificateAdmin(admin.ModelAdmin):
    list_display = ("certificate_number", "student", "center", "issue_date", "is_active")
    list_filter = ("is_active", "issue_date")
    search_fields = ("certificate_number", "student__registration_number", "center__center_code")

admin.site.register(Certificate)
admin.site.register(CertificateTemplate)

admin.site.register(CertificateSubjectMark)
