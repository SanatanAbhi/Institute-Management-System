import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

const blank = {
    name: "",
    maximum_marks: "100",
    minimum_marks: "30",
    display_order: "0",
    is_active: true,
};

function errorText(error) {
    const data = error?.response?.data;
    if (!data) return "Unable to connect to the server.";
    if (typeof data === "string") return data;
    if (data.detail) return data.detail;
    return Object.entries(data)
        .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : JSON.stringify(value)}`)
        .join(" | ");
}

export default function CourseSubjectsManager({ course, onClose }) {
    const [items, setItems] = useState([]);
    const [form, setForm] = useState({ ...blank });
    const [editing, setEditing] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const response = await api.get(`/courses/${course.id}/subjects/`);
            const data = response.data;
            setItems(Array.isArray(data) ? data : data?.results || []);
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, [course.id]);

    useEffect(() => { load(); }, [load]);

    function resetForm() {
        setForm({ ...blank });
        setEditing(null);
    }

    async function save(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            const payload = {
                ...form,
                maximum_marks: Number(form.maximum_marks),
                minimum_marks: Number(form.minimum_marks),
                display_order: Number(form.display_order),
            };
            if (editing) {
                await api.patch(`/courses/${course.id}/subjects/${editing.id}/`, payload);
            } else {
                await api.post(`/courses/${course.id}/subjects/`, payload);
            }
            resetForm();
            await load();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    async function remove(item) {
        if (!window.confirm(`Remove ${item.name} from future certificate requests? Previously submitted marks remain saved.`)) return;
        setBusy(true);
        setError("");
        try {
            await api.delete(`/courses/${course.id}/subjects/${item.id}/`);
            if (editing?.id === item.id) resetForm();
            await load();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="card border-primary shadow-sm my-3" id="course-subject-manager">
            <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div>
                        <h5 className="mb-1">Subjects &amp; Marks — {course.course_name}</h5>
                        <div className="small text-secondary">Course code: {course.course_code} · Configure the marks structure used by Center Directors.</div>
                    </div>
                    <button type="button" className="btn-close" aria-label="Close subject manager" onClick={onClose} />
                </div>
                {error && <div className="alert alert-danger mt-3 mb-2">{error}</div>}
                <form className="row g-2 my-3" onSubmit={save}>
                    <div className="col-lg-4">
                        <label className="form-label">Subject / Module Name</label>
                        <input className="form-control" placeholder="e.g. Practical Training" required maxLength={150} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="col-6 col-lg-2">
                        <label className="form-label">Maximum Marks</label>
                        <input className="form-control" type="number" min="0.01" step="0.01" required value={form.maximum_marks} onChange={e => setForm({ ...form, maximum_marks: e.target.value })} />
                    </div>
                    <div className="col-6 col-lg-2">
                        <label className="form-label">Minimum Marks</label>
                        <input className="form-control" type="number" min="0" step="0.01" required value={form.minimum_marks} onChange={e => setForm({ ...form, minimum_marks: e.target.value })} />
                    </div>
                    <div className="col-6 col-lg-1">
                        <label className="form-label">Order</label>
                        <input className="form-control" type="number" min="0" value={form.display_order} onChange={e => setForm({ ...form, display_order: e.target.value })} />
                    </div>
                    <div className="col-6 col-lg-1 d-flex align-items-end">
                        <div className="form-check mb-2">
                            <input id="subject-active" className="form-check-input" type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} />
                            <label className="form-check-label" htmlFor="subject-active">Active</label>
                        </div>
                    </div>
                    <div className="col-lg-2 d-flex align-items-end gap-2">
                        <button className="btn btn-primary flex-grow-1" disabled={busy}>{busy ? "Saving…" : editing ? "Update" : "Add Subject"}</button>
                        {editing && <button type="button" className="btn btn-outline-secondary" onClick={resetForm} disabled={busy}>Cancel</button>}
                    </div>
                </form>
                <div className="table-responsive">
                    <table className="table table-sm table-hover align-middle mb-0">
                        <thead><tr><th>Subject / Module</th><th>Maximum</th><th>Minimum</th><th>Order</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
                        <tbody>
                            {loading ? <tr><td colSpan="6" className="text-center py-4">Loading subjects…</td></tr> : items.map(item => (
                                <tr key={item.id}>
                                    <td className="fw-semibold">{item.name}</td><td>{item.maximum_marks}</td><td>{item.minimum_marks}</td><td>{item.display_order}</td>
                                    <td><span className={`badge ${item.is_active ? "text-bg-success" : "text-bg-secondary"}`}>{item.is_active ? "Active" : "Inactive"}</span></td>
                                    <td className="text-end text-nowrap">
                                        <button type="button" className="btn btn-sm btn-outline-primary me-2" disabled={busy} onClick={() => { setEditing(item); setForm({ name: item.name, maximum_marks: item.maximum_marks, minimum_marks: item.minimum_marks, display_order: item.display_order, is_active: item.is_active }); }}>Edit</button>
                                        <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => remove(item)}>Delete</button>
                                    </td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && <tr><td colSpan="6" className="text-center text-secondary py-4">No subjects configured yet. Add the first subject above.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
