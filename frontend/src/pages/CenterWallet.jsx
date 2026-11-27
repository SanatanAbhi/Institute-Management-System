
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const COLORS = {
    navy: "#101C2E",
    green: "#087B4B",
    background: "#F4F7FB",
};

const formatAmount = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    }).format(Number(amount ?? 0));

const formatDate = (date) => {
    if (!date) return "—";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const getTransactionType = (item) =>
    String(item.transaction_type ?? item.type ?? "").toUpperCase();

const isCredit = (item) =>
    ["RECHARGE", "REFUND", "CREDIT", "ADJUSTMENT_CREDIT"].includes(
        getTransactionType(item)
    ) ||
    (getTransactionType(item) === "ADJUSTMENT" &&
        Number(item.amount) > 0 &&
        item.direction === "CREDIT");

const getStatusClass = (status) => {
    switch (String(status ?? "").toUpperCase()) {
        case "SUCCESS":
        case "APPROVED":
            return "text-bg-success";
        case "FAILED":
        case "REJECTED":
            return "text-bg-danger";
        default:
            return "text-bg-warning";
    }
};

const getApiError = (err, fallback) => {
    const data = err.response?.data;

    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.message === "string") return data.message;

    if (data && typeof data === "object") {
        const firstValue = Object.values(data)[0];
        if (Array.isArray(firstValue)) return firstValue[0];
        if (typeof firstValue === "string") return firstValue;
    }

    return fallback;
};

export default function CenterWallet() {
    const [wallet, setWallet] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    // Payment configuration
    const [paymentConfig, setPaymentConfig] = useState(null);
    const [paymentConfigLoading, setPaymentConfigLoading] = useState(true);
    const [paymentConfigError, setPaymentConfigError] = useState("");

    // Recharge form
    const [rechargeAmount, setRechargeAmount] = useState("");
    const [paymentReference, setPaymentReference] = useState("");
    const [rechargeRequest, setRechargeRequest] = useState(null);
    const [rechargeLoading, setRechargeLoading] = useState(false);
    const [rechargeMessage, setRechargeMessage] = useState("");
    const [rechargeError, setRechargeError] = useState("");

    const loadWalletData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [walletResponse, transactionsResponse] =
                await Promise.all([
                    api.get("/centers/wallet/"),
                    api.get("/centers/wallet/transactions/"),
                ]);

            setWallet(walletResponse.data);

            const responseData = transactionsResponse.data;
            const rows = Array.isArray(responseData)
                ? responseData
                : responseData?.results;

            setTransactions(Array.isArray(rows) ? rows : []);
        } catch (err) {
            setError(
                getApiError(
                    err,
                    "Unable to load wallet information. Please try again."
                )
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const loadPaymentConfiguration = useCallback(async () => {
        setPaymentConfigLoading(true);
        setPaymentConfigError("");

        try {
            const response = await api.get("/centers/payment-config/");
            setPaymentConfig(response.data);
        } catch (err) {
            setPaymentConfig(null);
            setPaymentConfigError(
                getApiError(
                    err,
                    "ASM payment details are currently unavailable."
                )
            );
        } finally {
            setPaymentConfigLoading(false);
        }
    }, []);

    useEffect(() => {
        loadWalletData();
        loadPaymentConfiguration();
    }, [loadWalletData, loadPaymentConfiguration]);

    const center = wallet?.center ?? wallet?.center_details ?? {};

    const centerDetails = [
        {
            label: "Center Code",
            value: wallet?.center_code ?? center?.center_code ?? center?.code,
        },
        {
            label: "Center Name",
            value: wallet?.center_name ?? center?.center_name ?? center?.name,
        },
        {
            label: "Director Name",
            value:
                wallet?.director_name ??
                center?.director_name ??
                center?.owner_name,
        },
        {
            label: "Center Address",
            value: wallet?.address ?? center?.address,
        },
        {
            label: "City",
            value: wallet?.city ?? center?.city,
        },
        {
            label: "State",
            value: wallet?.state ?? center?.state,
        },
        {
            label: "Email ID",
            value: wallet?.email ?? center?.email,
        },
        {
            label: "Mobile Number",
            value:
                wallet?.mobile ??
                wallet?.phone ??
                center?.mobile ??
                center?.phone,
        },
    ];

    const filteredTransactions = useMemo(() => {
        return transactions.filter((item) => {
            const query = search.trim().toLowerCase();

            const searchableText = [
                item.transaction_id,
                item.transaction_type,
                item.description,
                item.bill_number,
                item.invoice_number,
                item.center_code,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            if (query && !searchableText.includes(query)) return false;

            const credit = isCredit(item);

            if (typeFilter === "CREDIT" && !credit) return false;
            if (typeFilter === "DEBIT" && credit) return false;

            if (
                statusFilter !== "ALL" &&
                String(item.status ?? "").toUpperCase() !== statusFilter
            ) {
                return false;
            }

            if (fromDate || toDate) {
                const transactionDate = new Date(item.created_at);

                if (Number.isNaN(transactionDate.getTime())) return false;

                if (
                    fromDate &&
                    transactionDate < new Date(`${fromDate}T00:00:00`)
                ) {
                    return false;
                }

                if (
                    toDate &&
                    transactionDate > new Date(`${toDate}T23:59:59.999`)
                ) {
                    return false;
                }
            }

            return true;
        });
    }, [
        transactions,
        search,
        typeFilter,
        statusFilter,
        fromDate,
        toDate,
    ]);

    const exportCSV = () => {
        const headers = [
            "Transaction ID",
            "Transaction Date",
            "Center Code",
            "Credit Amount",
            "Debit Amount",
            "Bill Number",
            "Invoice Number",
            "Description",
            "Status",
            "Balance After",
        ];

        const escapeCSV = (value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`;

        const rows = filteredTransactions.map((item) => {
            const credit = isCredit(item);

            return [
                item.transaction_id,
                formatDate(item.created_at),
                item.center_code ?? wallet?.center_code,
                credit ? item.amount : 0,
                credit ? 0 : item.amount,
                item.bill_number ?? "",
                item.invoice_number ?? "",
                item.description ?? "",
                item.status,
                item.balance_after ?? "",
            ];
        });

        const csv = [headers, ...rows]
            .map((row) => row.map(escapeCSV).join(","))
            .join("\r\n");

        const blob = new Blob(["\uFEFF" + csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "asm-wallet-transactions.csv";
        link.click();

        URL.revokeObjectURL(url);
    };

    const handleRechargeSubmit = async (e) => {
        e.preventDefault();

        setRechargeError("");
        setRechargeMessage("");

        const amount = Number(rechargeAmount);
        const reference = paymentReference.trim();

        if (!Number.isFinite(amount) || amount < 200) {
            setRechargeError("Minimum wallet recharge amount is ₹200.");
            return;
        }

        if (!reference) {
            setRechargeError("Please enter your UTR/payment reference number.");
            return;
        }

        setRechargeLoading(true);

        try {
            let request = rechargeRequest;

            // Create the request first.
            if (!request) {
                const requestResponse = await api.post(
                    "/centers/wallet/recharge-requests/",
                    { amount: amount.toFixed(2) }
                );

                request = requestResponse.data.recharge_request;

                if (!request?.id) {
                    throw new Error("Recharge request ID was not returned by the server.");
                }

                setRechargeRequest(request);
            }

            // Submit the payment reference.
            await api.post(
                `/centers/wallet/recharge-requests/${request.id}/submit-payment/`,
                { payment_reference: reference }
            );

            setRechargeMessage(
                `Payment reference submitted successfully. Request: ${
                    request.request_id || request.id
                }. Your wallet will be credited after ASM verifies the payment.`
            );

            setRechargeAmount("");
            setPaymentReference("");
            setRechargeRequest(null);

            await loadWalletData();
        } catch (err) {
            setRechargeError(
                getApiError(
                    err,
                    "Unable to submit recharge request. Please try again."
                )
            );
        } finally {
            setRechargeLoading(false);
        }
    };

    const totalCredits = filteredTransactions.reduce(
        (sum, item) =>
            sum + (isCredit(item) ? Number(item.amount ?? 0) : 0),
        0
    );

    const totalDebits = filteredTransactions.reduce(
        (sum, item) =>
            sum + (!isCredit(item) ? Number(item.amount ?? 0) : 0),
        0
    );

    return (
        <div
            className="container-fluid px-3 px-lg-4 py-4"
            style={{
                background: COLORS.background,
                minHeight: "100%",
            }}
        >
            {/* Page heading */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div className="d-flex align-items-center gap-3">
                    <Link
                        to="/center-dashboard"
                        className="btn btn-white border bg-white rounded-3"
                    >
                        <i className="bi bi-arrow-left me-2" />
                        Dashboard
                    </Link>

                    <div>
                        <h3
                            className="fw-bold mb-1"
                            style={{ color: COLORS.navy }}
                        >
                            Center Wallet
                        </h3>
                        <p className="text-secondary small mb-0">
                            Center wallet activity and payment records
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="btn text-white rounded-3 px-3"
                    style={{ background: COLORS.green }}
                    onClick={exportCSV}
                    disabled={filteredTransactions.length === 0}
                >
                    <i className="bi bi-download me-2" />
                    Download Transaction Report
                </button>
            </div>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={loadWalletData}
                    >
                        Retry
                    </button>
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border text-success" />
                    <p className="text-secondary mt-3">
                        Loading wallet information...
                    </p>
                </div>
            ) : (
                <>
                    {/* Balance and recharge */}
                    <div className="row g-4 mb-4">
                        <div className="col-12 col-xl-6">
                            <div
                                className="card border-0 rounded-4 h-100 text-white"
                                style={{
                                    background:
                                        "linear-gradient(120deg, #087B62, #15B98A)",
                                    boxShadow: "0 8px 24px #087B4B18",
                                }}
                            >
                                <div className="card-body p-4">
                                    <div className="d-flex justify-content-between align-items-start">
                                        <div>
                                            <p className="mb-2 opacity-75">
                                                Available Wallet Balance
                                            </p>
                                            <h1 className="fw-bold mb-3">
                                                {formatAmount(wallet?.balance)}
                                            </h1>
                                            <span
                                                className="badge rounded-pill px-3 py-2"
                                                style={{
                                                    background: "#D8FFEF",
                                                    color: COLORS.green,
                                                }}
                                            >
                                                <i className="bi bi-shield-check me-1" />
                                                Center Wallet
                                            </span>
                                            <p className="small mt-3 mb-0 opacity-75">
                                                Certificate fee is deducted during student admission.
                                            </p>
                                        </div>

                                        <i
                                            className="bi bi-wallet2"
                                            style={{
                                                fontSize: "3.5rem",
                                                opacity: 0.55,
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recharge card */}
                        <div className="col-12 col-xl-6">
                            <div className="card border-0 shadow-sm rounded-4 h-100">
                                <div className="card-body p-4">
                                    <div className="d-flex align-items-center gap-3 mb-3">
                                        <div
                                            className="rounded-4 p-3"
                                            style={{
                                                background: "#E8F1FF",
                                                color: "#1769E0",
                                            }}
                                        >
                                            <i className="bi bi-credit-card fs-3" />
                                        </div>
                                        <div>
                                            <h5 className="fw-bold mb-1">
                                                Recharge Wallet
                                            </h5>
                                            <p className="text-secondary small mb-0">
                                                Transfer funds to ASM and submit your payment reference.
                                            </p>
                                        </div>
                                    </div>

                                    {paymentConfigLoading ? (
                                        <div className="text-secondary small">
                                            <span className="spinner-border spinner-border-sm me-2" />
                                            Loading ASM payment details...
                                        </div>
                                    ) : paymentConfigError ? (
                                        <div className="alert alert-warning small">
                                            {paymentConfigError}
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-secondary ms-2"
                                                onClick={loadPaymentConfiguration}
                                            >
                                                Retry
                                            </button>
                                        </div>
                                    ) : paymentConfig ? (
                                        <>
                                            <div className="rounded-3 border p-3 mb-3 bg-light">
                                                <h6 className="fw-bold mb-3">
                                                    <i className="bi bi-bank me-2" />
                                                    ASM Payment Details
                                                </h6>

                                                {paymentConfig.bank_name && (
                                                    <>
                                                        <p className="small mb-1">
                                                            <strong>Bank:</strong>{" "}
                                                            {paymentConfig.bank_name}
                                                        </p>
                                                        <p className="small mb-1">
                                                            <strong>Account Holder:</strong>{" "}
                                                            {paymentConfig.account_holder_name || "—"}
                                                        </p>
                                                        <p className="small mb-1">
                                                            <strong>Account Number:</strong>{" "}
                                                            {paymentConfig.account_number || "—"}
                                                        </p>
                                                        <p className="small mb-1">
                                                            <strong>IFSC:</strong>{" "}
                                                            {paymentConfig.ifsc_code || "—"}
                                                        </p>
                                                        {paymentConfig.branch_name && (
                                                            <p className="small mb-1">
                                                                <strong>Branch:</strong>{" "}
                                                                {paymentConfig.branch_name}
                                                            </p>
                                                        )}
                                                    </>
                                                )}

                                                {paymentConfig.upi_id && (
                                                    <p className="small mb-1">
                                                        <strong>UPI ID:</strong>{" "}
                                                        {paymentConfig.upi_id}
                                                    </p>
                                                )}

                                                {paymentConfig.qr_code && (
                                                    <div className="text-center mt-3">
                                                        <img
                                                            src={paymentConfig.qr_code}
                                                            alt="ASM payment QR code"
                                                            style={{
                                                                width: "160px",
                                                                height: "160px",
                                                                objectFit: "contain",
                                                                background: "#fff",
                                                                padding: "8px",
                                                                borderRadius: "8px",
                                                            }}
                                                        />
                                                        <p className="small text-secondary mt-2 mb-0">
                                                            Scan to make payment
                                                        </p>
                                                    </div>
                                                )}
                                            </div>

                                            {rechargeMessage && (
                                                <div className="alert alert-success small">
                                                    <i className="bi bi-check-circle me-2" />
                                                    {rechargeMessage}
                                                </div>
                                            )}

                                            {rechargeError && (
                                                <div className="alert alert-danger small">
                                                    {rechargeError}
                                                </div>
                                            )}

                                            <form onSubmit={handleRechargeSubmit}>
                                                <div className="mb-3">
                                                    <label className="form-label small fw-semibold">
                                                        Recharge Amount (₹)
                                                    </label>
                                                    <input
                                                        type="number"
                                                        className="form-control"
                                                        min="200"
                                                        step="0.01"
                                                        placeholder="Minimum ₹200"
                                                        value={rechargeAmount}
                                                        onChange={(e) =>
                                                            setRechargeAmount(e.target.value)
                                                        }
                                                        required
                                                        disabled={rechargeLoading || Boolean(rechargeRequest)}
                                                    />
                                                </div>

                                                <div className="mb-3">
                                                    <label className="form-label small fw-semibold">
                                                        UTR / Payment Reference Number
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        maxLength={100}
                                                        placeholder="Enter your payment reference"
                                                        value={paymentReference}
                                                        onChange={(e) =>
                                                            setPaymentReference(e.target.value)
                                                        }
                                                        required
                                                        disabled={rechargeLoading}
                                                    />
                                                </div>

                                                <button
                                                    type="submit"
                                                    className="btn btn-primary rounded-3 px-4"
                                                    disabled={rechargeLoading}
                                                >
                                                    {rechargeLoading ? (
                                                        <>
                                                            <span className="spinner-border spinner-border-sm me-2" />
                                                            Submitting...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <i className="bi bi-send me-2" />
                                                            Submit Payment Details
                                                        </>
                                                    )}
                                                </button>

                                                {rechargeRequest && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-link btn-sm ms-2"
                                                        onClick={() => {
                                                            setRechargeRequest(null);
                                                            setRechargeAmount("");
                                                            setPaymentReference("");
                                                        }}
                                                        disabled={rechargeLoading}
                                                    >
                                                        Cancel request
                                                    </button>
                                                )}
                                            </form>

                                            <p className="small text-secondary mt-3 mb-0">
                                                <i className="bi bi-shield-lock me-1" />
                                                Your wallet is credited only after Super Admin verifies the payment. Do not submit a reference until the transfer is complete.
                                            </p>
                                        </>
                                    ) : (
                                        <div className="alert alert-warning small mb-0">
                                            ASM payment details are not configured yet.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Authorized center details */}
                    <div
                        className="card rounded-4 mb-4"
                        style={{
                            border: "1px solid #B9F0DD",
                            background: "linear-gradient(120deg, #F0FFF9, #F5FFFC)",
                        }}
                    >
                        <div className="card-body p-4">
                            <div className="d-flex align-items-center gap-3 mb-4">
                                <i
                                    className="bi bi-building fs-2"
                                    style={{ color: COLORS.green }}
                                />
                                <div>
                                    <h5
                                        className="fw-bold mb-1"
                                        style={{ color: COLORS.green }}
                                    >
                                        Authorized Center Details
                                    </h5>
                                    <p className="text-secondary small mb-0">
                                        Registered center information
                                    </p>
                                </div>
                                <i
                                    className="bi bi-shield-check fs-2 ms-auto"
                                    style={{ color: COLORS.green }}
                                />
                            </div>

                            <div className="row g-0">
                                {centerDetails.map((detail, index) => (
                                    <div
                                        key={detail.label}
                                        className="col-12 col-sm-6 col-xl-3 px-3 py-2"
                                        style={{
                                            borderRight:
                                                index % 4 !== 3
                                                    ? "1px solid #B9F0DD"
                                                    : "none",
                                        }}
                                    >
                                        <p className="text-secondary small mb-1">
                                            {detail.label}
                                        </p>
                                        <div className="fw-semibold text-break">
                                            {detail.value || "—"}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Transaction history */}
                    <div className="card border-0 shadow-sm rounded-4">
                        <div className="card-body p-0">
                            <div className="p-4 border-bottom">
                                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                                    <div>
                                        <h5
                                            className="fw-bold mb-1"
                                            style={{ color: COLORS.navy }}
                                        >
                                            Transaction History
                                        </h5>
                                        <p className="text-secondary small mb-0">
                                            Transaction ID, date, credit, debit,
                                            invoice and description.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        className="btn btn-outline-success rounded-3"
                                        onClick={loadWalletData}
                                        disabled={loading}
                                    >
                                        <i className="bi bi-arrow-clockwise me-2" />
                                        Refresh
                                    </button>
                                </div>

                                <div className="row g-2">
                                    <div className="col-12 col-md-6 col-xl-3">
                                        <div className="input-group">
                                            <span className="input-group-text bg-white">
                                                <i className="bi bi-search" />
                                            </span>
                                            <input
                                                className="form-control"
                                                placeholder="Search transaction ID..."
                                                value={search}
                                                onChange={(e) =>
                                                    setSearch(e.target.value)
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="col-6 col-md-3 col-xl-2">
                                        <input
                                            type="date"
                                            className="form-control"
                                            aria-label="From date"
                                            value={fromDate}
                                            onChange={(e) =>
                                                setFromDate(e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="col-6 col-md-3 col-xl-2">
                                        <input
                                            type="date"
                                            className="form-control"
                                            aria-label="To date"
                                            value={toDate}
                                            min={fromDate || undefined}
                                            onChange={(e) =>
                                                setToDate(e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="col-6 col-md-3 col-xl-2">
                                        <select
                                            className="form-select"
                                            value={typeFilter}
                                            onChange={(e) =>
                                                setTypeFilter(e.target.value)
                                            }
                                            aria-label="Transaction type"
                                        >
                                            <option value="ALL">All Types</option>
                                            <option value="CREDIT">Credits</option>
                                            <option value="DEBIT">Debits</option>
                                        </select>
                                    </div>

                                    <div className="col-6 col-md-3 col-xl-2">
                                        <select
                                            className="form-select"
                                            value={statusFilter}
                                            onChange={(e) =>
                                                setStatusFilter(e.target.value)
                                            }
                                            aria-label="Transaction status"
                                        >
                                            <option value="ALL">All Statuses</option>
                                            <option value="SUCCESS">Success</option>
                                            <option value="PENDING">Pending</option>
                                            <option value="FAILED">Failed</option>
                                        </select>
                                    </div>

                                    <div className="col-12 col-xl-1">
                                        <button
                                            className="btn btn-outline-secondary w-100"
                                            type="button"
                                            title="Clear filters"
                                            onClick={() => {
                                                setSearch("");
                                                setTypeFilter("ALL");
                                                setStatusFilter("ALL");
                                                setFromDate("");
                                                setToDate("");
                                            }}
                                        >
                                            <i className="bi bi-x-circle me-1" />
                                            Clear
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="row g-3 p-4">
                                <div className="col-6 col-lg-3">
                                    <div className="rounded-3 p-3 bg-success-subtle">
                                        <small className="text-secondary">
                                            Credits in results
                                        </small>
                                        <div className="fw-bold text-success">
                                            {formatAmount(totalCredits)}
                                        </div>
                                    </div>
                                </div>

                                <div className="col-6 col-lg-3">
                                    <div className="rounded-3 p-3 bg-danger-subtle">
                                        <small className="text-secondary">
                                            Debits in results
                                        </small>
                                        <div className="fw-bold text-danger">
                                            {formatAmount(totalDebits)}
                                        </div>
                                    </div>
                                </div>

                                <div className="col-12 col-lg-6 d-flex align-items-center justify-content-lg-end">
                                    <span className="text-secondary small">
                                        {filteredTransactions.length} transaction(s)
                                        displayed
                                    </span>
                                </div>
                            </div>

                            {filteredTransactions.length === 0 ? (
                                <div className="text-center py-5 px-3">
                                    <i className="bi bi-receipt display-5 text-secondary" />
                                    <h6 className="fw-bold mt-3">
                                        No transactions found
                                    </h6>
                                    <p className="text-secondary mb-0">
                                        Try changing your search or filters.
                                    </p>
                                </div>
                            ) : (
                                <div className="table-responsive">
                                    <table className="table table-hover align-middle mb-0">
                                        <thead>
                                            <tr
                                                style={{
                                                    background: "#F0F4F9",
                                                    whiteSpace: "nowrap",
                                                }}
                                            >
                                                {[
                                                    "Transaction ID",
                                                    "Txn Date",
                                                    "Center Code",
                                                    "Credit Amount",
                                                    "Debit Amount",
                                                    "Bill No.",
                                                    "Invoice No.",
                                                    "Description",
                                                    "Status",
                                                    "Balance After",
                                                ].map((heading) => (
                                                    <th
                                                        key={heading}
                                                        className="px-3 py-3 small text-secondary"
                                                    >
                                                        {heading}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredTransactions.map((item) => {
                                                const credit = isCredit(item);

                                                return (
                                                    <tr key={item.id ?? item.transaction_id}>
                                                        <td className="px-3 fw-semibold small">
                                                            {item.transaction_id || "—"}
                                                        </td>
                                                        <td className="px-3 small text-nowrap">
                                                            {formatDate(item.created_at)}
                                                        </td>
                                                        <td className="px-3 small">
                                                            {item.center_code ??
                                                                wallet?.center_code ??
                                                                "—"}
                                                        </td>
                                                        <td className="px-3 fw-semibold text-success text-nowrap">
                                                            {credit
                                                                ? formatAmount(item.amount)
                                                                : formatAmount(0)}
                                                        </td>
                                                        <td className="px-3 fw-semibold text-danger text-nowrap">
                                                            {!credit
                                                                ? formatAmount(item.amount)
                                                                : formatAmount(0)}
                                                        </td>
                                                        <td className="px-3 small">
                                                            {item.bill_number ?? "—"}
                                                        </td>
                                                        <td className="px-3 small">
                                                            {item.invoice_number ?? "—"}
                                                        </td>
                                                        <td className="px-3 small">
                                                            {item.description || "—"}
                                                        </td>
                                                        <td className="px-3">
                                                            <span
                                                                className={`badge rounded-pill ${getStatusClass(item.status)}`}
                                                            >
                                                                {item.status || "PENDING"}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 small text-nowrap">
                                                            {item.balance_after == null
                                                                ? "—"
                                                                : formatAmount(item.balance_after)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className="border-top p-3">
                                <p className="text-secondary small mb-0">
                                    <i className="bi bi-shield-lock me-1" />
                                    Wallet credits should be recorded only after
                                    verified payment or an authorized adjustment.
                                </p>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
