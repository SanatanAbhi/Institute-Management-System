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
