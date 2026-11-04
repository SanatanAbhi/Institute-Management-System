
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";

const emptyForm = {
    bank_name: "",
    account_holder_name: "",
    account_number: "",
    ifsc_code: "",
    branch_name: "",
    upi_id: "",
    qr_code: null,
};

function errorText(error) {
    const data = error.response?.data;

    if (!data) return "Unable to connect to the server.";
    if (typeof data.detail === "string") return data.detail;
    if (typeof data === "string") return data;

    return Object.entries(data)
        .map(([key, value]) =>
            `${key}: ${
                Array.isArray(value)
                    ? value.join(" ")
                    : typeof value === "string"
                    ? value
                    : JSON.stringify(value)
            }`
        )
        .join(" | ");
}

function listData(data) {
    return Array.isArray(data) ? data : data?.results || [];
}

export default function SuperAdminPaymentConfigurations() {
    const [configurations, setConfigurations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [activating, setActivating] = useState(null);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [search, setSearch] = useState("");

    const loadConfigurations = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get(
                "/centers/admin/payment-config/"
            );

            setConfigurations(listData(response.data));
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadConfigurations();
    }, [loadConfigurations]);

    function openCreate() {
        setEditing(null);
        setForm({ ...emptyForm });
        setError("");
        setNotice("");
        setFormOpen(true);
    }

    function openEdit(configuration) {
        setEditing(configuration);

        setForm({
            bank_name: configuration.bank_name || "",
            account_holder_name:
                configuration.account_holder_name || "",
            account_number: configuration.account_number || "",
            ifsc_code: configuration.ifsc_code || "",
            branch_name: configuration.branch_name || "",
            upi_id: configuration.upi_id || "",
            qr_code: null,
        });

        setError("");
        setNotice("");
        setFormOpen(true);
    }

    async function saveConfiguration(event) {
        event.preventDefault();

        setSaving(true);
        setError("");
        setNotice("");

        const hasBank = Boolean(
            form.bank_name.trim() &&
            form.account_holder_name.trim() &&
            form.account_number.trim() &&
            form.ifsc_code.trim()
        );

        const hasUPI = Boolean(form.upi_id.trim());

        if (!hasBank && !hasUPI) {
            setError(
                "Enter complete bank details or provide a UPI ID."
            );
            setSaving(false);
            return;
        }

        const payload = new FormData();

        payload.append("bank_name", form.bank_name.trim());
        payload.append(
            "account_holder_name",
            form.account_holder_name.trim()
        );
        payload.append(
            "account_number",
            form.account_number.trim()
        );
        payload.append("ifsc_code", form.ifsc_code.trim());
        payload.append("branch_name", form.branch_name.trim());
        payload.append("upi_id", form.upi_id.trim());

        if (form.qr_code) {
            payload.append("qr_code", form.qr_code);
        }

        try {
            if (editing) {
                await api.patch(
                    `/centers/admin/payment-config/${editing.id}/`,
                    payload
                );

                setNotice(
                    "Payment configuration updated successfully."
                );
            } else {
                await api.post(
                    "/centers/admin/payment-config/",
                    payload
                );

                setNotice(
                    "Payment configuration created successfully."
                );
            }

            setFormOpen(false);
            setEditing(null);
            setForm({ ...emptyForm });

            await loadConfigurations();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setSaving(false);
        }
    }

    async function activateConfiguration(configuration) {
        if (configuration.is_active) return;

        const confirmed = window.confirm(
            `Activate payment configuration #${configuration.id}? Centers will see this configuration for future payments.`
        );

        if (!confirmed) return;

        setActivating(configuration.id);
        setError("");
        setNotice("");

        try {
            const response = await api.post(
                `/centers/admin/payment-config/${configuration.id}/activate/`
            );

            setNotice(
                response.data?.message ||
                "Payment configuration activated successfully."
            );

            await loadConfigurations();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setActivating(null);
        }
    }

    const visibleConfigurations = configurations.filter((item) =>
        [
            item.bank_name,
            item.account_holder_name,
            item.account_number,
            item.ifsc_code,
            item.upi_id,
        ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    const activeCount = configurations.filter(
        (item) => item.is_active
    ).length;

    return (
        <SuperAdminLayout active="wallet">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                    <h3 className="fw-bold mb-1">
                        Payment Configuration Management
                    </h3>
                    <p className="text-muted mb-0">
                        Manage ASM receiving bank accounts, UPI IDs and
                        payment QR codes.
                    </p>
                </div>

                <button
                    className="btn btn-success"
                    onClick={openCreate}
                >
                    <i className="bi bi-plus-lg me-2" />
                    Add Configuration
                </button>
            </div>

            {notice && (
                <div className="alert alert-success" role="alert">
                    {notice}
                </div>
            )}

            {error && (
                <div className="alert alert-danger" role="alert">
                    {error}
                </div>
            )}

            <div className="row g-3 mb-4">
                <div className="col-md-6">
                    <div className="card border-0 shadow-sm">
                        <div className="card-body p-4">
                            <div className="text-muted small">
                                Total Configurations
                            </div>
                            <h3 className="fw-bold mb-0">
                                {configurations.length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="col-md-6">
                    <div className="card border-0 shadow-sm">
                        <div className="card-body p-4">
                            <div className="text-muted small">
                                Active Configurations
                            </div>
                            <h3 className="fw-bold text-success mb-0">
                                {activeCount}
                            </h3>
                        </div>
                    </div>
                </div>
            </div>

            {formOpen && (
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-body p-4">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h5 className="fw-bold mb-0">
                                {editing
                                    ? "Edit Payment Configuration"
                                    : "Add Payment Configuration"}
                            </h5>

                            <button
                                className="btn-close"
                                type="button"
                                aria-label="Close"
                                onClick={() => setFormOpen(false)}
                            />
                        </div>

                        <div className="alert alert-info small">
                            New configurations are saved as inactive.
                            Activate the configuration separately when
                            it is ready for use.
                        </div>

                        <form
                            className="row g-3"
                            onSubmit={saveConfiguration}
                        >
                            <div className="col-md-6">
                                <label className="form-label">
                                    Bank Name
                                </label>
                                <input
                                    className="form-control"
                                    maxLength={100}
                                    value={form.bank_name}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            bank_name: e.target.value,
                                        })
                                    }
                                    placeholder="Enter bank name"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">
                                    Account Holder Name
                                </label>
                                <input
                                    className="form-control"
                                    maxLength={150}
                                    value={form.account_holder_name}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            account_holder_name:
                                                e.target.value,
                                        })
                                    }
                                    placeholder="Enter account holder"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">
                                    Account Number
                                </label>
                                <input
                                    className="form-control"
                                    maxLength={30}
                                    value={form.account_number}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            account_number:
                                                e.target.value,
                                        })
                                    }
                                    placeholder="Enter account number"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">
                                    IFSC Code
                                </label>
                                <input
                                    className="form-control text-uppercase"
                                    maxLength={11}
                                    value={form.ifsc_code}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            ifsc_code:
                                                e.target.value.toUpperCase(),
                                        })
                                    }
                                    placeholder="Enter IFSC code"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">
                                    Branch Name
                                </label>
                                <input
                                    className="form-control"
                                    maxLength={150}
                                    value={form.branch_name}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            branch_name: e.target.value,
                                        })
                                    }
                                    placeholder="Enter branch name"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">
                                    UPI ID
                                </label>
                                <input
                                    className="form-control"
                                    maxLength={100}
                                    value={form.upi_id}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            upi_id: e.target.value,
                                        })
                                    }
                                    placeholder="example@bank"
                                />
                            </div>

                            <div className="col-12">
                                <label className="form-label">
                                    Payment QR Code
                                </label>
                                <input
                                    type="file"
                                    className="form-control"
                                    accept="image/*"
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            qr_code:
                                                e.target.files?.[0] || null,
                                        })
                                    }
                                />

                                {editing?.qr_code && !form.qr_code && (
                                    <div className="mt-2">
                                        <small className="text-muted">
                                            Existing QR code:
                                        </small>
                                        <br />
                                        <a
                                            href={editing.qr_code}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            View existing QR code
                                        </a>
                                    </div>
                                )}
                            </div>

                            <div className="col-12 d-flex gap-2">
                                <button
                                    type="submit"
                                    className="btn btn-success"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editing
                                        ? "Update Configuration"
                                        : "Save Configuration"}
                                </button>

                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    disabled={saving}
                                    onClick={() => setFormOpen(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="card border-0 shadow-sm">
                <div className="card-body p-3 p-md-4">
                    <div className="row g-3 align-items-end mb-3">
                        <div className="col-md-7">
                            <label className="form-label">
                                Search Configurations
                            </label>
                            <input
                                className="form-control"
                                placeholder="Bank, account holder, account number or UPI ID"
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                            />
                        </div>

                        <div className="col-md-5 text-md-end">
                            <span className="text-muted small">
                                {visibleConfigurations.length} configuration(s)
                            </span>

                            <button
                                className="btn btn-outline-secondary btn-sm ms-2"
                                onClick={loadConfigurations}
                            >
                                <i className="bi bi-arrow-clockwise me-1" />
                                Refresh
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="text-center py-5">
                            <div
                                className="spinner-border text-success"
                                role="status"
                            />
                            <div className="text-muted mt-2">
                                Loading payment configurations...
                            </div>
                        </div>
                    ) : visibleConfigurations.length === 0 ? (
                        <div className="text-center text-muted py-5">
                            No payment configurations found.
                            Use Add Configuration to create one.
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-hover align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>Bank / UPI</th>
                                        <th>Account Holder</th>
                                        <th>Account Number</th>
                                        <th>IFSC</th>
                                        <th>Status</th>
                                        <th className="text-end">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {visibleConfigurations.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <div className="fw-semibold">
                                                    {item.bank_name || "UPI"}
                                                </div>
                                                <small className="text-muted">
                                                    {item.upi_id || "—"}
                                                </small>
                                            </td>

                                            <td>
                                                {item.account_holder_name || "—"}
                                            </td>

                                            <td>
                                                {item.account_number || "—"}
                                            </td>

                                            <td>
                                                {item.ifsc_code || "—"}
                                            </td>

                                            <td>
                                                <span
                                                    className={`badge ${
                                                        item.is_active
                                                            ? "text-bg-success"
                                                            : "text-bg-secondary"
                                                    }`}
                                                >
                                                    {item.is_active
                                                        ? "Active"
                                                        : "Inactive"}
                                                </span>
                                            </td>

                                            <td className="text-end text-nowrap">
                                                <button
                                                    className="btn btn-sm btn-outline-primary me-2"
                                                    onClick={() =>
                                                        openEdit(item)
                                                    }
                                                >
                                                    <i className="bi bi-pencil me-1" />
                                                    Edit
                                                </button>

                                                {!item.is_active && (
                                                    <button
                                                        className="btn btn-sm btn-outline-success"
                                                        disabled={
                                                            activating === item.id
                                                        }
                                                        onClick={() =>
                                                            activateConfiguration(item)
                                                        }
                                                    >
                                                        {activating === item.id
                                                            ? "Activating..."
                                                            : "Activate"}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </SuperAdminLayout>
    );
}
