import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const ACTIONS = [
    { key: "certificate", title: "Find Certificate", icon: "bi-award" },
    { key: "marksheet", title: "Find Marksheet", icon: "bi-file-earmark-text" },
    { key: "typing", title: "Find Typing Certificate", icon: "bi-keyboard" },
];

export default function DownloadCertificate() {
    const [registration, setRegistration] = useState("");
    const [busy, setBusy] = useState("");
    const [results, setResults] = useState({});
    const [error, setError] = useState("");

    async function find(document) {
        if (!registration.trim()) { setError("Enter the Registration Number first."); return; }
        setBusy(document); setError("");
        try {
            const response = await api.get("/certificates/public/download/", { params: { registration_number: registration.trim(), document } });
            setResults(old => ({ ...old, [document]: response.data }));
        } catch (err) {
            setResults(old => ({ ...old, [document]: err.response?.data || { available: false, message: "Unable to search right now." } }));
            setError(err.response?.data?.message || err.response?.data?.detail || "Unable to search right now.");
        } finally { setBusy(""); }
    }

    return <main className="min-vh-100 py-5" style={{ background: "#F4F7FB" }}><div className="container" style={{ maxWidth: 850 }}>
        <div className="text-center mb-4"><span className="badge rounded-pill px-3 py-2 mb-3" style={{ background: "#E8F0FF", color: "#2457A7" }}>ACHARYA SKILL MISSION</span><h1 className="display-6 fw-bold">Download Certificate</h1><p className="text-secondary">Search issued documents using the student's Registration Number.</p></div>
        <div className="card border-0 shadow-sm rounded-4 mb-4"><div className="card-body p-4"><label className="form-label fw-semibold" htmlFor="registration">Enter Registration Number</label><input id="registration" className="form-control form-control-lg" value={registration} onChange={e => { setRegistration(e.target.value); setResults({}); }} placeholder="e.g. PTN/PTN001/PY001/2026/0002"/><small className="text-secondary">Enter the complete Registration Number printed on the student's admission record.</small></div></div>
        {error && <div className="alert alert-danger">{error}</div>}
        <div className="row g-3">{ACTIONS.map(action => <div className="col-md-4" key={action.key}><div className="card border-0 shadow-sm rounded-4 h-100"><div className="card-body p-4 d-flex flex-column"><div className="rounded-3 d-flex align-items-center justify-content-center mb-3" style={{ width: 48, height: 48, background: "#E8F0FF", color: "#2457A7" }}><i className={`bi ${action.icon} fs-4`}/></div><h2 className="h6 fw-bold">{action.title}</h2><button className="btn btn-primary mt-auto" onClick={() => find(action.key)} disabled={Boolean(busy)}>{busy === action.key ? "Searching…" : action.title}</button>{results[action.key] && <div className={`small mt-3 ${results[action.key].available ? "text-success" : "text-secondary"}`}>{results[action.key].message}{results[action.key].available && <a className="d-block fw-semibold mt-2" href={results[action.key].url} target="_blank" rel="noreferrer">Open / Download PDF ↗</a>}</div>}</div></div></div>)}</div>
        <div className="text-center mt-4"><Link to="/" className="btn btn-outline-secondary">Back to Website</Link></div>
    </div></main>;
}
