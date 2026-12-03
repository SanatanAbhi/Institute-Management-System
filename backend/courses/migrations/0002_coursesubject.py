from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies = [("courses", "0001_initial")]
    operations = [migrations.CreateModel(
        name="CourseSubject",
        fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("name", models.CharField(max_length=150)),
            ("maximum_marks", models.DecimalField(decimal_places=2, default=100, max_digits=8)),
            ("minimum_marks", models.DecimalField(decimal_places=2, default=30, max_digits=8)),
            ("display_order", models.PositiveIntegerField(default=0)),
            ("is_active", models.BooleanField(default=True)),
            ("course", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="subjects", to="courses.course")),
        ],
        options={"ordering": ["display_order", "id"]},
    ), migrations.AddConstraint(
        model_name="coursesubject",
        constraint=models.UniqueConstraint(fields=("course", "name"), name="unique_course_subject_name"),
    )]
