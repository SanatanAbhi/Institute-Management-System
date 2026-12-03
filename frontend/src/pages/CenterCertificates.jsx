
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";

const asList = (data) => Array.isArray(data) ? data : (data?.results || []);

const fullName = (s) =>
    `${s?.first_name || ""} ${s?.last_name || ""}`.trim() || s?.username || "—";

const dateLabel = (value) =>
    value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN") : "—";

const statusBadge = (status) => ({
    PENDING: "bg-warning text-dark",
    APPROVED: "bg-primary",
    ISSUED: "bg-success",
    REJECTED: "bg-danger",
    DRAFT: "bg-secondary",
    REVOKED: "bg-dark",
}[status] || "bg-secondary");

function errorMessage(error) {
    const data = error?.response?.data;

    if (!data) return error?.message || "Unable to complete the request.";
    if (typeof data === "string") return data;
    if (data.detail) return data.detail;

    return Object.entries(data)
        .map(([key, value]) =>
            `${key}: ${Array.isArray(value) ? value.join(", ") : String(value)}`
        )
        .join(" | ");
}

export default function CenterCertificates() {
    const navigate = useNavigate();
    const location = useLocation();

    const requestedStudentId = new URLSearchParams(location.search).get("studentId");

    const [students, setStudents] = useState([]);
    const [certificates, setCertificates] = useState([]);
    const [centerProfile, setCenterProfile] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [exporting, setExporting] = useState(false);

    const [selectedStudent, setSelectedStudent] = useState(null);
    const [existingRequest, setExistingRequest] = useState(null);

    const [courseSubjects, setCourseSubjects] = useState([]);
    const [subjectsLoading, setSubjectsLoading] = useState(false);
    const [subjectsError, setSubjectsError] = useState("");
    const [centerResults, setCenterResults] = useState([]);
    const [selectedResult, setSelectedResult] = useState("");
    const [obtainedMarks, setObtainedMarks] = useState({});
    const [agreed, setAgreed] = useState(false);

    const [viewItem, setViewItem] = useState(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [search, setSearch] = useState("");

    async function loadData() {
        setLoading(true);
        setError("");

        try {
            const requests = await Promise.allSettled([
                api.get("/students/center/"),
                api.get("/certificates/center/"),
                api.get("/results/center/"),
            ]);

            const [studentRes, certificateRes, resultRes] = requests;

            if (studentRes.status === "fulfilled") {
                setStudents(asList(studentRes.value.data));
            } else {
                setStudents([]);
                setError(`Unable to load students: ${errorMessage(studentRes.reason)}`);
            }

            if (certificateRes.status === "fulfilled") {
                setCertificates(asList(certificateRes.value.data));
            } else {
                setCertificates([]);
                setError(`Unable to load certificate requests: ${errorMessage(certificateRes.reason)}`);
            }

            if (resultRes.status === "fulfilled") {
                setCenterResults(asList(resultRes.value.data));
            } else {
                setCenterResults([]);
            }

            const profileRes = await api.get("/centers/wallet/").catch(() => ({ data: null }));
            setCenterProfile(profileRes.data);

        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (!requestedStudentId || loading) return;

        const student = students.find(
            (item) => String(item.id) === String(requestedStudentId)
        );

        if (!student) {
            setError("The selected student was not found in this center.");
            return;
        }

        const completion = student.duration_completion_date
            ? new Date(`${student.duration_completion_date}T00:00:00`)
            : null;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const days = completion
            ? Math.floor((today.getTime() - completion.getTime()) / 86400000)
            : -1;

        if (!completion || days < 0) {
            setError("Course duration is not completed yet.");
            return;
        }

        if (days > 30) {
            setError("The 30-day certificate request window has expired.");
            return;
        }

        const prior = certificates.find(
            (item) =>
                String(item.student) === String(student.id) &&
                String(item.course) === String(student.course)
        );

        if (prior && !["REJECTED", "DRAFT"].includes(prior.status)) {
            setExistingRequest(prior);
            setSelectedStudent(student);
            setSelectedResult(prior.result ? String(prior.result) : "");
            setAgreed(Boolean(prior.declaration_accepted));
            setError("");
            return;
        }

        setSelectedStudent(student);
        setExistingRequest(prior || null);
        setSelectedResult(prior?.result ? String(prior.result) : "");
        setAgreed(Boolean(prior?.declaration_accepted));
        setSubjectsLoading(true);
        setSubjectsError("");
        setCourseSubjects([]);
        api.get(`/courses/${student.course}/subjects/`).then((response) => {
            const configured = Array.isArray(response.data) ? response.data : (response.data?.results || []);
            setCourseSubjects(configured.filter((item) => item.is_active));
            const saved = {};
            (prior?.subject_marks_details || []).forEach((row) => { if (row.course_subject) saved[row.course_subject] = row.obtained_marks; });
            setObtainedMarks(saved);
        }).catch((err) => {
            setCourseSubjects([]);
            setObtainedMarks({});
            setSubjectsError(errorMessage(err));
        }).finally(() => setSubjectsLoading(false));
        setError("");

    }, [requestedStudentId, loading, students, certificates]);

    const selectedStudentResults = selectedStudent
        ? centerResults.filter((result) =>
            String(result.student) === String(selectedStudent.id) &&
            (!selectedStudent.course_name || result.course_name === selectedStudent.course_name)
        )
        : [];

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();

        return certificates.filter((item) =>
            [
                item.student_name,
                item.student_registration_number,
                item.course_name,
                item.status,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(q)
        );
    }, [certificates, search]);

    async function submitRequest(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!selectedStudent) {
            setError("Please select a valid student.");
            return;
        }

        if (!agreed) {
            setError("Please tick I agree before submitting the request.");
            return;
        }

        if (!courseSubjects.length) {
            setError("This course has no configured subjects. Please contact Super Admin to configure its modules and marks.");
            return;
        }
        const subjectMarks = courseSubjects.map((subject) => ({
            course_subject: subject.id,
            obtained_marks: obtainedMarks[subject.id] ?? "",
        }));
        for (const row of subjectMarks) {
            const subject = courseSubjects.find((item) => item.id === row.course_subject);
            const value = Number(row.obtained_marks);
            if (row.obtained_marks === "" || !Number.isFinite(value) || value < 0 || value > Number(subject.maximum_marks)) {
                setError(`Enter valid obtained marks for ${subject.name} (0 to ${subject.maximum_marks}).`);
                return;
            }
        }
        const totalMaximum = courseSubjects.reduce((sum, item) => sum + Number(item.maximum_marks), 0);
        const totalObtained = subjectMarks.reduce((sum, item) => sum + Number(item.obtained_marks), 0);
        const value = totalMaximum ? (totalObtained / totalMaximum) * 100 : 0;
        const payload = {
            student: selectedStudent.id,
            course: selectedStudent.course,
            result: selectedResult || null,
            submitted_percentage: value.toFixed(2),
            subject_marks: subjectMarks,
            declaration_accepted: true,
        };

        setSaving(true);

        try {
            if (existingRequest) {
                await api.patch(
                    `/certificates/center/${existingRequest.id}/`,
                    payload
                );
            } else {
                await api.post("/certificates/center/", payload);
            }

            setSuccess(
                "Certificate request submitted successfully. It is now available in Certificate Requests for tracking."
            );

            await loadData();

            window.setTimeout(() => {
                navigate("/center-certificates", { replace: true });
            }, 900);

        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function downloadExcel() {
        setExporting(true);
        setError("");

        try {
            const response = await api.get(
                "/certificates/center/export/",
                { responseType: "blob" }
            );

            const url = URL.createObjectURL(
                new Blob([response.data], {
                    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                })
            );

            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "ASM-Certificate-Requests.xlsx";
            anchor.click();

            URL.revokeObjectURL(url);

        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setExporting(false);
        }
    }

    if (requestedStudentId) {
        return (
            <main className="min-vh-100 py-4" style={{ background: "#F4F7FB" }}>
                <div className="container" style={{ maxWidth: 900 }}>

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                        <div>
                            <h1 className="h3 fw-bold mb-1">
                                Certificate &amp; Subject-wise Marks Request
                            </h1>
                            <p className="text-secondary mb-0">
                                Submit the student's course completion and percentage details.
                            </p>
                        </div>

                        <Link to="/center-certificates" className="btn btn-outline-secondary">
                            Back to Requests
                        </Link>
                    </div>

                    {loading && <div className="alert alert-info">Loading student details…</div>}
                    {error && <div className="alert alert-danger">{error}</div>}
                    {success && <div className="alert alert-success">{success}</div>}

                    {selectedStudent &&
                        (!existingRequest || ["REJECTED", "DRAFT"].includes(existingRequest.status)) && (
                            <form
                                onSubmit={submitRequest}
                                className="card border-0 shadow-sm rounded-4 overflow-hidden"
                            >
                                <div className="px-4 py-3 text-white" style={{ background: "#12652C" }}>
                                    <h2 className="h5 fw-bold mb-0 text-center">
                                        Certificate &amp; Subject-wise Marks Request
                                    </h2>
                                </div>

                                <div className="card-body p-4">
                                    <h2 className="h5 fw-bold mb-3">Student Details</h2>

                                    <div className="row g-3 mb-4">
                                        {[
                                            ["Student Name", fullName(selectedStudent)],
                                            ["Father's Name", selectedStudent.father_name || "—"],
                                            ["Registration Number", selectedStudent.registration_number],
                                            ["Course Name", selectedStudent.course_name],
                                            ["Admission Date", dateLabel(selectedStudent.admission_date)],
                                            ["Course Completion Date", dateLabel(selectedStudent.duration_completion_date)],
                                        ].map(([label, value]) => (
                                            <div className="col-md-6" key={label}>
                                                <div className="small text-secondary">{label}</div>
                                                <div className="fw-semibold">{value || "—"}</div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="border-top pt-4">
                                        <h3 className="h5 fw-bold mb-3">Subject-wise Marks Entry</h3>
                                        <p className="small text-secondary">Maximum and minimum marks are configured by ASM Super Admin. Enter only the student's obtained marks.</p>
                                        {subjectsLoading && <div className="alert alert-info">Loading configured course subjects…</div>}
                                        {subjectsError && <div className="alert alert-danger">Unable to load course subjects: {subjectsError}</div>}
                                        {!subjectsLoading && !subjectsError && courseSubjects.length === 0 && <div className="alert alert-warning">No subject modules have been configured for this course yet. Please contact Super Admin.</div>}
                                        {courseSubjects.length ? <div className="table-responsive"><table className="table table-bordered align-middle"><thead className="table-light"><tr><th>Subject / Module</th><th>Maximum Marks</th><th>Minimum Marks</th><th style={{minWidth:150}}>Obtained Marks</th></tr></thead><tbody>{courseSubjects.map(subject => <tr key={subject.id}><td className="fw-semibold">{subject.name}</td><td>{subject.maximum_marks}</td><td>{subject.minimum_marks}</td><td><input className="form-control" type="number" min="0" max={subject.maximum_marks} step="0.01" value={obtainedMarks[subject.id] ?? ""} onChange={e=>setObtainedMarks(prev=>({...prev,[subject.id]:e.target.value}))} required /></td></tr>)}</tbody></table></div> : null}
                                        {selectedStudentResults.length > 0 && <div className="mt-3"><label className="form-label fw-semibold">Official Exam Result (Optional)</label><select className="form-select" value={selectedResult} onChange={event => setSelectedResult(event.target.value)}><option value="">No official exam result linked — verify submitted subject marks</option>{selectedStudentResults.map(result => <option key={result.id} value={result.id}>{result.exam_title} · {result.exam_date} · {result.result_status} · {result.percentage}%</option>)}</select><div className="form-text">If selected, Super Admin will also check that the official exam result is PASS.</div></div>}
                                        {courseSubjects.length > 0 && <div className="row g-3 mt-2"><div className="col-md-4"><div className="small text-secondary">Total Maximum Marks</div><div className="fw-bold">{courseSubjects.reduce((sum,item)=>sum+Number(item.maximum_marks),0)}</div></div><div className="col-md-4"><div className="small text-secondary">Total Obtained Marks</div><div className="fw-bold">{courseSubjects.reduce((sum,item)=>sum+Number(obtainedMarks[item.id]||0),0)}</div></div><div className="col-md-4"><div className="small text-secondary">Calculated Percentage</div><div className="fw-bold">{(courseSubjects.reduce((sum,item)=>sum+Number(item.maximum_marks),0) ? (courseSubjects.reduce((sum,item)=>sum+Number(obtainedMarks[item.id]||0),0)/courseSubjects.reduce((sum,item)=>sum+Number(item.maximum_marks),0))*100 : 0).toFixed(2)}%</div></div></div>}
                                    </div>

                                    <div className="mt-4">
                                        <p className="mb-2" style={{ lineHeight: 1.7 }}>
                                            <span className="text-danger fw-semibold">
                                                Centre Director Declaration :
                                            </span>{" "}
                                            <span className="text-secondary fst-italic">
                                                I have read and understood all the conditions and instructions regarding
                                                the examination in ASM. I also understand that it is my responsibility
                                                to make the examination criteria and other conditions of ASM clear to
                                                the student before submitting the online Certificate Request. I am also
                                                aware that ASM does not verify the marksheet percentage at the time of
                                                submission of the Certificate Request.
                                            </span>
                                        </p>
                                    </div>

                                    <div className="mt-4">
                                        <div className="fw-semibold mb-2">
                                            Please Keep These Documents Safe for Future Use &amp; Student Verification Purpose.
                                        </div>
                                        <ol className="ps-4 mb-0">
                                            <li>Admission Form.</li>
                                            <li>Stamp Size Photo.</li>
                                            <li>Student's Aadhaar Card.</li>
                                            <li>Xerox Copy of Last Qualification.</li>
                                            <li>Final Examination Copy.</li>
                                        </ol>
                                    </div>

                                    <div className="row align-items-center g-3 mt-3">
                                        <div className="col-md-7">
                                            <div className="form-check">
                                                <input
                                                    id="request-agree"
                                                    className="form-check-input"
                                                    type="checkbox"
                                                    checked={agreed}
                                                    onChange={(e) => setAgreed(e.target.checked)}
                                                />
                                                <label className="form-check-label fw-semibold" htmlFor="request-agree">
                                                    I agree with above statement.
                                                </label>
                                            </div>
                                        </div>

                                        <div className="col-md-5 text-md-end">
                                            {centerProfile?.director_signature ? (
                                                <img
                                                    src={centerProfile.director_signature}
                                                    alt="Centre Director Signature"
                                                    style={{
                                                        maxWidth: 220,
                                                        maxHeight: 90,
                                                        objectFit: "contain",
                                                        border: "1px solid #dee2e6",
                                                        padding: 8,
                                                        background: "white",
                                                    }}
                                                />
                                            ) : (
                                                <span className="small text-secondary">
                                                    Centre Director Signature
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="d-flex justify-content-center mt-4">
                                        <button
                                            className="btn btn-success px-5 py-2 fw-semibold"
                                            type="submit"
                                            disabled={saving || !agreed || subjectsLoading || Boolean(subjectsError) || !courseSubjects.length}
                                        >
                                            {saving ? "Submitting…" : "Request Submit"}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        )}

                    {selectedStudent &&
                        existingRequest &&
                        !["REJECTED", "DRAFT"].includes(existingRequest.status) && (
                            <div className="alert alert-info">
                                A certificate request for this student already exists.
                                Current status: <strong>{existingRequest.status}</strong>.
                                You can track it in Certificate Requests.
                            </div>
                        )}
                </div>
            </main>
        );
    }

    return (
        <main className="min-vh-100 py-4" style={{ background: "#F4F7FB" }}>
            <div className="container-fluid px-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                    <div>
                        <h1 className="h3 fw-bold mb-1">Certificate Requests</h1>
                        <p className="text-secondary mb-0">
                            Track requests submitted by your center and their Super Admin approval status.
                        </p>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                        <button
                            className="btn btn-outline-success"
                            onClick={downloadExcel}
                            disabled={exporting || !filtered.length}
                        >
                            {exporting ? "Preparing…" : "Download Excel"}
                        </button>

                        <button className="btn btn-outline-secondary" onClick={loadData}>
                            Refresh
                        </button>

                        <Link to="/center-dashboard" className="btn btn-outline-secondary">
                            Back to Dashboard
                        </Link>
                    </div>
                </div>

                {error && <div className="alert alert-danger">{error}</div>}
                {success && <div className="alert alert-success">{success}</div>}

                <div className="card border-0 shadow-sm rounded-4">
                    <div className="card-body border-bottom">
                        <input
                            className="form-control"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search student, registration number, course or status"
                        />
                    </div>

                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>Student</th>
                                    <th>Registration Number</th>
                                    <th>Father's Name</th>
                                    <th>Course</th>
                                    <th>Percentage</th>
                                    <th>Request Date</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-5">Loading requests…</td>
                                    </tr>
                                ) : filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-5 text-secondary">
                                            No certificate requests submitted yet.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((item) => (
                                        <tr key={item.id}>
                                            <td className="fw-semibold">{item.student_name}</td>
                                            <td>{item.student_registration_number}</td>
                                            <td>{item.father_name || "—"}</td>
                                            <td>{item.course_name}</td>
                                            <td>{item.submitted_percentage ?? "—"}%</td>
                                            <td>{dateLabel(item.created_at?.slice(0, 10))}</td>
                                            <td>
                                                <span className={`badge ${statusBadge(item.status)}`}>
                                                    {item.status}
                                                </span>
                                                {item.rejection_reason && (
                                                    <div className="small text-danger mt-1">{item.rejection_reason}</div>
                                                )}
                                            </td>
                                            <td>
                                                <button
                                                    className="btn btn-sm btn-outline-primary"
                                                    onClick={() => setViewItem(item)}
                                                >
                                                    View
                                                </button>

                                                {item.status === "REJECTED" && (
                                                    <button
                                                        className="btn btn-sm btn-outline-warning ms-2"
                                                        onClick={() => navigate(`/center-certificates?studentId=${item.student}`)}
                                                    >
                                                        Resubmit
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

                {viewItem && (
                    <div
                        className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
                        style={{ background: "#0008", zIndex: 1100 }}
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setViewItem(null);
                        }}
                    >
                        <div
                            className="bg-white rounded-4 shadow-lg w-100 p-4"
                            style={{ maxWidth: 650, maxHeight: "90vh", overflowY: "auto" }}
                        >
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h2 className="h5 fw-bold mb-0">Certificate Request Details</h2>
                                <button className="btn-close" onClick={() => setViewItem(null)} />
                            </div>

                            <div className="row g-3">
                                {[
                                    ["Student", viewItem.student_name],
                                    ["Father's Name", viewItem.father_name || "—"],
                                    ["Registration Number", viewItem.student_registration_number],
                                    ["Course", viewItem.course_name],
                                    ["Submitted Percentage", `${viewItem.submitted_percentage ?? "—"}%`],
                                    ["Verified Percentage", `${viewItem.verified_percentage ?? "Pending"}%`],
                                    ["Completion Date", dateLabel(viewItem.completion_date)],
                                    ["Status", viewItem.status],
                                    ["Verification", viewItem.verification_status],
                                    ["Rejection Reason", viewItem.rejection_reason || "—"],
                                ].map(([label, value]) => (
                                    <div className="col-md-6" key={label}>
                                        <div className="small text-secondary">{label}</div>
                                        <div className="fw-semibold">{value}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="text-end mt-4">
                                <button className="btn btn-secondary" onClick={() => setViewItem(null)}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
