
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";

function errorText(error) {
    const data = error.response?.data;

    if (!data) return "Unable to connect to the server.";
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.message === "string") return data.message;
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

function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

function formatDateOnly(value) {
    if (!value) return "—";

    return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

// Resolve relative media paths using the backend API host.
function mediaUrl(value) {
    if (!value) return "";

    try {
        const baseURL = api.defaults.baseURL || window.location.origin;
        return new URL(value, baseURL).href;
    } catch {
        return value;
    }
}

function DetailItem({ label, value }) {
    return (
        <div className="col-md-6 mb-3">
            <div className="small text-muted mb-1">{label}</div>
            <div className="fw-semibold text-break">{value || "—"}</div>
        </div>
    );
}

export default function SuperAdminWalletRecharges() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(null);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [selectedRequest, setSelectedRequest] = useState(null);
    const [action, setAction] = useState("");
    const [adminNote, setAdminNote] = useState("");

    const [search, setSearch] = useState("");

    // Center details modal state
    const [selectedCenter, setSelectedCenter] = useState(null);
    const [centerLoading, setCenterLoading] = useState(false);
    const [centerError, setCenterError] = useState("");
    const [centerModalOpen, setCenterModalOpen] = useState(false);

    const loadRequests = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get(
                "/centers/admin/wallet/recharge-requests/"
            );

            setRequests(listData(response.data));
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadRequests();
    }, [loadRequests]);

    // ========================================================
    // VIEW CENTER DETAILS
    // ========================================================

    async function openCenterDetails(request) {
        setCenterModalOpen(true);
        setSelectedCenter(null);
        setCenterError("");

        if (!request.center_id) {
            setCenterError(
                "Center ID is missing. Please confirm that center_id is included in WalletRechargeRequestSerializer."
            );
            return;
        }

        setCenterLoading(true);

        try {
            const response = await api.get(
                `/centers/${request.center_id}/`
            );

            setSelectedCenter(response.data);
        } catch (err) {
            setCenterError(errorText(err));
        } finally {
            setCenterLoading(false);
        }
    }

    function closeCenterDetails() {
        if (centerLoading) return;

        setCenterModalOpen(false);
        setSelectedCenter(null);
        setCenterError("");
    }

    function openReview(request, selectedAction) {
        setSelectedRequest(request);
        setAction(selectedAction);
        setAdminNote("");
        setError("");
        setNotice("");
    }

    function closeReview() {
        if (processing !== null) return;

        setSelectedRequest(null);
        setAction("");
        setAdminNote("");
    }

    // ========================================================
    // APPROVE / REJECT RECHARGE REQUEST
    // ========================================================

    async function submitReview(event) {
        event.preventDefault();

        if (!selectedRequest || !action) return;

        if (action === "APPROVE") {
            const confirmed = window.confirm(
                "Have you independently verified that this payment was received in the ASM bank or UPI account? Only approve after confirming receipt."
            );

            if (!confirmed) return;
        }

        setProcessing(selectedRequest.id);
        setError("");
        setNotice("");

        try {
            const response = await api.post(
                `/centers/admin/wallet/recharge-requests/${selectedRequest.id}/review/`,
                {
                    action,
                    admin_note: adminNote.trim(),
                }
            );

            setNotice(
                response.data?.message ||
                `Recharge request ${action.toLowerCase()}d successfully.`
            );

            setSelectedRequest(null);
            setAction("");
            setAdminNote("");

            await loadRequests();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setProcessing(null);
        }
    }

    const visibleRequests = requests.filter((item) =>
        [
            item.request_id,
            item.center_name,
            item.center_code,
            item.payment_reference,
            item.amount,
        ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    const totalAmount = requests.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    return (
        <SuperAdminLayout active="wallet-recharges">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                    <h3 className="fw-bold mb-1">
                        Wallet Recharge Requests
                    </h3>
                    <p className="text-muted mb-0">
                        Review Center wallet payments and manage recharge requests.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={loadRequests}
                    disabled={loading}
                >
                    <i className="bi bi-arrow-clockwise me-2" />
                    Refresh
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

            {/* =================================================
                SUMMARY CARDS
            ================================================= */}

            <div className="row g-3 mb-4">
                <div className="col-md-6">
                    <div className="card border-0 shadow-sm">
                        <div className="card-body p-4">
                            <div className="text-muted small">
                                Pending Verification
                            </div>
                            <h3 className="fw-bold mb-0">
                                {requests.length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="col-md-6">
                    <div className="card border-0 shadow-sm">
                        <div className="card-body p-4">
                            <div className="text-muted small">
                                Total Amount Awaiting Verification
                            </div>
                            <h3 className="fw-bold text-success mb-0">
                                ₹{totalAmount.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* =================================================
                APPROVE / REJECT FORM
            ================================================= */}

            {selectedRequest && (
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-body p-4">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h5 className="fw-bold mb-0">
                                {action === "APPROVE"
                                    ? "Approve Recharge Request"
                                    : "Reject Recharge Request"}
                            </h5>

                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={closeReview}
                                disabled={processing !== null}
                            />
                        </div>

                        <div className="alert alert-warning">
                            <strong>Request:</strong>{" "}
                            {selectedRequest.request_id}
                            <br />
                            <strong>Center:</strong>{" "}
                            {selectedRequest.center_name} (
                            {selectedRequest.center_code})
                            <br />
                            <strong>Amount:</strong> ₹
                            {Number(selectedRequest.amount).toLocaleString(
                                "en-IN",
                                { minimumFractionDigits: 2 }
                            )}
                            <br />
                            <strong>Payment Reference:</strong>{" "}
                            {selectedRequest.payment_reference || "—"}
                        </div>

                        {action === "APPROVE" && (
                            <div className="alert alert-danger small">
                                Verify the payment in the actual ASM bank
                                account or UPI application before approval.
                                Approval will credit the Center wallet.
                            </div>
                        )}

                        <form onSubmit={submitReview}>
                            <div className="mb-3">
                                <label className="form-label">
                                    Admin Note (Optional)
                                </label>

                                <textarea
                                    className="form-control"
                                    rows="3"
                                    maxLength="255"
                                    value={adminNote}
                                    onChange={(e) =>
                                        setAdminNote(e.target.value)
                                    }
                                    placeholder="Enter verification details or rejection reason"
                                />
                            </div>

                            <div className="d-flex gap-2">
                                <button
                                    type="submit"
                                    className={`btn ${
                                        action === "APPROVE"
                                            ? "btn-success"
                                            : "btn-danger"
                                    }`}
                                    disabled={processing !== null}
                                >
                                    {processing !== null
                                        ? "Processing..."
                                        : action === "APPROVE"
                                        ? "Confirm Approval"
                                        : "Confirm Rejection"}
                                </button>

                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={closeReview}
                                    disabled={processing !== null}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* =================================================
                RECHARGE REQUEST TABLE
            ================================================= */}

            <div className="card border-0 shadow-sm">
                <div className="card-body p-3 p-md-4">
                    <div className="row g-3 align-items-end mb-3">
                        <div className="col-md-8">
                            <label className="form-label">
                                Search Recharge Requests
                            </label>

                            <input
                                className="form-control"
                                placeholder="Request ID, center, payment reference..."
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                            />
                        </div>

                        <div className="col-md-4 text-md-end">
                            <span className="text-muted small">
                                {visibleRequests.length} request(s)
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-success" />
                            <div className="text-muted mt-2">
                                Loading recharge requests...
                            </div>
                        </div>
                    ) : visibleRequests.length === 0 ? (
                        <div className="text-center text-muted py-5">
                            <i className="bi bi-wallet2 fs-1 d-block mb-3" />
                            No payment-submitted recharge requests found.
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-hover align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>Request ID</th>
                                        <th>Center</th>
                                        <th>Amount</th>
                                        <th>Payment Reference</th>
                                        <th>Submitted At</th>
                                        <th>Status</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {visibleRequests.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <span className="fw-semibold">
                                                    {item.request_id}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="fw-semibold">
                                                    {item.center_name || "—"}
                                                </div>
                                                <small className="text-muted">
                                                    {item.center_code || "—"}
                                                </small>
                                            </td>

                                            <td className="fw-semibold text-nowrap">
                                                ₹
                                                {Number(item.amount).toLocaleString(
                                                    "en-IN",
                                                    {
                                                        minimumFractionDigits: 2,
                                                    }
                                                )}
                                            </td>

                                            <td className="text-break">
                                                {item.payment_reference || "—"}
                                            </td>

                                            <td>
                                                {formatDate(
                                                    item.payment_submitted_at
                                                )}
                                            </td>

                                            <td>
                                                <span className="badge text-bg-warning">
                                                    Payment Submitted
                                                </span>
                                            </td>

                                            <td className="text-center align-middle">
                                                <div className="d-flex align-items-center justify-content-center gap-2 flex-wrap">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-primary"
                                                        onClick={() => openCenterDetails(item)}
                                                    >
                                                        <i className="bi bi-eye me-1" />
                                                        View
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-success"
                                                        onClick={() => openReview(item, "APPROVE")}
                                                    >
                                                        Approve
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-danger"
                                                        onClick={() => openReview(item, "REJECT")}
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* =================================================
                CENTER DETAILS MODAL
            ================================================= */}

            {centerModalOpen && (
                <>
                    <div
                        className="modal fade show d-block"
                        tabIndex="-1"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="centerDetailsTitle"
                        style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
                        onClick={(event) => {
                            if (event.target === event.currentTarget) {
                                closeCenterDetails();
                            }
                        }}
                    >
                        <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
                            <div className="modal-content border-0 shadow">
                                <div className="modal-header">
                                    <div>
                                        <h5
                                            className="modal-title fw-bold"
                                            id="centerDetailsTitle"
                                        >
                                            <i className="bi bi-building me-2" />
                                            Center Details
                                        </h5>
                                        <small className="text-muted">
                                            Complete Center information
                                        </small>
                                    </div>

                                    <button
                                        type="button"
                                        className="btn-close"
                                        aria-label="Close"
                                        onClick={closeCenterDetails}
                                        disabled={centerLoading}
                                    />
                                </div>

                                <div className="modal-body p-3 p-md-4">
                                    {centerLoading ? (
                                        <div className="text-center py-5">
                                            <div className="spinner-border text-primary" />
                                            <p className="text-muted mt-3 mb-0">
                                                Loading Center details...
                                            </p>
                                        </div>
                                    ) : centerError ? (
                                        <div className="alert alert-danger mb-0">
                                            <i className="bi bi-exclamation-triangle me-2" />
                                            {centerError}
                                        </div>
                                    ) : selectedCenter ? (
                                        <>
                                            {/* Center branding */}
                                            <div className="text-center border rounded p-3 mb-4">
                                                {selectedCenter.logo ? (
                                                    <img
                                                        src={mediaUrl(selectedCenter.logo)}
                                                        alt="Center Logo"
                                                        className="img-fluid mb-2"
                                                        style={{
                                                            maxHeight: "90px",
                                                            maxWidth: "180px",
                                                            objectFit: "contain",
                                                        }}
                                                    />
                                                ) : (
                                                    <div className="mb-2">
                                                        <i className="bi bi-building display-5 text-secondary" />
                                                    </div>
                                                )}

                                                <h5 className="fw-bold mb-1">
                                                    {selectedCenter.center_name}
                                                </h5>

                                                <span className="badge text-bg-primary">
                                                    {selectedCenter.center_code}
                                                </span>
                                            </div>

                                            {/* Owner information */}
                                            <h6 className="fw-bold border-bottom pb-2 mb-3">
                                                Owner Information
                                            </h6>

                                            <div className="d-flex align-items-center gap-3 mb-4">
                                                {selectedCenter.owner_photo ? (
                                                    <img
                                                        src={mediaUrl(selectedCenter.owner_photo)}
                                                        alt="Center Owner"
                                                        className="rounded-circle border"
                                                        style={{
                                                            width: "76px",
                                                            height: "76px",
                                                            objectFit: "cover",
                                                        }}
                                                    />
                                                ) : (
                                                    <div
                                                        className="rounded-circle bg-light border d-flex align-items-center justify-content-center"
                                                        style={{
                                                            width: "76px",
                                                            height: "76px",
                                                        }}
                                                    >
                                                        <i className="bi bi-person fs-2 text-secondary" />
                                                    </div>
                                                )}

                                                <div>
                                                    <div className="small text-muted">
                                                        Owner Name
                                                    </div>
                                                    <div className="fw-bold">
                                                        {selectedCenter.owner_name || "—"}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Contact details */}
                                            <h6 className="fw-bold border-bottom pb-2 mb-3">
                                                Contact Information
                                            </h6>

                                            <div className="row">
                                                <DetailItem
                                                    label="Email Address"
                                                    value={selectedCenter.email}
                                                />

                                                <DetailItem
                                                    label="Phone Number"
                                                    value={selectedCenter.phone}
                                                />
                                            </div>

                                            {/* Address */}
                                            <h6 className="fw-bold border-bottom pb-2 mb-3">
                                                Address Information
                                            </h6>

                                            <div className="row">
                                                <DetailItem
                                                    label="Full Address"
                                                    value={selectedCenter.address}
                                                />

                                                <DetailItem
                                                    label="City"
                                                    value={selectedCenter.city}
                                                />

                                                <DetailItem
                                                    label="District"
                                                    value={selectedCenter.district}
                                                />

                                                <DetailItem
                                                    label="State"
                                                    value={selectedCenter.state}
                                                />

                                                <DetailItem
                                                    label="PIN Code"
                                                    value={selectedCenter.pincode}
                                                />
                                            </div>

                                            {/* Membership */}
                                            <h6 className="fw-bold border-bottom pb-2 mb-3">
                                                Membership Information
                                            </h6>

                                            <div className="row">
                                                <DetailItem
                                                    label="Center Status"
                                                    value={
                                                        <span
                                                            className={`badge ${
                                                                selectedCenter.status === "ACTIVE"
                                                                    ? "text-bg-success"
                                                                    : selectedCenter.status === "PENDING"
                                                                    ? "text-bg-warning"
                                                                    : "text-bg-secondary"
                                                            }`}
                                                        >
                                                            {selectedCenter.status || "—"}
                                                        </span>
                                                    }
                                                />

                                                <DetailItem
                                                    label="Registration Date"
                                                    value={formatDateOnly(
                                                        selectedCenter.registration_date
                                                    )}
                                                />

                                                <DetailItem
                                                    label="Expiry Date"
                                                    value={
                                                        selectedCenter.is_lifetime
                                                            ? "Lifetime Membership"
                                                            : formatDateOnly(
                                                                selectedCenter.expiry_date
                                                            )
                                                    }
                                                />

                                                <DetailItem
                                                    label="Membership Type"
                                                    value={
                                                        selectedCenter.is_lifetime
                                                            ? "Lifetime"
                                                            : "Time-based"
                                                    }
                                                />
                                            </div>
                                        </>
                                    ) : null}
                                </div>

                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={closeCenterDetails}
                                        disabled={centerLoading}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </SuperAdminLayout>
    );
}
