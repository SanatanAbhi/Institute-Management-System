
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";

const initialForm = {
    minimum_recharge_amount: "200.00",
    minimum_admission_balance: "500.00",
    certificate_fee_6_months: "200.00",
    certificate_fee_1_year: "300.00",
};

function errorText(error) {
    const data = error.response?.data;

    if (!data) {
        return "Unable to connect to the server.";
    }

    if (typeof data.detail === "string") {
        return data.detail;
    }

    if (typeof data === "string") {
        return data;
    }

    return Object.entries(data)
        .map(([key, value]) => {
            const message = Array.isArray(value)
                ? value.join(" ")
                : typeof value === "string"
                ? value
                : JSON.stringify(value);

            return `${key}: ${message}`;
        })
        .join(" | ");
}

export default function SuperAdminFinancialSettings() {
    const [form, setForm] = useState(initialForm);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadSettings = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get(
                "/centers/admin/financial-configuration/"
            );

            setForm({
                minimum_recharge_amount:
                    response.data.minimum_recharge_amount,

                minimum_admission_balance:
                    response.data.minimum_admission_balance,

                certificate_fee_6_months:
                    response.data.certificate_fee_6_months,

                certificate_fee_1_year:
                    response.data.certificate_fee_1_year,
            });
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadSettings();
    }, [loadSettings]);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    async function saveSettings(event) {
        event.preventDefault();

        setError("");
        setNotice("");

        const values = Object.entries(form);

        for (const [key, value] of values) {
            if (value === "" || !Number.isFinite(Number(value))) {
                setError(`Please enter a valid amount for ${key}.`);
                return;
            }

            if (Number(value) < 0) {
                setError("Amounts cannot be negative.");
                return;
            }
        }

        if (Number(form.minimum_recharge_amount) <= 0) {
            setError("Minimum wallet recharge must be greater than zero.");
            return;
        }

        setSaving(true);

        try {
            const payload = {
                minimum_recharge_amount:
                    Number(form.minimum_recharge_amount).toFixed(2),

                minimum_admission_balance:
                    Number(form.minimum_admission_balance).toFixed(2),

                certificate_fee_6_months:
                    Number(form.certificate_fee_6_months).toFixed(2),

                certificate_fee_1_year:
                    Number(form.certificate_fee_1_year).toFixed(2),
            };

            const response = await api.patch(
                "/centers/admin/financial-configuration/",
                payload
            );

            const updated = response.data.configuration;

            setForm({
                minimum_recharge_amount: updated.minimum_recharge_amount,
                minimum_admission_balance: updated.minimum_admission_balance,
                certificate_fee_6_months: updated.certificate_fee_6_months,
                certificate_fee_1_year: updated.certificate_fee_1_year,
            });

            setNotice(
                response.data.message ||
                "Financial settings updated successfully."
            );
        } catch (err) {
            setError(errorText(err));
        } finally {
            setSaving(false);
        }
    }

    function renderField(name, label, description) {
        return (
            <div className="col-md-6" key={name}>
                <label className="form-label fw-semibold">
                    {label}
                </label>

                <div className="input-group">
                    <span className="input-group-text">₹</span>

                    <input
                        type="number"
                        className="form-control"
                        name={name}
                        value={form[name]}
                        onChange={handleChange}
                        min="0"
                        step="0.01"
                        required
                    />
                </div>

                <small className="text-muted d-block mt-2">
                    {description}
                </small>
            </div>
        );
    }

    return (
        <SuperAdminLayout active="financial-settings">
            <div className="mb-4">
                <h3 className="fw-bold mb-1">
                    Financial Settings
                </h3>

                <p className="text-muted mb-0">
                    Manage ASM wallet recharge limits, admission
                    balance requirements and certificate fees.
                </p>
            </div>

            {notice && (
                <div className="alert alert-success" role="alert">
                    <i className="bi bi-check-circle me-2" />
                    {notice}
                </div>
            )}

            {error && (
                <div className="alert alert-danger" role="alert">
                    <i className="bi bi-exclamation-triangle me-2" />
                    {error}
                </div>
            )}

            {loading ? (
                <div className="card border-0 shadow-sm">
                    <div className="card-body text-center py-5">
                        <div
                            className="spinner-border text-success"
                            role="status"
                        />

                        <p className="text-muted mt-3 mb-0">
                            Loading financial settings...
                        </p>
                    </div>
                </div>
            ) : (
                <form onSubmit={saveSettings}>
                    <div className="card border-0 shadow-sm mb-4">
                        <div className="card-body p-4">
                            <div className="d-flex align-items-center gap-3 mb-4">
                                <div className="rounded-3 bg-success-subtle p-3">
                                    <i className="bi bi-wallet2 fs-4 text-success" />
                                </div>

                                <div>
                                    <h5 className="fw-bold mb-1">
                                        Wallet Configuration
                                    </h5>

                                    <p className="text-muted small mb-0">
                                        Configure wallet recharge and
                                        admission balance rules.
                                    </p>
                                </div>
                            </div>

                            <div className="row g-4">
                                {renderField(
                                    "minimum_recharge_amount",
                                    "Minimum Wallet Recharge",
                                    "Centers must recharge at least this amount."
                                )}

                                {renderField(
                                    "minimum_admission_balance",
                                    "Minimum Balance After Admission",
                                    "Wallet balance must remain at or above this amount after certificate fee deduction."
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="card border-0 shadow-sm mb-4">
                        <div className="card-body p-4">
                            <div className="d-flex align-items-center gap-3 mb-4">
                                <div className="rounded-3 bg-primary-subtle p-3">
                                    <i className="bi bi-award fs-4 text-primary" />
                                </div>

                                <div>
                                    <h5 className="fw-bold mb-1">
                                        Certificate Fee Configuration
                                    </h5>

                                    <p className="text-muted small mb-0">
                                        Set certificate charges according
                                        to course duration.
                                    </p>
                                </div>
                            </div>

                            <div className="row g-4">
                                {renderField(
                                    "certificate_fee_6_months",
                                    "6-Month Course Certificate Fee",
                                    "Certificate fee for students enrolled in six-month courses."
                                )}

                                {renderField(
                                    "certificate_fee_1_year",
                                    "1-Year Course Certificate Fee",
                                    "Certificate fee for students enrolled in one-year courses."
                                )}
                            </div>

                            <div className="alert alert-info small mt-4 mb-0">
                                <i className="bi bi-info-circle me-2" />
                                The Royalty Fee shown on the Admission Form is the certificate fee deducted during admission.
                            </div>
                        </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                        <button
                            type="submit"
                            className="btn btn-success px-4"
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-save me-2" />
                                    Save Financial Settings
                                </>
                            )}
                        </button>

                        <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => {
                                setNotice("");
                                loadSettings();
                            }}
                            disabled={saving || loading}
                        >
                            <i className="bi bi-arrow-clockwise me-2" />
                            Reload Settings
                        </button>
                    </div>
                </form>
            )}
        </SuperAdminLayout>
    );
}
