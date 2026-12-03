# ASM — Acharya Skill Mission

ASM is a Django REST Framework + React application for managing training centers, courses, batches, admissions, student records, wallet operations, exams/results, and certificate/marksheet issuance.

## Backend setup (Windows / Git Bash)

```bash
cd backend
py -3.14 -m venv venv
source venv/Scripts/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` with a private `DJANGO_SECRET_KEY` and the local MySQL database credentials. Do not commit or share `.env`.

Apply migrations without deleting existing records:

```bash
python manage.py migrate
python manage.py check
python manage.py runserver
```

## Frontend setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The default frontend API URL is `http://127.0.0.1:8000/api`. Override it by setting `VITE_API_BASE_URL` in a frontend `.env` file when needed.

## Certificate and marksheet workflow

1. Super Admin opens **Course Subjects** in the administration navigation, selects a course, and configures active subject modules with maximum marks and minimum passing marks.
2. Center opens a confirmed student's certificate request during the 30-day period beginning on the course-duration completion date.
3. Center enters obtained marks for each configured active subject. The percentage is calculated from total obtained marks / total maximum marks. An official exam result can optionally be linked when available.
4. Super Admin reviews the immutable subject-wise marks snapshot. Every subject must meet its configured minimum. If an official result was linked, it must be PASS; any percentage correction to that official result requires an evidence-based note.
5. Super Admin verifies and approves the request, uploads/activates separate Certificate and Marksheet background templates, previews both documents, and issues both PDFs.
6. Center sees issued students under Passed Students and can view/download the separate PDFs.

Course subject configuration is required before a Center can submit a subject-wise certificate request. Existing submitted marks are stored as a snapshot so later course subject edits do not rewrite earlier requests.

## Template layout configuration

Super Admin can upload PDF, PNG, JPG or JPEG backgrounds for Certificate and Marksheet separately. The optional `layout_config` JSON field overrides default field positions. Coordinates are PDF points measured from the bottom-left corner. Leave the configuration as `{}` to use the defaults.

## Data safety

- Never run `flush`, drop the database, or delete existing media as part of a normal update.
- Apply new migrations with `python manage.py migrate`.
- Keep `.env`, database files, media uploads, virtual environments, and `node_modules` out of source ZIPs and version control.
