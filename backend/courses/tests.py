from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from accounts.models import User
from courses.models import Course, CourseSubject


class CourseSubjectManagementAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="subject_admin",
            password="test-password",
            role="SUPER_ADMIN",
        )
        self.center_user = User.objects.create_user(
            username="subject_center",
            password="test-password",
            role="CENTER",
        )
        self.course = Course.objects.create(
            course_code="SUB001",
            course_name="Subject Test Course",
            duration="6 months",
            fee="0.00",
            status="ACTIVE",
        )
        self.client = APIClient()
        self.url = f"/api/courses/{self.course.id}/subjects/"

    def test_super_admin_can_create_and_manage_course_subjects(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post(
            self.url,
            {
                "name": "Theory",
                "maximum_marks": "100",
                "minimum_marks": "30",
                "display_order": 1,
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        subject_id = response.data["id"]

        update = self.client.patch(
            f"{self.url}{subject_id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.assertFalse(update.data["is_active"])

    def test_center_can_view_active_subjects_but_cannot_manage_them(self):
        active = CourseSubject.objects.create(
            course=self.course,
            name="Active Module",
            maximum_marks=100,
            minimum_marks=30,
            is_active=True,
        )
        CourseSubject.objects.create(
            course=self.course,
            name="Inactive Module",
            maximum_marks=100,
            minimum_marks=30,
            is_active=False,
        )

        self.client.force_authenticate(user=self.center_user)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([row["id"] for row in response.data], [active.id])

        denied = self.client.post(
            self.url,
            {"name": "Unauthorized", "maximum_marks": 100, "minimum_marks": 30},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
