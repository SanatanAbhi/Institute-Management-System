import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/layout/Header";
import NavbarMenu from "../components/layout/NavbarMenu";
import api from "../services/api";

const DISTRICTS = [
    ["PTN", "Patna"], ["GYA", "Gaya"], ["MUZ", "Muzaffarpur"], ["BGP", "Bhagalpur"],
    ["ARI", "Araria"], ["ARW", "Arwal"], ["AUR", "Aurangabad"], ["BAN", "Banka"],
    ["BEG", "Begusarai"], ["BHO", "Bhojpur"], ["BUX", "Buxar"], ["DAR", "Darbhanga"],
    ["ECH", "East Champaran"], ["GOP", "Gopalganj"], ["JAM", "Jamui"], ["JEH", "Jehanabad"],
    ["KAI", "Kaimur"], ["KAT", "Katihar"], ["KHG", "Khagaria"], ["KIS", "Kishanganj"],
    ["LAK", "Lakhisarai"], ["MAD", "Madhubani"], ["MDP", "Madhepura"], ["MUN", "Munger"],
    ["NAL", "Nalanda"], ["NAW", "Nawada"], ["PUR", "Purnia"], ["ROH", "Rohtas"],
    ["SAH", "Saharsa"], ["SAM", "Samastipur"], ["SAR", "Saran"], ["SHE", "Sheikhpura"],
    ["SHI", "Sheohar"], ["SIT", "Sitamarhi"], ["SIW", "Siwan"], ["SUP", "Supaul"],
    ["VAI", "Vaishali"], ["WCH", "West Champaran"],
];

const INITIAL = {
    center_name: "", director_name: "", father_name: "", date_of_birth: "", phone: "", email: "",
    center_state: "Bihar", center_district: "PTN", center_place: "", center_block: "", center_post_office: "", center_police_station: "", center_pincode: "", whatsapp: "",
    residential_state: "Bihar", residential_district: "PTN", residential_village: "", residential_block: "", residential_post_office: "", residential_police_station: "", residential_pincode: "", second_contact: "",
};

function Field({ label, name, value, onChange, type = "text", required = true, placeholder = "", ...props }) {
    return <div className="col-md-6">
        <label className="form-label fw-semibold" htmlFor={name}>{label}{required ? " *" : ""}</label>
        <input id={name} className="form-control form-control-lg" name={name} type={type} value={value ?? ""} onChange={onChange} placeholder={placeholder || `Enter ${label.toLowerCase()}`} required={required} {...props} />
    </div>;
}

function DistrictField({ name, value, onChange, label }) {
    return <div className="col-md-6">
        <label className="form-label fw-semibold" htmlFor={name}>{label} *</label>
        <select id={name} className="form-select form-select-lg" name={name} value={value} onChange={onChange} required>
            {DISTRICTS.map(([code, title]) => <option key={code} value={code}>{title}</option>)}
        </select>
    </div>;
}

function Section({ number, title, description, children }) {
    return <section className="card border-0 shadow-sm rounded-4 mb-4">
        <div className="card-body p-4 p-lg-5">
            <div className="d-flex align-items-start gap-3 mb-4">
                <span className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold" style={{ width: 42, height: 42, background: "#EAF2FF", color: "#2457A7", flexShrink: 0 }}>{number}</span>
                <div><h4 className="h5 fw-bold mb-1">{title}</h4><p className="text-secondary mb-0">{description}</p></div>
            </div>
            <div className="row g-3">{children}</div>
        </div>
    </section>;
}

export default function ApplyNow() {
    const [form, setForm] = useState(INITIAL);
    const [files, setFiles] = useState({ director_photo: null, director_signature: null, identity_document: null, qualification_document: null });
    const [sameAddress, setSameAddress] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const fileSummary = useMemo(() => Object.values(files).filter(Boolean).length, [files]);
    const change = (event) => {
        const { name, value, type, checked } = event.target;
        setForm((old) => ({ ...old, [name]: type === "checkbox" ? checked : value }));
    };
    const fileChange = (event) => setFiles((old) => ({ ...old, [event.target.name]: event.target.files?.[0] || null }));

    const copyCenterAddress = (checked) => {
        setSameAddress(checked);
        if (checked) setForm((old) => ({ ...old, residential_state: old.center_state, residential_district: old.center_district, residential_village: old.center_place, residential_block: old.center_block, residential_post_office: old.center_post_office, residential_police_station: old.center_police_station, residential_pincode: old.center_pincode }));
    };

    async function submit(event) {
        event.preventDefault();
        setBusy(true); setError(""); setMessage("");
        try {
            const data = new FormData();
            Object.entries(form).forEach(([key, value]) => data.append(key, typeof value === "boolean" ? String(value) : value));
            Object.entries(files).forEach(([key, value]) => { if (value) data.append(key, value); });
            const response = await api.post("/applications/center-joining/", data, { headers: { "Content-Type": "multipart/form-data" } });
            setMessage(`Your Center Joining Application has been submitted successfully. Application reference: ${response.data.id}. The Super Admin will review your application.`);
            setForm(INITIAL); setFiles({ director_photo: null, director_signature: null, identity_document: null, qualification_document: null }); setAgreed(false); setSameAddress(false);
            event.target.reset();
        } catch (err) {
            const data = err.response?.data;
            const details = data && typeof data === "object" ? Object.entries(data).map(([key, val]) => `${key.replaceAll("_", " ")}: ${Array.isArray(val) ? val.join(" ") : val}`).join(" | ") : "Unable to submit the application. Please try again.";
            setError(details || "Unable to submit the application. Please try again.");
        } finally { setBusy(false); }
    }

    return <>
        <Header /><NavbarMenu />
        <main style={{ background: "#F4F7FB", minHeight: "100vh" }} className="py-5">
            <div className="container" style={{ maxWidth: 1040 }}>
                <div className="text-center mb-5">
                    <span className="badge rounded-pill px-3 py-2 mb-3" style={{ background: "#E8F0FF", color: "#2457A7" }}>ACHARYA SKILL MISSION</span>
                    <h1 className="display-6 fw-bold mb-2">Center Joining Application</h1>
                    <p className="text-secondary mx-auto" style={{ maxWidth: 650 }}>Apply to become an ASM affiliated training center in Bihar. Complete the details and upload the required documents for Super Admin review.</p>
                </div>
                <div className="alert alert-success border-0 rounded-4 shadow-sm mb-4" role="note">
                    <strong>🎉 FREE Affiliation:</strong> केवल ₹1100 Wallet Recharge करें और ₹1100 का पूरा Balance Student Admission के लिए पाएं।
                </div>
                {message && <div className="alert alert-success rounded-3" role="status">{message}</div>}
                {error && <div className="alert alert-danger rounded-3" role="alert">{error}</div>}
                <form onSubmit={submit}>
                    <Section number="01" title="Personal & Director Information" description="Enter the Center Director's personal and contact details.">
                        <Field label="Center Name" name="center_name" value={form.center_name} onChange={change} />
                        <Field label="Center Director Name" name="director_name" value={form.director_name} onChange={change} />
                        <Field label="Father's Name" name="father_name" value={form.father_name} onChange={change} />
                        <Field label="Date of Birth" name="date_of_birth" type="date" value={form.date_of_birth} onChange={change} />
                        <Field label="Main Contact Number" name="phone" type="tel" value={form.phone} onChange={change} pattern="[0-9]{10}" maxLength={10} />
                        <Field label="Email Address" name="email" type="email" value={form.email} onChange={change} />
                    </Section>
                    <Section number="02" title="Center Address" description="Provide the complete location of the proposed training center.">
                        <Field label="State" name="center_state" value={form.center_state} onChange={change} readOnly />
                        <DistrictField label="District" name="center_district" value={form.center_district} onChange={change} />
                        <Field label="Center Place / Village" name="center_place" value={form.center_place} onChange={change} />
                        <Field label="Block" name="center_block" value={form.center_block} onChange={change} />
                        <Field label="Post Office" name="center_post_office" value={form.center_post_office} onChange={change} />
                        <Field label="Police Station" name="center_police_station" value={form.center_police_station} onChange={change} />
                        <Field label="PIN Code" name="center_pincode" value={form.center_pincode} onChange={change} pattern="[0-9]{6}" maxLength={6} />
                        <Field label="WhatsApp Number" name="whatsapp" value={form.whatsapp} onChange={change} required={false} pattern="[0-9]{10}" maxLength={10} />
                    </Section>
                    <Section number="03" title="Residential Address" description="Enter the Director's residential address.">
                        <div className="col-12"><div className="form-check"><input id="sameAddress" type="checkbox" className="form-check-input" checked={sameAddress} onChange={(e) => copyCenterAddress(e.target.checked)} /><label className="form-check-label" htmlFor="sameAddress">Residential address is same as center address</label></div></div>
                        <Field label="State" name="residential_state" value={form.residential_state} onChange={change} readOnly />
                        <DistrictField label="District" name="residential_district" value={form.residential_district} onChange={change} />
                        <Field label="Village" name="residential_village" value={form.residential_village} onChange={change} />
                        <Field label="Block" name="residential_block" value={form.residential_block} onChange={change} />
                        <Field label="Post Office" name="residential_post_office" value={form.residential_post_office} onChange={change} />
                        <Field label="Police Station" name="residential_police_station" value={form.residential_police_station} onChange={change} />
                        <Field label="PIN Code" name="residential_pincode" value={form.residential_pincode} onChange={change} pattern="[0-9]{6}" maxLength={6} />
                        <Field label="Second Contact Number" name="second_contact" value={form.second_contact} onChange={change} required={false} pattern="[0-9]{10}" maxLength={10} />
                    </Section>
                    <Section number="04" title="Required Documents" description="Upload clear and readable documents. Image files should be JPG, PNG or WebP; identity and qualification documents may also be PDF.">
                        {[ ["director_photo", "Director Photograph", "image/*"], ["director_signature", "Director Signature", "image/*"], ["identity_document", "Aadhaar Card / Voter ID", ".pdf,image/*"], ["qualification_document", "Last Qualification Certificate", ".pdf,image/*"] ].map(([name, label, accept]) => <div className="col-md-6" key={name}><label className="form-label fw-semibold" htmlFor={name}>{label} *</label><input id={name} name={name} type="file" className="form-control form-control-lg" accept={accept} onChange={fileChange} required /></div>)}
                        <div className="col-12"><small className="text-secondary">{fileSummary} of 4 required documents selected.</small></div>
                    </Section>
                    <div className="card border-0 shadow-sm rounded-4 mb-4"><div className="card-body p-4">
                        <div className="alert alert-info mb-3"><strong>Application process:</strong> After submission, the Super Admin will review your information and documents. Login credentials will be provided only after approval.</div>
                        <div className="form-check mb-3"><input id="agreement" className="form-check-input" type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required /><label className="form-check-label" htmlFor="agreement">I confirm that the information and documents provided are correct and agree to ASM verification.</label></div>
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3"><Link to="/" className="btn btn-outline-secondary">Back to Website</Link><button className="btn btn-primary btn-lg px-5" type="submit" disabled={busy || !agreed}>{busy ? "Submitting…" : "Submit Center Application"}</button></div>
                    </div></div>
                </form>
            </div>
        </main>
    </>;
}
