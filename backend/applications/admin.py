from django.contrib import admin
from .models import Application, CenterApplication


@admin.register(CenterApplication)
class CenterApplicationAdmin(admin.ModelAdmin):
    list_display = ("center_name", "director_name", "center_district", "phone", "status", "created_at")
    list_filter = ("status", "center_district", "created_at")
    search_fields = ("center_name", "director_name", "phone", "email")
    readonly_fields = ("created_at", "updated_at", "reviewed_at")


admin.site.register(Application)
