
"""
Custom permissions for the Institute Management System.

These permissions control access based on the authenticated
user's role.
"""

from rest_framework.permissions import BasePermission


# ============================================================
# CENTER OWNER PERMISSION
# ============================================================

class IsCenterOwner(BasePermission):
    """
    Allow access only to authenticated Center users.
    """

    message = "Only authenticated Center users can access this resource."

    def has_permission(self, request, view):
        user = request.user

        return (
            user.is_authenticated
            and getattr(user, "role", None) == "CENTER"
        )


# ============================================================
# SUPER ADMIN PERMISSION
# ============================================================

class IsSuperAdmin(BasePermission):
    """
    Allow access only to authenticated Super Admin users.
    """

    message = "Only authenticated Super Admin users can access this resource."

    def has_permission(self, request, view):
        user = request.user

        return (
            user.is_authenticated
            and getattr(user, "role", None) == "SUPER_ADMIN"
        )
