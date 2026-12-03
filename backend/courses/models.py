from django.db import models

# Create your models here.

class Course(models.Model):

    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    ]

    course_code = models.CharField(
        max_length=20,
        unique=True
    )

    course_name = models.CharField(
        max_length=100,
        unique=True
    )

    duration = models.CharField(
        max_length=50
    )

    fee = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='ACTIVE'
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    def __str__(self):
        return f"{self.course_code} - {self.course_name}"

class CourseSubject(models.Model):
    """Super Admin configured subject/module and marks for a course."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="subjects")
    name = models.CharField(max_length=150)
    maximum_marks = models.DecimalField(max_digits=8, decimal_places=2, default=100)
    minimum_marks = models.DecimalField(max_digits=8, decimal_places=2, default=30)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "id"]
        constraints = [models.UniqueConstraint(fields=["course", "name"], name="unique_course_subject_name")]

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.maximum_marks <= 0:
            raise ValidationError({"maximum_marks": "Maximum marks must be greater than zero."})
        if self.minimum_marks < 0 or self.minimum_marks > self.maximum_marks:
            raise ValidationError({"minimum_marks": "Minimum marks must be between zero and maximum marks."})

    def __str__(self):
        return f"{self.course.course_code} - {self.name}"
