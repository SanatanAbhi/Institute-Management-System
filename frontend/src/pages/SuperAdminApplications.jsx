import PasswordInput from "../components/PasswordInput";
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";

function listData(data) { return Array.isArray(data) ? data : data?.results || []; }
function errorMessage(error) {
    const data = error.response?.data;
    if (!data) return error.message || "Something went wrong.";
    if (data.detail) return data.detail;
    return Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`).join(" | ");
}
function media(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    const origin = new URL(api.defaults.baseURL || window.location.origin).origin;
    return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function SuperAdminApplications() {
    const [applications, setApplications] = useState([]);
    const [filter, setFilter] = useState("PENDING");
    const [selected, setSelected] = useState(null);
    const [credentials, setCredentials] = useState({ username: "", password: "" });
    const [rejectReason, setRejectReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const load = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const response = await api.get("/applications/admin/center-joining/", { params: filter ? { status: filter } : {} });
            setApplications(listData(response.data));
        } catch (err) { setError(errorMessage(err)); }
        finally { setLoading(false); }
    }, [filter]);
    useEffect(() => { load(); }, [load]);

    const approve = async () => {
        if (!selected || !credentials.username.trim() || !credentials.password) return;
        setBusy(true); setError(""); setMessage("");
        try {
            const response = await api.post(`/applications/admin/center-joining/${selected.id}/approve/`, credentials);
            setMessage(`${response.data.detail} Center Code: ${response.data.center_code}. Director username: ${response.data.username}.`);
            setSelected(null); setCredentials({ username: "", password: "" }); await load();
        } catch (err) { setError(errorMessage(err)); }
        finally { setBusy(false); }
    };
    const reject = async () => {
        if (!selected || !rejectReason.trim()) return;
        setBusy(true); setError(""); setMessage("");
        try {
            await api.post(`/applications/admin/center-joining/${selected.id}/reject/`, { reason: rejectReason.trim() });
            setMessage("Center application rejected."); setSelected(null); setRejectReason(""); await load();
        } catch (err) { setError(errorMessage(err)); }
        finally { setBusy(false); }
    };

    return <SuperAdminLayout active="applications">
        <div className="container-fluid py-3">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div><h2 className="h3 fw-bold mb-1">Center Joining Applications</h2><p className="text-secondary mb-0">Review applications and provision Director login credentials after approval.</p></div>
                <div className="d-flex gap-2"><select className="form-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All applications</option></select><button className="btn btn-outline-primary" onClick={load}>Refresh</button></div>
            </div>
            {error && <div className="alert alert-danger">{error}</div>}{message && <div className="alert alert-success">{message}</div>}
            {loading ? <div className="text-center py-5">Loading applications…</div> : applications.length === 0 ? <div className="card border-0 shadow-sm"><div className="card-body text-center py-5 text-secondary">No applications found.</div></div> : <div className="row g-3">{applications.map((item) => <div className="col-12" key={item.id}><div className="card border-0 shadow-sm rounded-4"><div className="card-body p-4"><div className="d-flex flex-wrap justify-content-between gap-2"><div><h3 className="h5 fw-bold mb-1">{item.center_name}</h3><div className="text-secondary">Director: {item.director_name} · {item.phone} · {item.email}</div><div className="small text-secondary mt-1">{item.center_place}, {item.center_block}, {item.center_district} · Applied {new Date(item.created_at).toLocaleString("en-IN")}</div></div><span className={`badge align-self-start ${item.status === "PENDING" ? "text-bg-warning" : item.status === "APPROVED" ? "text-bg-success" : "text-bg-danger"}`}>{item.status}</span></div><div className="d-flex flex-wrap gap-2 mt-3"><button className="btn btn-primary" onClick={() => { setSelected(item); setCredentials({ username: `center_${String(item.id).padStart(4, "0")}`, password: "" }); setRejectReason(""); }}>Review details</button>{item.created_center_code && <span className="badge text-bg-light border text-dark align-self-center">Center Code: {item.created_center_code}</span>}</div></div></div></div>)}</div>}

            {selected && <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ background: "#0008", zIndex: 1080 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><div className="bg-white rounded-4 shadow-lg w-100" style={{ maxWidth: 900, maxHeight: "92vh", overflowY: "auto" }}><div className="p-4 border-bottom d-flex justify-content-between align-items-center"><div><h3 className="h5 fw-bold mb-0">{selected.center_name}</h3><small className="text-secondary">Application #{selected.id}</small></div><button className="btn-close" onClick={() => setSelected(null)} /></div><div className="p-4"><div className="row g-3 mb-4">{[["Director", selected.director_name],["Father's Name",selected.father_name],["Date of Birth",selected.date_of_birth],["Mobile",selected.phone],["Email",selected.email],["Center Address",`${selected.center_place}, ${selected.center_block}, ${selected.center_post_office}, ${selected.center_police_station}, ${selected.center_pincode}`],["Residential Address",`${selected.residential_village}, ${selected.residential_block}, ${selected.residential_post_office}, ${selected.residential_police_station}, ${selected.residential_pincode}`],["Facilities",`${selected.computer_count} computers · ${selected.classroom_count} classrooms · Internet: ${selected.internet_available ? "Yes" : "No"}`]].map(([label,value]) => <div className="col-md-6" key={label}><div className="small text-secondary">{label}</div><div className="fw-semibold">{value || "—"}</div></div>)}</div><h4 className="h6 fw-bold">Uploaded Documents</h4><div className="d-flex flex-wrap gap-2 mb-4">{[["Director Photo",selected.director_photo],["Director Signature",selected.director_signature],["Identity Proof",selected.identity_document],["Qualification",selected.qualification_document]].map(([label,path]) => <a key={label} className="btn btn-outline-secondary btn-sm" href={media(path)} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
                {selected.status === "PENDING" && <><div className="border-top pt-4"><h4 className="h6 fw-bold">Approve & Create Director Login</h4><p className="small text-secondary">Set the login credentials that will be given to the Director after approval.</p><div className="row g-3"><div className="col-md-6"><label className="form-label">Username</label><input className="form-control" value={credentials.username} onChange={(e) => setCredentials((v) => ({ ...v, username: e.target.value }))} /></div><div className="col-md-6"><label className="form-label">Temporary Password</label><PasswordInput className="form-control" value={credentials.password} onChange={(e) => setCredentials((v) => ({ ...v, password: e.target.value }))} /></div></div><button className="btn btn-success mt-3" onClick={approve} disabled={busy || !credentials.username.trim() || !credentials.password}>{busy ? "Processing…" : "Approve & Provision Credentials"}</button></div><div className="border-top mt-4 pt-4"><h4 className="h6 fw-bold text-danger">Reject Application</h4><textarea className="form-control" rows="2" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Enter reason for rejection" /><button className="btn btn-outline-danger mt-2" onClick={reject} disabled={busy || !rejectReason.trim()}>Reject Application</button></div></>}
                {selected.rejection_reason && <div className="alert alert-warning mt-3">Rejection reason: {selected.rejection_reason}</div>}
            </div></div></div>}
        </div>
    </SuperAdminLayout>;
}
