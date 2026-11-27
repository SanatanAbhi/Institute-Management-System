import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

function media(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    const origin = new URL(api.defaults.baseURL || window.location.origin).origin;
    return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function CenterPassedStudents() {
    const [items, setItems] = useState([]);
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(null);
    useEffect(() => {
        Promise.all([api.get("/certificates/center/"), api.get("/students/center/")])
            .then(([certs, studentRes]) => {
                const list = Array.isArray(certs.data) ? certs.data : (certs.data?.results || []);
                setItems(list.filter((x) => x.status === "ISSUED"));
                setStudents(Array.isArray(studentRes.data) ? studentRes.data : (studentRes.data?.results || []));
            })
            .catch((e) => setError(e.response?.data?.detail || "Unable to load issued students."))
            .finally(() => setLoading(false));
    }, []);
    const student = selected ? students.find((s) => String(s.id) === String(selected.student)) : null;
    return <main className="min-vh-100 py-4" style={{ background: "#F4F7FB" }}><div className="container-fluid px-4">
        <div className="d-flex justify-content-between align-items-center mb-4"><div><h1 className="h3 fw-bold mb-1">Passed Students</h1><p className="text-secondary mb-0">Students whose Certificate and Marksheet have been approved and issued by Super Admin.</p></div><Link className="btn btn-outline-secondary" to="/center-dashboard">Back to Dashboard</Link></div>
        {error && <div className="alert alert-danger">{error}</div>}
        <div className="card border-0 shadow-sm rounded-4"><div className="table-responsive"><table className="table align-middle mb-0"><thead className="table-light"><tr><th>Student</th><th>Registration Number</th><th>Father's Name</th><th>Course</th><th>Certificate</th><th>Marksheet</th><th>Action</th></tr></thead><tbody>
            {loading ? <tr><td colSpan="7" className="text-center py-5">Loading…</td></tr> : items.length === 0 ? <tr><td colSpan="7" className="text-center py-5 text-secondary">No issued documents found.</td></tr> : items.map((x) => <tr key={x.id}><td className="fw-semibold">{x.student_name}</td><td>{x.student_registration_number}</td><td>{x.father_name || "—"}</td><td>{x.course_name}</td><td>{x.generated_file ? <a href={media(x.generated_file)} target="_blank" rel="noreferrer">View / Download</a> : "—"}</td><td>{x.generated_marksheet_file ? <a href={media(x.generated_marksheet_file)} target="_blank" rel="noreferrer">View / Download</a> : "—"}</td><td><button className="btn btn-sm btn-outline-primary" onClick={() => setSelected(x)}>View</button></td></tr>)}
        </tbody></table></div></div>
        {selected && <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ background: "#0008", zIndex: 1100 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><div className="bg-white rounded-4 shadow-lg w-100 p-4" style={{ maxWidth: 700, maxHeight: "90vh", overflowY: "auto" }}><div className="d-flex justify-content-between align-items-center mb-3"><h2 className="h5 fw-bold mb-0">Passed Student Details</h2><button className="btn-close" onClick={() => setSelected(null)} /></div><div className="row g-3">{[["Student Name", selected.student_name], ["Father's Name", selected.father_name || student?.father_name || "—"], ["Registration Number", selected.student_registration_number], ["Course", selected.course_name], ["Admission Date", student?.admission_date || "—"], ["Completion Date", selected.completion_date || "—"], ["Percentage", `${selected.verified_percentage ?? selected.percentage ?? "—"}%`], ["Certificate Number", selected.certificate_number], ["Issue Date", selected.issue_date || "—"], ["Status", selected.status]].map(([label, value]) => <div className="col-md-6" key={label}><div className="small text-secondary">{label}</div><div className="fw-semibold">{value}</div></div>)}</div><div className="d-flex gap-2 mt-4">{selected.generated_file && <a className="btn btn-success" href={media(selected.generated_file)} target="_blank" rel="noreferrer">Download Certificate</a>}{selected.generated_marksheet_file && <a className="btn btn-warning" href={media(selected.generated_marksheet_file)} target="_blank" rel="noreferrer">Download Marksheet</a>}<button className="btn btn-outline-secondary ms-auto" onClick={() => setSelected(null)}>Close</button></div></div></div>}
    </div></main>;
}
