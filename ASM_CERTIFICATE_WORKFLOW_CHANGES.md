# ASM Certificate Workflow Update

This update follows the center workflow specified in the user's earlier ASM project discussion.

## Center dashboard flow

1. **New Admission** – existing admission and wallet process is retained.
2. **Confirmed Students** – course duration completion is shown in green; incomplete duration is shown in red. A Request action is available only from the course completion date through the following 30 days. The button is not gated by the student's PASS flag.
3. **Certificate Requests** – the Request action opens **Certificate & Marks Request in %** for the selected student. Student name, father's name, registration number, course, admission date and completion date are populated from student records. The center enters the percentage, sees the saved director signature when available, accepts the declaration and clicks **Request Submit**.
4. The request is listed under **Certificate Requests** with View, status and Excel export. A rejected request can be resubmitted.
5. **Passed Students** – only after Super Admin has issued the documents, the student appears here. View shows admission/certificate details and both PDFs can be opened/downloaded.
6. **Download Certificate** – the existing public lookup supports Find Certificate, Find Marksheet and Find Typing Certificate by registration number.

## Super Admin flow

- View the request and student/center information.
- Verify the center-entered percentage against the official result. A non-PASS official result cannot be approved for issuance.
- Approve or reject with a reason.
- Upload and activate separate Certificate and Marksheet background templates.
- Preview both PDFs and issue them. Certificate and Marksheet PDFs are generated separately.
- Upload/issue a separate Typing Certificate PDF by registration number.

## API / implementation notes

- Center request creation permits a linked examination result regardless of its PASS/FAIL state; PASS is checked at Super Admin verification/approval, not when the center first requests.
- Center certificate request export returns a real `.xlsx` workbook using `openpyxl`.
- Existing admission, wallet and other project modules were not intentionally changed.

## Local setup

- Backend dependencies: `pip install -r requirements.txt`
- Frontend dependencies: `cd frontend && npm install`
- Start backend using the project's existing Django instructions and start frontend with `npm run dev`.


## Course-wise subject marks update (2026-11-30)

- Super Admin can configure each course's subject/module list, maximum marks, minimum passing marks, display order, and active status from Course Management > Manage Subjects.
- Center Directors can view the configured structure and enter only obtained marks when submitting a certificate request.
- The API validates that every active subject is submitted exactly once and that obtained marks are within the configured maximum.
- Percentage is calculated from total obtained / total maximum marks. Subject-wise marks are saved as a snapshot on the certificate request so later course configuration changes do not rewrite earlier submissions.
- Super Admin request review displays each subject's maximum, minimum, obtained marks, and subject pass/fail status. Verification is blocked if any subject is below its minimum passing marks.
- Marksheet PDF generation now supplies the subject-wise rows and total marks to the template layout. Default positions are provided for up to 15 subjects and can be adjusted through the active Marksheet template's `layout_config`.
- Existing aggregate Result/Exam records and older certificates are retained; the new subject-wise request flow requires subjects to be configured for the course.
- New migrations: `courses.0002_coursesubject` and `certificates.0008_certificatesubjectmark`.

## Audit follow-up (2026-12-02)

- Added a dedicated **Course Subjects** entry in the Super Admin navigation and a course-selection page; the existing Manage Subjects action remains available from Course Management.
- Added an Active toggle to subject management and clearer loading/API error states.
- Center certificate requests can optionally link an official result for the same student, center and course. A request is still allowed without an exam result; Super Admin verifies the subject-wise snapshot in that case. If a result is linked, it must be PASS and any percentage correction requires a reason.
- Fixed rejected-request resubmission so updated subject marks replace the previous snapshot.
- Fixed official-result display/verification so a Center-submitted percentage is not mislabeled as an official exam result.
- Fixed center account relation lookups to use `user.center_profile` in attendance, exams, results and fee workflows.
- Fixed PDF output to contain one page and adjusted default marksheet subject-row positions.
- Added validation for supported Certificate/Marksheet template file extensions and an optional layout JSON field in the Super Admin template upload form.
- Added backend dependency manifest, `.env.example`, and project setup instructions.

## Dashboard, homepage and password-field updates (2026-12-02)

- Added an authenticated `GET /api/centers/dashboard/summary/` endpoint. It returns the logged-in center's name/code, total students, active ASM catalogue courses, active center batches, and outstanding admission balances. Queries are scoped to the authenticated center wherever records are center-owned.
- Replaced hard-coded Center Dashboard statistics with the live summary API and displayed the center name in the welcome heading. Existing wallet and recent-activity API integrations remain in place.
- Removed the Public Training Centers section from the ASM home page.
- Added a reusable accessible `PasswordInput` component with a working show/hide eye control. Applied it to student creation, center creation, Super Admin application approval credentials, and both reset-password fields. Existing Student, Center and Super Admin login password toggles and the Super Admin user password toggle remain available.
- Added backend tests for center dashboard summary access and role restriction.
