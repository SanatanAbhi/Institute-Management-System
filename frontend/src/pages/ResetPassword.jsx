import PasswordInput from "../components/PasswordInput";
import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import Header from "../components/layout/Header";
import NavbarMenu from "../components/layout/NavbarMenu";
import api from "../services/api";

export default function ResetPassword() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const uid = params.get("uid");
    const token = params.get("token");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function requestReset(event) {
        event.preventDefault(); setError(""); setMessage(""); setLoading(true);
        try {
            const response = await api.post("/accounts/password-reset/", { email });
            setMessage(response.data.detail);
        } catch (err) {
            setError(err.response?.data?.detail || "Unable to send reset email. Please try again.");
        } finally { setLoading(false); }
    }

    async function confirmReset(event) {
        event.preventDefault(); setError(""); setMessage("");
        if (password !== confirmPassword) { setError("Passwords do not match."); return; }
        setLoading(true);
        try {
            const response = await api.post("/accounts/password-reset/confirm/", { uid, token, password });
            setMessage(response.data.detail);
            setTimeout(() => navigate("/student-login"), 1800);
        } catch (err) {
            const data = err.response?.data;
            setError(data?.password?.join(" ") || data?.detail || "Unable to reset password.");
        } finally { setLoading(false); }
    }

    return (
        <>
            <Header /><NavbarMenu />
            <section className="py-5" style={{ background: "#F8FAFC", minHeight: "65vh" }}>
                <div className="container" style={{ maxWidth: 560 }}>
                    <div className="card border-0 shadow-sm rounded-4">
                        <div className="card-body p-4 p-md-5">
                            <h2 className="fw-bold mb-2">{uid && token ? "Create New Password" : "Reset Password"}</h2>
                            <p className="text-muted mb-4">{uid && token ? "Choose a new password for your ASM account." : "Enter your registered email address. We will send you a secure password reset link."}</p>
                            {message && <div className="alert alert-success">{message}</div>}
                            {error && <div className="alert alert-danger">{error}</div>}
                            {uid && token ? (
                                <form onSubmit={confirmReset}>
                                    <label className="form-label fw-semibold">New Password</label>
                                    <PasswordInput className="form-control" wrapperClassName="input-group mb-3" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
                                    <label className="form-label fw-semibold">Confirm New Password</label>
                                    <PasswordInput className="form-control" wrapperClassName="input-group mb-4" minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
                                    <button className="btn btn-primary w-100" disabled={loading}>{loading ? "Updating..." : "Update Password"}</button>
                                </form>
                            ) : (
                                <form onSubmit={requestReset}>
                                    <label className="form-label fw-semibold">Registered Email Address</label>
                                    <input className="form-control mb-4" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
                                    <button className="btn btn-primary w-100" disabled={loading}>{loading ? "Sending..." : "Send Reset Link"}</button>
                                </form>
                            )}
                            <div className="text-center mt-4"><Link to="/student-login">Back to Login</Link></div>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}
