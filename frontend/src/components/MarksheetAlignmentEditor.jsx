import { useEffect, useMemo, useState } from "react";
import api from "../services/api";

const FIELDS = [
  ["student_photo", "Student Photo", 86, 18, "photo"],
  ["registration_number", "Registration No.", 18, 19],
  ["student_name", "Student Name", 42, 23],
  ["father_name", "Father Name", 42, 27],
  ["course_name", "Course Name", 42, 31],
  ["course_duration", "Course Duration", 42, 35],
  ["center_name", "Authorized Centre", 42, 39],
  ...Array.from({ length: 8 }, (_, i) => [
    `subject_${i + 1}_name`, `Subject ${i + 1}`, 15, 51 + i * 3.5,
  ]),
  ...Array.from({ length: 8 }, (_, i) => [
    `subject_${i + 1}_maximum`, `Max ${i + 1}`, 62, 51 + i * 3.5,
  ]),
  ...Array.from({ length: 8 }, (_, i) => [
    `subject_${i + 1}_minimum`, `Min ${i + 1}`, 73, 51 + i * 3.5,
  ]),
  ...Array.from({ length: 8 }, (_, i) => [
    `subject_${i + 1}_obtained`, `Obtained ${i + 1}`, 84, 51 + i * 3.5,
  ]),
  ["total_obtained_marks", "Total Obtained", 72, 83],
  ["total_maximum_marks", "Total Maximum", 84, 83],
  ["percentage", "Percentage", 25, 89],
  ["grade", "Grade", 50, 89],
  ["result_status", "Grade Status", 75, 89],
  ["certificate_number", "Certificate / Sl. No.", 55, 4],
  ["completion_date", "Completion Date", 72, 94],
  ["issue_date", "Date of Issue", 17, 94],
];

const defaults = () => Object.fromEntries(FIELDS.map(([key, label, x, y, type]) => [key, {
  x_pct: x, y_pct: y, font_size: type === "photo" ? 1 : 10,
  width_pct: type === "photo" ? 11 : 22, height_pct: type === "photo" ? 13 : 3,
  align: "left", type: type || "text", label,
}]));

export default function MarksheetAlignmentEditor({ template, onClose, onSaved }) {
  const initial = useMemo(() => ({ ...defaults(), ...(template.layout_config || {}) }), [template]);
  const [layout, setLayout] = useState(initial);
  const [selected, setSelected] = useState(FIELDS[0][0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const background = template.background_file;
  const origin = new URL(api.defaults.baseURL || window.location.origin).origin;
  const backgroundUrl = !background
    ? ""
    : /^https?:\/\//i.test(background)
      ? background
      : background.startsWith("/")
        ? `${origin}${background}`
        : `${origin}/media/${background}`;
  const isPdfBackground = /\.pdf(?:$|[?#])/i.test(backgroundUrl);

  // Fetch the file through Axios so authenticated media URLs work. Rendering the
  // resulting blob URL also avoids Django's X-Frame-Options blocking a PDF iframe.
  useEffect(() => {
    if (!backgroundUrl) {
      setPreviewUrl("");
      setPreviewError("No background file is attached to this template.");
      return undefined;
    }

    let active = true;
    let objectUrl = "";
    setPreviewLoading(true);
    setPreviewError("");
    setPreviewUrl("");

    api.get(backgroundUrl, { responseType: "blob" })
      .then(response => {
        if (!active) return;
        const blob = new Blob([response.data], {
          type: isPdfBackground ? "application/pdf" : (response.data.type || "image/*"),
        });
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(error => {
        if (!active) return;
        const status = error.response?.status;
        setPreviewError(
          status === 404
            ? "Background file was not found on the server (404)."
            : status === 401 || status === 403
              ? "You are not authorized to load this background file. Please sign in again."
              : "Could not load the background file. Check that the backend server and media URL are accessible."
        );
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [backgroundUrl, isPdfBackground]);
  const config = layout[selected] || {};
  const pageWidth = Number(template.page_width) > 0 ? Number(template.page_width) : 595.32;
  const pageHeight = Number(template.page_height) > 0 ? Number(template.page_height) : 841.92;
  const pageRatio = `${pageWidth} / ${pageHeight}`;

  const move = (event) => {
    if (!drag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100 - drag.dx));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100 - drag.dy));
    setLayout(prev => ({ ...prev, [drag.key]: { ...prev[drag.key], x_pct: x, y_pct: y } }));
  };

  const save = async () => {
    setSaving(true); setError("");
    try {
      await api.patch(`/certificates/admin/templates/${template.id}/`, { layout_config: layout });
      onSaved?.(); onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save layout. Please try again.");
    } finally { setSaving(false); }
  };

  return <div className="modal d-block" tabIndex="-1" style={{ background: "#0009", zIndex: 1060 }}>
    <div className="modal-dialog modal-fullscreen"><div className="modal-content">
      <div className="modal-header"><div><h5 className="modal-title mb-0">Alignment Editor — {template.name}</h5><small className="text-muted">Drag fields over the background. Positions are saved as percentages. PDF size: {pageWidth.toFixed(1)} × {pageHeight.toFixed(1)} pt</small></div><button className="btn-close" onClick={onClose} /></div>
      <div className="modal-body"><div className="row g-3 h-100">
        <div className="col-lg-9"><div className="border rounded bg-light p-2" style={{ height: "100%", minHeight: 600, overflow: "auto" }}>
          <div onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} style={{ position: "relative", width: `min(100%, 760px)`, aspectRatio: pageRatio, margin: "auto", background: "white", boxShadow: "0 2px 12px #0003", touchAction: "none" }}>
            {previewUrl && (isPdfBackground
              ? <iframe title="Template background" src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=0`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, pointerEvents: "none", background: "#fff" }} />
              : <img src={previewUrl} alt="Template background" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill", pointerEvents: "none" }} />)}
            {previewLoading && <div className="position-absolute top-50 start-50 translate-middle badge text-bg-secondary" style={{ zIndex: 5 }}>Loading background…</div>}
            {previewError && <div className="position-absolute top-50 start-50 translate-middle alert alert-warning text-center m-2" style={{ zIndex: 5, maxWidth: "90%" }}>{previewError}</div>}
            {FIELDS.map(([key, label]) => { const item = layout[key] || {}; return <div key={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); const r=e.currentTarget.parentElement.getBoundingClientRect(); setSelected(key); setDrag({ key, dx: ((e.clientX-e.currentTarget.getBoundingClientRect().left)/r.width)*100, dy: ((e.clientY-e.currentTarget.getBoundingClientRect().top)/r.height)*100 }); }} style={{ position: "absolute", left: `${item.x_pct ?? 0}%`, top: `${item.y_pct ?? 0}%`, width: `${item.width_pct ?? 20}%`, minHeight: `${item.height_pct ?? 3}%`, border: selected === key ? "2px solid #2563eb" : "1px dashed #dc2626", background: "#fff9", color: "#111", fontSize: `${Math.max(7, Math.min(15, item.font_size || 10))}px`, padding: 2, cursor: "move", overflow: "hidden", userSelect: "none", zIndex: selected === key ? 3 : 2 }}>{item.type === "photo" ? "Student Photo" : label}</div>; })}
          </div><small className="text-muted d-block mt-2">Tip: drag a field to position it. The background preview is a guide; verify final output using a generated student PDF.</small>
        </div></div>
        <div className="col-lg-3"><div className="card"><div className="card-body"><label className="form-label">Select Field</label><select className="form-select mb-3" value={selected} onChange={e => setSelected(e.target.value)}>{FIELDS.map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select>
          <label className="form-label">X Position (%)</label><input type="number" min="0" max="100" className="form-control mb-2" value={Number(config.x_pct ?? 0).toFixed(1)} onChange={e => setLayout(p=>({...p,[selected]:{...p[selected],x_pct:Number(e.target.value)}}))}/>
          <label className="form-label">Y Position (%)</label><input type="number" min="0" max="100" className="form-control mb-2" value={Number(config.y_pct ?? 0).toFixed(1)} onChange={e => setLayout(p=>({...p,[selected]:{...p[selected],y_pct:Number(e.target.value)}}))}/>
          {config.type !== "photo" && <><label className="form-label">Font Size</label><input type="number" min="5" max="48" className="form-control mb-2" value={config.font_size ?? 10} onChange={e=>setLayout(p=>({...p,[selected]:{...p[selected],font_size:Number(e.target.value)}}))}/></>}
          <label className="form-label">Width (%)</label><input type="number" min="1" max="100" className="form-control mb-2" value={config.width_pct ?? 20} onChange={e=>setLayout(p=>({...p,[selected]:{...p[selected],width_pct:Number(e.target.value)}}))}/>
          <label className="form-label">Height (%)</label><input type="number" min="1" max="100" className="form-control mb-2" value={config.height_pct ?? 3} onChange={e=>setLayout(p=>({...p,[selected]:{...p[selected],height_pct:Number(e.target.value)}}))}/>
          {config.type !== "photo" && <><label className="form-label">Text Alignment</label><select className="form-select" value={config.align || "left"} onChange={e=>setLayout(p=>({...p,[selected]:{...p[selected],align:e.target.value}}))}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></>}
          {error && <div className="alert alert-danger mt-3">{error}</div>}
        </div></div></div>
      </div></div><div className="modal-footer"><button className="btn btn-outline-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save Layout"}</button></div>
    </div></div>
  </div>;
}
