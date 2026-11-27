# ASM workflow implementation notes

This build is based on the supplied ASM project and the agreed Bihar-only launch workflow.

## Public Center application

- `Apply Now` opens the Center Joining Application at `/apply-now`.
- The form collects director details, center and residential addresses, Bihar district, facilities, director photograph/signature, identity proof, and qualification proof.
- Public submissions are stored as `CenterApplication` records with `PENDING` status.
- Super Admin reviews applications at `/super-admin-applications`, then either rejects with a reason or approves while setting the Director username and password.
- Approval creates the linked active Center and its wallet. The uploaded Director signature is saved on the Center profile.

## Courses, wallet, and admission

- Course purchase is disabled for the launch workflow. Centers do not pay a separate course purchase fee.
- The Center Dashboard quick actions include New Admission, Confirmed Students, Certificate Requests, Passed Students, and Download Certificate.
- New Admission allows selection of any active course without a purchase prerequisite. A center batch is assigned/created automatically. The form displays Royalty Fee as the configured certificate fee (six-month and one-year fee settings); that amount is deducted from the wallet during admission, subject to the configured minimum-balance rule. The student and admission are created together, the registration number is generated, and the Director signature is snapshotted.
- Confirmed Students contains only admission-created students. Rows are green while the course duration is running and red after completion. There is no Add/Confirm Student action. Certificate requests are limited to 30 days after course completion in both UI and backend.

## Certificate workflow

- The Center submits its percentage and declaration acceptance; the submitted percentage is retained separately.
- Super Admin verifies it against the official percentage calculated from ASM Results. A mismatch requires an evidence-based correction note or rejection.
- Verification user, timestamp, notes, official percentage, submitted percentage, and verified percentage are available in the certificate record/API.
- Approval, preview of each document type, and final issuance are separate actions.
- Certificate and Marksheet PDFs are generated separately. The existing PDF generator uses the aggregate examination marks available in Results; it does not invent subject-wise marks.
- Issued PDF files are stored on the Certificate record, so activating a new template does not rewrite previously issued documents.
- Super Admin can upload an issued Typing Certificate PDF for a student's Registration Number.
- The public `/download-certificate` page has separate Certificate, Marksheet, and Typing Certificate lookups. Missing files return an unavailable message.

## Bihar districts and Center Codes

- The 38 Bihar districts are present in the Center model, public Center Joining form, and Super Admin Center create/edit dropdowns.
- Existing Center Code generation logic was intentionally left unchanged.

## Setup

From the project root:

```bash
python -m venv venv
# Windows Git Bash:
source venv/Scripts/activate
python -m pip install -r requirements.txt
cd backend
python manage.py migrate
python manage.py check
python manage.py runserver
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

`pypdf` is included in `requirements.txt` because the PDF generator imports it.
