import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

const DISTRICTS = ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"];
const today = new Date().toLocaleDateString("en-CA");

const initialForm = () => ({
    admission_date: today,
    first_name: "",
    father_name: "",
    mother_name: "",
    date_of_birth: "",
    gender: "",
    qualification: "",
    nationality: "Indian",
    state: "Bihar",
    district: "Patna",
    address: "",
    pincode: "",
    phone: "",
    email: "",
    alternate_phone: ""
});

export default function CenterNewAdmission() {
    const navigate = useNavigate();
    const [courses, setCourses] = useState([]);
    const [profile, setProfile] = useState(null);
    const [courseId, setCourseId] = useState("");
    const [form, setForm] = useState(initialForm);
    const [photo, setPhoto] = useState(null);
    const [agreed, setAgreed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        Promise.all([api.get("/courses/"), api.get("/centers/wallet/")])
            .then(([courseResponse, walletResponse]) => {
                const list = Array.isArray(courseResponse.data) ? courseResponse.data : courseResponse.data?.results || [];
                setCourses(list.filter(course => course.status === "ACTIVE"));
                setProfile(walletResponse.data);
            })
            .catch(err => setError(err.response?.data?.detail || "Unable to load center and course details."))
            .finally(() => setLoading(false));
    }, []);

    const selectedCourse = useMemo(() => courses.find(course => String(course.id) === String(courseId)), [courses, courseId]);
    const durationMonths = useMemo(() => {
        const match = String(selectedCourse?.duration || "").toLowerCase().match(/(\d+)\s*(months?|years?|yrs?)\b/);
        if (!match) return 0;
        const count = Number(match[1]);
        return match[2].startsWith("year") || match[2].startsWith("yr") ? count * 12 : count;
    }, [selectedCourse]);
    const royaltyFee = durationMonths === 6
        ? Number(profile?.certificate_fee_6_months ?? 200)
        : durationMonths === 12
            ? Number(profile?.certificate_fee_1_year ?? 300)
            : null;

    const change = event => setForm(old => ({ ...old, [event.target.name]: event.target.value }));
    const field = (label, name, type = "text", required = true, props = {}) => (
        <div className="col-md-4" key={name}>
            <label className="form-label fw-semibold" htmlFor={name}>{label}{required ? " *" : ""}</label>
            <input id={name} className="form-control" name={name} type={type} value={form[name] ?? ""} onChange={change} required={required} {...props} />
        </div>
    );
    const sectionTitle = (number, title, subtitle) => (
        <div className="d-flex align-items-center gap-3 mb-3 pb-2 border-bottom">
            <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white" style={{ width: 34, height: 34, minWidth: 34, background: "#173B67" }}>{number}</div>
            <div><h2 className="h6 fw-bold mb-0" style={{ color: "#173B67" }}>{title}</h2><small className="text-secondary">{subtitle}</small></div>
        </div>
    );
    const readOnlyField = (label, value) => (
        <div className="col-md-4" key={label}><label className="form-label fw-semibold">{label}</label><input className="form-control bg-light" readOnly value={value || "—"} /></div>
    );

    async function submit(event) {
        event.preventDefault(); setError(""); setSuccess("");
        if (!selectedCourse) { setError("Please select a course."); return; }
        if (royaltyFee === null) { setError("Only 6 Months and 1 Year course durations have configured Royalty Fee amounts."); return; }
        if (!photo) { setError("Please upload the student's JPG photograph."); return; }
        if (!/\.jpe?g$/i.test(photo.name) || photo.type !== "image/jpeg") { setError("Student photo must be JPG/JPEG format."); return; }
        if (photo.size > 250 * 1024) { setError("Student photo must not exceed 250 KB."); return; }
        if (!agreed) { setError("Please accept the declaration."); return; }

        const payload = new FormData();
        Object.entries(form).forEach(([key, value]) => payload.append(key, value));
        payload.append("course", courseId);
        payload.append("photo", photo);
        payload.append("student_declaration_accepted", "true");
        setSaving(true);
        try {
            const response = await api.post("/admissions/center/new/", payload, { headers: { "Content-Type": "multipart/form-data" } });
            setSuccess(`Admission completed successfully. Registration Number: ${response.data.student.registration_number}`);
            setCourseId(""); setForm(initialForm()); setPhoto(null); setAgreed(false); event.target.reset();
        } catch (err) {
            const data = err.response?.data;
            setError(data && typeof data === "object" ? Object.entries(data).map(([key, value]) => `${key.replaceAll("_", " ")}: ${Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : value}`).join(" | ") : "Unable to complete admission.");
        } finally { setSaving(false); }
    }

    return <main className="min-vh-100 py-4" style={{ background: "#F3F6FA" }}>
        <div className="container" style={{ maxWidth: 1180 }}>
            <div className="d-flex justify-content-end mb-3">
                <button type="button" className="btn btn-outline-secondary" onClick={() => navigate("/center-dashboard")}>Back to Dashboard</button>
            </div>
            {error && <div className="alert alert-danger">{error}</div>}
            {success && <div className="alert alert-success">{success} <button className="btn btn-sm btn-outline-success ms-2" onClick={() => navigate("/center-students?confirmed=true")}>View Confirmed Students</button></div>}
            {loading ? <div className="card border-0 shadow-sm p-5 text-center">Loading registration form…</div> : <form onSubmit={submit} className="bg-white border rounded-3 shadow-sm overflow-hidden">
                <div className="px-4 py-3 text-white" style={{ background: "#173B67" }}>
                    <h1 className="h4 fw-bold mb-1">Registration Form</h1>
                    <p className="mb-0 small" style={{ color: "#DCE8F5" }}>Student Admission Details</p>
                </div>
                <div className="p-3 p-lg-4">
                    <section className="mb-4">
                        {sectionTitle("01", "Center Information", "Center details are automatically filled from your login.")}
                        <div className="row g-3">
                            {readOnlyField("Center Code", profile?.center_code)}
                            {readOnlyField("Center Name", profile?.center_name)}
                            {readOnlyField("Center Place", profile?.center_place)}
                        </div>
                    </section>
                    <section className="mb-4">
                        {sectionTitle("02", "Course Information", "Select an active course added by Super Admin.")}
                        <div className="row g-3">
                            <div className="col-md-4"><label className="form-label fw-semibold">Course Name *</label><select className="form-select" value={courseId} onChange={e => setCourseId(e.target.value)} required><option value="">--Select Course--</option>{courses.map(course => <option key={course.id} value={course.id}>{course.course_name}</option>)}</select></div>
                            {readOnlyField("Course Code", selectedCourse?.course_code)}
                            {readOnlyField("Course Duration", selectedCourse?.duration)}
                            <div className="col-md-4"><label className="form-label fw-semibold">Royalty Fee</label><input className="form-control bg-light fw-semibold" readOnly value={royaltyFee === null ? (selectedCourse ? "Not configured for this duration" : "Select course first") : `₹${royaltyFee.toLocaleString("en-IN")}`} /></div>
                            <div className="col-12"><small className="text-secondary">Royalty Fee is the certificate fee and is deducted only once at admission. No course purchase fee is charged.</small></div>
                        </div>
                    </section>
                    <section className="mb-4">
                        {sectionTitle("03", "Student Information", "Enter the student's details as provided in the admission form.")}
                        <div className="row g-3">
                            {field("Admission Date", "admission_date", "date")}
                            {field("Student Name", "first_name")}
                            {field("Father's Name", "father_name")}
                            {field("Mother's Name", "mother_name", "text", false)}
                            {field("Mobile Number", "phone", "tel", true)}
                            {field("Email", "email", "email", false)}
                            {field("Alternate Phone Number", "alternate_phone", "tel", false, {
                                pattern: "[0-9]{10}",
                                maxLength: 10,
                                inputMode: "numeric"
                            })}
                            {field("Date of Birth", "date_of_birth", "date")}
                            <div className="col-md-4"><label className="form-label fw-semibold">Gender *</label><select className="form-select" name="gender" value={form.gender} onChange={change} required><option value="">--Select Gender--</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select></div>
                            {field("Qualification", "qualification")}
                            {field("Nationality", "nationality")}
                            <div className="col-md-4"><label className="form-label fw-semibold">State *</label><input className="form-control bg-light" value="Bihar" readOnly /></div>
                            <div className="col-md-4"><label className="form-label fw-semibold">District *</label><select className="form-select" name="district" value={form.district} onChange={change} required>{DISTRICTS.map(district => <option key={district}>{district}</option>)}</select></div>
                            {field("Address", "address")}
                            {field("PIN Code", "pincode", "text", true, { pattern: "[0-9]{6}", maxLength: 6, inputMode: "numeric" })}
                            {field("Mobile Number", "phone", "tel", true, { pattern: "[0-9]{10}", maxLength: 10, inputMode: "numeric" })}
                            <div className="col-md-4"><label className="form-label fw-semibold">Student Photo * <small className="text-secondary">(JPG/JPEG, maximum 250 KB)</small></label><input className="form-control" type="file" accept=".jpg,.jpeg,image/jpeg" onChange={e => setPhoto(e.target.files?.[0] || null)} required /></div>
                        </div>
                    </section>
                    <section className="mb-3">
                        {sectionTitle("04", "Centre Director Declaration", "Please read the declaration and keep the listed documents safe.")}
                        <p className="text-secondary mb-3">The Centre Director confirms that the student's eligibility and submitted details have been checked, and accepts responsibility for verifying the required eligibility conditions. The parent organization does not independently verify eligibility at the time of online submission.</p>
                        <h3 className="h6 fw-bold">Please keep these documents safe for student verification:</h3>
                        <ol className="text-secondary mb-3"><li>Admission Form</li><li>Stamp Size Photo</li><li>Student's Aadhaar Card</li><li>Xerox Copy of Last Qualification</li><li>Student's Attendance Register</li></ol>
                        {profile?.director_signature && <div className="mb-3"><label className="form-label fw-semibold d-block">Saved Centre Director Signature</label><img src={profile.director_signature} alt="Saved Centre Director signature" style={{ maxWidth: 220, maxHeight: 90, objectFit: "contain", border: "1px solid #dee2e6", padding: 8, background: "white" }} /></div>}
                        <div className="form-check mb-4"><input id="admission-agree" type="checkbox" className="form-check-input" checked={agreed} onChange={e => setAgreed(e.target.checked)} required /><label className="form-check-label" htmlFor="admission-agree">I agree with above statement.</label></div>
                    </section>
                    <div className="d-flex justify-content-center gap-3 border-top pt-4"><button type="submit" className="btn btn-success px-5" disabled={saving}>{saving ? "Submitting…" : "Submit"}</button><button type="reset" className="btn btn-outline-danger px-5" onClick={() => { setForm(initialForm()); setCourseId(""); setPhoto(null); setAgreed(false); setError(""); setSuccess(""); }}>Reset</button></div>
                </div>
            </form>}
        </div>
    </main>;
}
