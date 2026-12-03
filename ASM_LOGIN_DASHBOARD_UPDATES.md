# ASM Login and Dashboard Updates

## Included
- Center login now submits through the form, so Enter and the Login button use the same authentication flow. The button shows a spinner while authentication/profile verification is running.
- Student, Center and Super Admin login pages now link to the shared password-reset workflow.
- Password reset uses Django's password reset token generator, an email link, token expiry/validation, and Django password validators.
- Center Recent Activities now loads real records for students, admissions, fee payments, batches, attendance, exams, results and certificate requests. View All expands the activity list.
- Super Admin Total Fee Collected opens a successful-payment detail view with receipt, student, center, course, date, payment mode and amount.

## Password reset email configuration
Set these environment variables on the backend service (Render) for real email delivery:

- `FRONTEND_URL=https://ims-frontend-3k1a.onrender.com`
- `EMAIL_HOST` (SMTP host)
- `EMAIL_PORT` (usually `587`)
- `EMAIL_HOST_USER` (SMTP username)
- `EMAIL_HOST_PASSWORD` (SMTP app password)
- `EMAIL_USE_TLS=True`
- `DEFAULT_FROM_EMAIL` (sender address)

If SMTP is not configured, Django uses its console email backend, so reset links are written to backend logs instead of being delivered. Do not commit SMTP credentials to the repository.

## New API routes
- `POST /api/accounts/password-reset/` with `{ "email": "registered@example.com" }`
- `POST /api/accounts/password-reset/confirm/` with `{ "uid": "...", "token": "...", "password": "..." }`
- `GET /api/centers/dashboard/recent-activity/` (authenticated Center account)
- `GET /api/accounts/fee-records/` (authenticated Super Admin)

No database migrations are required for these changes.
