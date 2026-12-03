from django.urls import path
from .views import (CourseDetailAPIView, CourseListAPIView, CourseSubjectListCreateAPIView, CourseSubjectDetailAPIView)

urlpatterns = [
    path("", CourseListAPIView.as_view(), name="course-list-create"),
    path("<int:course_id>/subjects/", CourseSubjectListCreateAPIView.as_view(), name="course-subject-list-create"),
    path("<int:course_id>/subjects/<int:pk>/", CourseSubjectDetailAPIView.as_view(), name="course-subject-detail"),
    path("<int:pk>/", CourseDetailAPIView.as_view(), name="course-detail"),
]
