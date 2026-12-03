
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";
import MarksheetAlignmentEditor from "../components/MarksheetAlignmentEditor";

function errorText(error) {
    const data = error.response?.data;

    if (!data) return error.message || "Something went wrong.";

    if (typeof data === "string") return data;

    if (data.detail) return data.detail;
    if (data.error) return data.error;

    return Object.entries(data)
        .map(([key, value]) => {
            const message = Array.isArray(value) ? value.join(", ") : value;
            return `${key}: ${message}`;
        })
        .join(" | ");
}

function listData(data) {
    if (Array.isArray(data)) return data;
    return data?.results || [];
}

function mediaUrl(path) {
    if (!path) return "";

    if (path.startsWith("http://") || path.startsWith("https://")) {
        return path;
    }

    const origin = new URL(
        api.defaults.baseURL || window.location.origin
    ).origin;

    return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

const STATUS_LABELS = {
    PENDING: "Pending",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    ISSUED: "Issued",
    DRAFT: "Draft",
    REVOKED: "Revoked",
};

export default function SuperAdminCertificates() {
    const [certificates, setCertificates] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [typingCertificates, setTypingCertificates] = useState([]);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [editingTemplate, setEditingTemplate] = useState(null);

    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const [templateBusy, setTemplateBusy] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [documentType, setDocumentType] = useState("CERTIFICATE");
    const [templateName, setTemplateName] = useState("");
    const [backgroundFile, setBackgroundFile] = useState(null);
    const [layoutConfigText, setLayoutConfigText] = useState("{}");
    const [typingRegistration, setTypingRegistration] = useState("");
    const [typingNumber, setTypingNumber] = useState("");
    const [typingFile, setTypingFile] = useState(null);
    const [typingBusy, setTypingBusy] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [certificateResponse, templateResponse, typingResponse] =
                await Promise.all([
                    api.get("/certificates/admin/pending/"),
                    api.get("/certificates/admin/templates/"),
                    api.get("/certificates/admin/typing-certificates/"),
                ]);

            setCertificates(listData(certificateResponse.data));
            setTemplates(listData(templateResponse.data));
            setTypingCertificates(listData(typingResponse.data));
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const activeCertificateTemplate = templates.some(
        (template) =>
            template.document_type === "CERTIFICATE" &&
            template.is_active
    );

    const activeMarksheetTemplate = templates.some(
        (template) =>
            template.document_type === "MARKSHEET" &&
            template.is_active
    );

    const handleVerifyPercentage = async (certificate) => {
        const submitted = Number(certificate.submitted_percentage);
        const officialValue = certificate.result_percentage;
        const hasOfficialResult = officialValue !== null && officialValue !== undefined && Number.isFinite(Number(officialValue));
        let payload = { action: "VERIFY" };

        if (hasOfficialResult && submitted !== Number(officialValue)) {
            const notes = window.prompt(
                `Center submitted: ${submitted}%\nOfficial exam result: ${Number(officialValue)}%\n\nEnter the evidence-based reason for correcting the verified percentage to the official result:`
            );
            if (!notes || !notes.trim()) return;
            payload = { action: "CORRECT", notes: notes.trim() };
        } else {
            const message = hasOfficialResult
                ? `The submitted percentage (${submitted}%) matches the official result. Verify this request?`
                : `No official exam result is linked. Verify the submitted percentage (${submitted}%) using the saved subject-wise marks and minimum marks?`;
            if (!window.confirm(message)) return;
        }

        setBusyId(certificate.id);
        setError("");
        setMessage("");
        try {
            await api.post(`/certificates/admin/${certificate.id}/verify-percentage/`, payload);
            setMessage(`Percentage verification completed for ${certificate.student_name}.`);
            await loadData();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusyId(null);
        }
    };

    const handleApprove = async (certificate) => {
        if (!window.confirm(`Approve the verified certificate request for ${certificate.student_name}?`)) return;
        setBusyId(certificate.id); setError(""); setMessage("");
        try {
            await api.post(`/certificates/admin/${certificate.id}/approve/`);
            setMessage(`Request approved for ${certificate.student_name}. Preview both documents before issuing.`);
            await loadData();
        } catch (err) { setError(errorText(err)); }
        finally { setBusyId(null); }
    };

    const handlePreview = async (certificate, document) => {
        const previewWindow = window.open("about:blank", "_blank");
        if (!previewWindow) {
            setError("Please allow pop-ups to preview the PDF.");
            return;
        }
        setBusyId(certificate.id); setError("");
        try {
            const response = await api.get(`/certificates/admin/${certificate.id}/preview/`, { params: { document }, responseType: "blob" });
            const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
            previewWindow.location.href = url;
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            previewWindow.close();
            setError(errorText(err));
        } finally { setBusyId(null); }
    };

    const handleIssue = async (certificate) => {
        if (!window.confirm(`Issue the Certificate and Marksheet PDFs for ${certificate.student_name}?`)) return;
        setBusyId(certificate.id); setError(""); setMessage("");
        try {
            await api.post(`/certificates/admin/${certificate.id}/issue/`);
            setMessage(`Certificate and Marksheet issued successfully for ${certificate.student_name}.`);
            await loadData();
        } catch (err) { setError(errorText(err)); }
        finally { setBusyId(null); }
    };

    const handleReject = async (certificate) => {
        const reason = window.prompt(
            `Enter rejection reason for ${certificate.student_name}:`
        );

        if (!reason || !reason.trim()) return;

        setBusyId(certificate.id);
        setError("");
        setMessage("");

        try {
            await api.post(
                `/certificates/admin/${certificate.id}/reject/`,
                { reason: reason.trim() }
            );

            setMessage("Certificate request rejected successfully.");
            await loadData();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusyId(null);
        }
    };

    const handleTypingCertificateUpload = async (event) => {
        event.preventDefault();
        if (!typingRegistration.trim() || !typingNumber.trim() || !typingFile) {
            setError("Enter the Registration Number, Typing Certificate Number and select the PDF file.");
            return;
        }
        setTypingBusy(true); setError(""); setMessage("");
        try {
            const data = new FormData();
            data.append("registration_number", typingRegistration.trim());
            data.append("certificate_number", typingNumber.trim());
            data.append("generated_file", typingFile);
            await api.post("/certificates/admin/typing-certificates/", data, { headers: { "Content-Type": "multipart/form-data" } });
            setTypingRegistration(""); setTypingNumber(""); setTypingFile(null); event.target.reset();
            setMessage("Typing Certificate uploaded and issued successfully.");
            await loadData();
        } catch (err) { setError(errorText(err)); }
        finally { setTypingBusy(false); }
    };

    const handleTemplateUpload = async (event) => {
        event.preventDefault();

        if (!templateName.trim() || !backgroundFile) {
            setError("Enter a template name and select a background file.");
            return;
        }

        let layoutConfig;
        try {
            layoutConfig = JSON.parse(layoutConfigText || "{}");
            if (!layoutConfig || Array.isArray(layoutConfig) || typeof layoutConfig !== "object") {
                throw new Error("Layout configuration must be a JSON object.");
            }
        } catch (parseError) {
            setError(`Invalid layout configuration: ${parseError.message}`);
            return;
        }

        setTemplateBusy(true);
        setError("");
        setMessage("");

        try {
            const formData = new FormData();

            formData.append("name", templateName.trim());
            formData.append("document_type", documentType);
            formData.append("background_file", backgroundFile);
            formData.append("layout_config", JSON.stringify(layoutConfig));

            await api.post(
                "/certificates/admin/templates/",
                formData
            );

            setTemplateName("");
            setBackgroundFile(null);
            setLayoutConfigText("{}");
            event.target.reset();

            setMessage(
                `${documentType === "CERTIFICATE" ? "Certificate" : "Marksheet"} template uploaded successfully. Activate it below.`
            );

            await loadData();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setTemplateBusy(false);
        }
    };

    const handleActivateTemplate = async (template) => {
        if (
            !window.confirm(
                `Activate "${template.name}" as the active ${template.document_type.toLowerCase()} template?`
            )
        ) {
            return;
        }

        setTemplateBusy(true);
        setError("");
        setMessage("");

        try {
            await api.post(
                `/certificates/admin/templates/${template.id}/activate/`
            );

            setMessage(`${template.name} activated successfully.`);
            await loadData();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setTemplateBusy(false);
        }
    };

    return (
        <SuperAdminLayout active="admin-certificates">
            <div className="container-fluid py-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                    <div>
                        <h3 className="mb-1">Certificate Management</h3>
                        <p className="text-muted mb-0">
                            Manage certificate requests, templates and PDF issuance.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-primary"
                        onClick={loadData}
                        disabled={loading}
                    >
                        <i className="bi bi-arrow-clockwise me-2"></i>
                        Refresh
                    </button>
                </div>

                {error && (
                    <div className="alert alert-danger alert-dismissible">
                        {error}
                        <button
                            type="button"
                            className="btn-close"
                            onClick={() => setError("")}
                        />
                    </div>
                )}

                {message && (
                    <div className="alert alert-success alert-dismissible">
                        {message}
                        <button
                            type="button"
                            className="btn-close"
                            onClick={() => setMessage("")}
                        />
                    </div>
                )}

                {/* Template status */}
                <div className="row g-3 mb-4">
                    <div className="col-md-6">
                        <div className="card border-0 shadow-sm h-100">
                            <div className="card-body">
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <h6 className="text-muted">
                                            Active Certificate Template
                                        </h6>
                                        <h5 className="mb-0">
                                            {activeCertificateTemplate
                                                ? "Configured"
                                                : "Not configured"}
                                        </h5>
                                    </div>
                                    <i className="bi bi-award fs-2 text-primary"></i>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="col-md-6">
                        <div className="card border-0 shadow-sm h-100">
                            <div className="card-body">
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <h6 className="text-muted">
                                            Active Marksheet Template
                                        </h6>
                                        <h5 className="mb-0">
                                            {activeMarksheetTemplate
                                                ? "Configured"
                                                : "Not configured"}
                                        </h5>
                                    </div>
                                    <i className="bi bi-file-earmark-text fs-2 text-success"></i>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Upload templates */}
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-header bg-white py-3">
                        <h5 className="mb-0">Upload Document Template</h5>
                    </div>

                    <div className="card-body">
                        <form onSubmit={handleTemplateUpload}>
                            <div className="row g-3 align-items-end">
                                <div className="col-md-3">
                                    <label className="form-label">
                                        Document Type
                                    </label>
                                    <select
                                        className="form-select"
                                        value={documentType}
                                        onChange={(e) =>
                                            setDocumentType(e.target.value)
                                        }
                                    >
                                        <option value="CERTIFICATE">
                                            Certificate
                                        </option>
                                        <option value="MARKSHEET">
                                            Marksheet
                                        </option>
                                    </select>
                                </div>

                                <div className="col-md-3">
                                    <label className="form-label">
                                        Template Name
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        value={templateName}
                                        onChange={(e) =>
                                            setTemplateName(e.target.value)
                                        }
                                        placeholder="Enter template name"
                                        required
                                    />
                                </div>

                                <div className="col-md-4">
                                    <label className="form-label">
                                        Background File
                                    </label>
                                    <input
                                        type="file"
                                        className="form-control"
                                        accept=".pdf,.png,.jpg,.jpeg"
                                        onChange={(e) =>
                                            setBackgroundFile(
                                                e.target.files?.[0] || null
                                            )
                                        }
                                        required
                                    />
                                </div>

                                <div className="col-12">
                                    <label className="form-label">Optional Layout Configuration (JSON)</label>
                                    <textarea
                                        className="form-control font-monospace"
                                        rows="3"
                                        value={layoutConfigText}
                                        onChange={(e) => setLayoutConfigText(e.target.value)}
                                        placeholder='{"student_name":{"x":300,"y":390,"font_size":20,"align":"center"}}'
                                    />
                                    <div className="form-text">Leave as {'{}'} to use the default layout. Coordinates are PDF points measured from the bottom-left corner. Use this to align text with your uploaded background.</div>
                                </div>

                                <div className="col-md-2">
                                    <button
                                        type="submit"
                                        className="btn btn-primary w-100"
                                        disabled={templateBusy}
                                    >
                                        {templateBusy
                                            ? "Please wait..."
                                            : "Upload"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>

                {/* Template list */}
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-header bg-white py-3">
                        <h5 className="mb-0">Uploaded Templates</h5>
                    </div>

                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>Name</th>
                                    <th>Type</th>
                                    <th>Background</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {templates.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-4 text-muted">
                                            No templates uploaded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    templates.map((template) => (
                                        <tr key={template.id}>
                                            <td>{template.name}</td>
                                            <td>{template.document_type}</td>
                                            <td>
                                                {template.background_file ? (
                                                    <a
                                                        href={mediaUrl(template.background_file)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        View file
                                                    </a>
                                                ) : (
                                                    "—"
                                                )}
                                            </td>
                                            <td>
                                                {template.is_active ? (
                                                    <span className="badge bg-success">
                                                        Active
                                                    </span>
                                                ) : (
                                                    <span className="badge bg-secondary">
                                                        Inactive
                                                    </span>
                                                )}
                                            </td>
                                            <td className="d-flex gap-2">
                                                <button className="btn btn-sm btn-outline-primary" onClick={() => setEditingTemplate(template)}>
                                                    <i className="bi bi-arrows-move me-1"></i>Edit Layout
                                                </button>
                                                {!template.is_active && (
                                                    <button
                                                        className="btn btn-sm btn-outline-primary"
                                                        onClick={() =>
                                                            handleActivateTemplate(template)
                                                        }
                                                        disabled={templateBusy}
                                                    >
                                                        Activate
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Typing certificate issue and history */}
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-header bg-white py-3"><h5 className="mb-0">Typing Certificate — Upload & Issue</h5></div>
                    <div className="card-body">
                        <form onSubmit={handleTypingCertificateUpload}>
                            <div className="row g-3 align-items-end">
                                <div className="col-md-4"><label className="form-label">Student Registration Number</label><input className="form-control" value={typingRegistration} onChange={e => setTypingRegistration(e.target.value)} required /></div>
                                <div className="col-md-3"><label className="form-label">Typing Certificate Number</label><input className="form-control" value={typingNumber} onChange={e => setTypingNumber(e.target.value)} required /></div>
                                <div className="col-md-3"><label className="form-label">Issued PDF</label><input className="form-control" type="file" accept=".pdf,application/pdf" onChange={e => setTypingFile(e.target.files?.[0] || null)} required /></div>
                                <div className="col-md-2"><button className="btn btn-primary w-100" type="submit" disabled={typingBusy}>{typingBusy ? "Uploading…" : "Upload & Issue"}</button></div>
                            </div>
                        </form>
                        {typingCertificates.length > 0 && <div className="table-responsive mt-4"><table className="table table-sm align-middle mb-0"><thead><tr><th>Registration Number</th><th>Certificate Number</th><th>Issue Date</th><th>PDF</th></tr></thead><tbody>{typingCertificates.map(item => <tr key={item.id}><td>{item.registration_number}</td><td>{item.certificate_number}</td><td>{item.issue_date}</td><td>{item.generated_file ? <a href={mediaUrl(item.generated_file)} target="_blank" rel="noreferrer">View PDF</a> : "—"}</td></tr>)}</tbody></table></div>}
                    </div>
                </div>

                {/* Pending requests */}
                <div className="card border-0 shadow-sm">
                    <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                        <h5 className="mb-0">Certificate Requests — Verification, Approval & Issuance</h5>
                        <span className="badge bg-warning text-dark">
                            {certificates.length} Requests
                        </span>
                    </div>

                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary" />
                            <p className="text-muted mt-2 mb-0">
                                Loading certificate requests...
                            </p>
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0">
                                <thead className="table-light">
                                    <tr>
                                        <th>Student</th>
                                        <th>Registration No.</th>
                                        <th>Center</th>
                                        <th>Course</th>
                                        <th>Center Submitted</th>
                                        <th>Official Result</th>
                                        <th>Verification</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {certificates.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan="9"
                                                className="text-center py-5 text-muted"
                                            >
                                                No pending certificate requests.
                                            </td>
                                        </tr>
                                    ) : (
                                        certificates.map((certificate) => (
                                            <tr key={certificate.id}>
                                                <td className="fw-semibold">
                                                    {certificate.student_name || "—"}
                                                </td>
                                                <td>
                                                    {certificate.student_registration_number || "—"}
                                                </td>
                                                <td>
                                                    {certificate.center_name || "—"}
                                                </td>
                                                <td>
                                                    {certificate.course_name || "—"}
                                                </td>
                                                <td>{certificate.submitted_percentage ?? "—"}%</td>
                                                <td>{certificate.official_percentage ?? certificate.result_percentage ?? "—"}%</td>
                                                <td>
                                                    <span className={`badge ${certificate.verification_status === "VERIFIED" ? "bg-success" : certificate.verification_status === "REJECTED" ? "bg-danger" : "bg-warning text-dark"}`}>
                                                        {certificate.verification_status || "PENDING"}
                                                    </span>
                                                    {certificate.verified_percentage !== null && certificate.verified_percentage !== undefined && <div className="small text-muted">Final: {certificate.verified_percentage}%</div>}
                                                </td>
                                                <td>
                                                    <span className={`badge ${certificate.status === "APPROVED" ? "bg-primary" : "bg-warning text-dark"}`}>
                                                        {STATUS_LABELS[certificate.status] || certificate.status}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="d-flex gap-2 flex-wrap">
                                                        <button className="btn btn-sm btn-outline-secondary" onClick={() => setSelectedRequest(certificate)}>View</button>
                                                        {certificate.status === "PENDING" && certificate.verification_status !== "VERIFIED" && (
                                                            <button className="btn btn-sm btn-outline-primary" onClick={() => handleVerifyPercentage(certificate)} disabled={busyId === certificate.id}>Verify Percentage</button>
                                                        )}
                                                        {certificate.status === "PENDING" && certificate.verification_status === "VERIFIED" && (
                                                            <button className="btn btn-sm btn-success" onClick={() => handleApprove(certificate)} disabled={busyId === certificate.id}>{busyId === certificate.id ? "Processing…" : "Approve Request"}</button>
                                                        )}
                                                        {certificate.status === "APPROVED" && (
                                                            <>
                                                                <button className="btn btn-sm btn-outline-primary" onClick={() => handlePreview(certificate, "certificate")} disabled={busyId === certificate.id || !activeCertificateTemplate}>Preview Certificate</button>
                                                                <button className="btn btn-sm btn-outline-primary" onClick={() => handlePreview(certificate, "marksheet")} disabled={busyId === certificate.id || !activeMarksheetTemplate}>Preview Marksheet</button>
                                                                <button className="btn btn-sm btn-success" onClick={() => handleIssue(certificate)} disabled={busyId === certificate.id || !activeCertificateTemplate || !activeMarksheetTemplate}>{busyId === certificate.id ? "Processing…" : "Issue PDFs"}</button>
                                                            </>
                                                        )}
                                                        {certificate.status === "PENDING" && (
                                                            <button className="btn btn-sm btn-outline-danger" onClick={() => handleReject(certificate)} disabled={busyId === certificate.id}>Reject</button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                {selectedRequest && (
                    <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ background: "#0008", zIndex: 1100 }} onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRequest(null); }}>
                        <div className="bg-white rounded-4 shadow-lg w-100 p-4" style={{ maxWidth: 760, maxHeight: "90vh", overflowY: "auto" }}>
                            <div className="d-flex justify-content-between align-items-center mb-3"><div><h2 className="h5 fw-bold mb-1">Certificate Request Review</h2><div className="small text-secondary">Request #{selectedRequest.id}</div></div><button className="btn-close" onClick={() => setSelectedRequest(null)} /></div>
                            <div className="row g-3">
                                {[ ["Student Name", selectedRequest.student_name], ["Father's Name", selectedRequest.father_name || "—"], ["Registration Number", selectedRequest.student_registration_number], ["Center", selectedRequest.center_name], ["Course", selectedRequest.course_name], ["Completion Date", selectedRequest.completion_date], ["Center Submitted Percentage", `${selectedRequest.submitted_percentage ?? "—"}%`], ["Official Exam Percentage", `${selectedRequest.official_percentage ?? selectedRequest.result_percentage ?? "—"}%`], ["Official Result", selectedRequest.result_status || "—"], ["Exam Grade", selectedRequest.result_grade || "—"], ["Declaration Accepted", selectedRequest.declaration_accepted ? "Yes" : "No"], ["Verification Status", selectedRequest.verification_status], ["Request Status", selectedRequest.status], ["Rejection Reason", selectedRequest.rejection_reason || "—"] ].map(([label, value]) => <div className="col-md-6" key={label}><div className="small text-secondary">{label}</div><div className="fw-semibold">{value ?? "—"}</div></div>)}
                                <div className="col-12 mt-3"><h3 className="h6 fw-bold">Course-wise Subject Marks</h3><div className="table-responsive"><table className="table table-sm table-bordered"><thead className="table-light"><tr><th>Subject</th><th>Maximum</th><th>Minimum</th><th>Obtained</th><th>Status</th></tr></thead><tbody>{(selectedRequest.subject_marks_details || []).map((row) => <tr key={row.id}><td>{row.subject_name}</td><td>{row.maximum_marks}</td><td>{row.minimum_marks}</td><td>{row.obtained_marks}</td><td><span className={`badge ${Number(row.obtained_marks) >= Number(row.minimum_marks) ? "text-bg-success" : "text-bg-danger"}`}>{Number(row.obtained_marks) >= Number(row.minimum_marks) ? "Pass" : "Fail"}</span></td></tr>)}{!(selectedRequest.subject_marks_details || []).length && <tr><td colSpan="5" className="text-center text-secondary">No subject-wise marks were submitted.</td></tr>}</tbody></table></div></div>
                            </div>
                            <div className="text-end mt-4"><button className="btn btn-secondary" onClick={() => setSelectedRequest(null)}>Close</button></div>
                        </div>
                    </div>
                )}
            </div>
            {editingTemplate && <MarksheetAlignmentEditor template={editingTemplate} onClose={() => setEditingTemplate(null)} onSaved={loadData} />}
        </SuperAdminLayout>
    );
}
