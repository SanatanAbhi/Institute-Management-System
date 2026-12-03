
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";

// =====================================================
// DASHBOARD CARDS CONFIGURATION
// =====================================================

const dashboardCards = [
    {
        key: "total_centers",
        label: "Training Centers",
        secondaryKey: "active_centers",
        secondaryLabel: "Active",
        icon: "bi-building",
        color: "#2563EB",
        background: "#DBEAFE",
    },
    {
        key: "total_students",
        label: "Students",
        secondaryKey: "active_students",
        secondaryLabel: "Active",
        icon: "bi-people",
        color: "#059669",
        background: "#D1FAE5",
    },
    {
        key: "total_courses",
        label: "Courses",
        secondaryKey: "active_courses",
        secondaryLabel: "Active",
        icon: "bi-book",
        color: "#7C3AED",
        background: "#EDE9FE",
    },
    {
        key: "total_batches",
        label: "Batches",
        secondaryKey: "active_batches",
        secondaryLabel: "Active",
        icon: "bi-collection",
        color: "#D97706",
        background: "#FEF3C7",
    },
    {
        key: "total_admissions",
        label: "Admissions",
        secondaryKey: "confirmed_admissions",
        secondaryLabel: "Confirmed",
        icon: "bi-person-plus",
        color: "#0891B2",
        background: "#CFFAFE",
    },
    {
        key: "total_fee_records",
        label: "Fee Records",
        secondaryKey: "successful_payments",
        secondaryLabel: "Successful",
        icon: "bi-currency-rupee",
        color: "#DC2626",
        background: "#FEE2E2",
    },
    {
        key: "total_attendance_records",
        label: "Attendance Records",
        secondaryKey: "present_records",
        secondaryLabel: "Present",
        icon: "bi-calendar-check",
        color: "#4F46E5",
        background: "#E0E7FF",
    },
    {
        key: "total_exams",
        label: "Exams",
        secondaryKey: "completed_exams",
        secondaryLabel: "Completed",
        icon: "bi-pencil-square",
        color: "#9333EA",
        background: "#F3E8FF",
    },
    {
        key: "total_results",
        label: "Results",
        secondaryKey: "passed_results",
        secondaryLabel: "Passed",
        icon: "bi-bar-chart",
        color: "#0D9488",
        background: "#CCFBF1",
    },
    {
        key: "total_certificates",
        label: "Certificates",
        secondaryKey: "issued_certificates",
        secondaryLabel: "Issued",
        icon: "bi-award",
        color: "#CA8A04",
        background: "#FEF9C3",
    },
    {
        key: "total_applications",
        label: "Applications",
        secondaryKey: "new_applications",
        secondaryLabel: "New",
        icon: "bi-file-earmark-text",
        color: "#DB2777",
        background: "#FCE7F3",
    },
    {
        key: "total_users",
        label: "System Users",
        secondaryKey: "active_users",
        secondaryLabel: "Active",
        icon: "bi-person-gear",
        color: "#475569",
        background: "#E2E8F0",
    },
];

// =====================================================
// INITIAL DASHBOARD STATE
// =====================================================

const initialMetrics = {
    total_users: null,
    active_users: null,
    super_admins: null,

    total_centers: null,
    active_centers: null,

    total_students: null,
    active_students: null,

    total_courses: null,
    active_courses: null,

    total_batches: null,
    active_batches: null,

    total_admissions: null,
    confirmed_admissions: null,

    total_fee_records: null,
    successful_payments: null,
    pending_payments: null,
    total_fee_collected: null,

    total_attendance_records: null,
    present_records: null,

    total_exams: null,
    completed_exams: null,
    scheduled_exams: null,

    total_results: null,
    passed_results: null,
    failed_results: null,

    total_certificates: null,
    issued_certificates: null,

    total_applications: null,
    new_applications: null,
};

// =====================================================
// DATE FORMATTER
// =====================================================

function formatDate(value) {
    if (!value) {
        return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString();
}

// =====================================================
// CURRENCY FORMATTER
// =====================================================

function formatCurrency(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(value));
}

// =====================================================
// DASHBOARD COMPONENT
// =====================================================

export default function SuperAdminDashboard() {
    const navigate = useNavigate();

    const [metrics, setMetrics] = useState(initialMetrics);
    const [recentUsers, setRecentUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [showFeeRecords, setShowFeeRecords] = useState(false);
    const [feeRecords, setFeeRecords] = useState([]);
    const [feeRecordsLoading, setFeeRecordsLoading] = useState(false);
    const [feeRecordsError, setFeeRecordsError] = useState("");
    const [feeRecordsTotal, setFeeRecordsTotal] = useState(null);

    // =================================================
    // LOAD DASHBOARD DATA
    // =================================================

    useEffect(() => {
        let cancelled = false;

        async function loadDashboard() {
            try {
                setLoading(true);
                setErrorMessage("");

                const response = await api.get(
                    "/accounts/dashboard/"
                );

                const data = response.data;

                if (!cancelled) {
                    setMetrics({
                        ...initialMetrics,

                        total_users: data.total_users ?? null,
                        active_users: data.active_users ?? null,
                        super_admins: data.super_admins ?? null,

                        total_centers: data.total_centers ?? data.centers ?? null,
                        active_centers: data.active_centers ?? null,

                        total_students: data.total_students ?? data.students ?? null,
                        active_students: data.active_students ?? null,

                        total_courses: data.total_courses ?? null,
                        active_courses: data.active_courses ?? null,

                        total_batches: data.total_batches ?? null,
                        active_batches: data.active_batches ?? null,

                        total_admissions: data.total_admissions ?? null,
                        confirmed_admissions: data.confirmed_admissions ?? null,

                        total_fee_records: data.total_fee_records ?? null,
                        successful_payments: data.successful_payments ?? null,
                        pending_payments: data.pending_payments ?? null,
                        total_fee_collected: data.total_fee_collected ?? null,

                        total_attendance_records:
                            data.total_attendance_records ?? null,
                        present_records: data.present_records ?? null,

                        total_exams: data.total_exams ?? null,
                        completed_exams: data.completed_exams ?? null,
                        scheduled_exams: data.scheduled_exams ?? null,

                        total_results: data.total_results ?? null,
                        passed_results: data.passed_results ?? null,
                        failed_results: data.failed_results ?? null,

                        total_certificates: data.total_certificates ?? null,
                        issued_certificates: data.issued_certificates ?? null,

                        total_applications: data.total_applications ?? null,
                        new_applications: data.new_applications ?? null,
                    });

                    setRecentUsers(
                        Array.isArray(data.recent_users)
                            ? data.recent_users
                            : []
                    );
                }
            } catch (error) {
                console.error(
                    "Super Admin Dashboard Error:",
                    error
                );

                if (!cancelled) {
                    setErrorMessage(
                        error.response?.data?.detail ||
                        "Unable to load dashboard data. Please check your Super Admin session."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            cancelled = true;
        };
    }, []);

    async function openFeeRecords() {
        setShowFeeRecords(true);
        setFeeRecordsLoading(true);
        setFeeRecordsError("");
        try {
            const response = await api.get("/accounts/fee-records/");
            setFeeRecords(Array.isArray(response.data.records) ? response.data.records : []);
            setFeeRecordsTotal(response.data.total_fee_collected ?? 0);
        } catch (error) {
            setFeeRecordsError(error.response?.data?.detail || "Unable to load fee collection records.");
        } finally {
            setFeeRecordsLoading(false);
        }
    }

    // =================================================
    // REUSABLE METRIC DISPLAY
    // =================================================

    function displayMetric(value) {
        if (loading) {
            return "—";
        }

        return value ?? "—";
    }

    // =================================================
    // RENDER
    // =================================================

    return (
        <SuperAdminLayout active="dashboard">

            {/* PAGE HEADER */}

            <div className="mb-4">
                <div className="fw-bold fs-3 mb-1">
                    Executive Overview
                </div>

                <p className="text-muted mb-0">
                    Monitor your institute's centers, academic activity,
                    system users and records from one place.
                </p>
            </div>

            {/* ERROR MESSAGE */}

            {errorMessage && (
                <div className="alert alert-warning" role="alert">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    {errorMessage}
                </div>
            )}

            {/* ACCOUNT OVERVIEW */}

            <div className="row g-3 mb-4">

                {/* ACTIVE ACCOUNTS */}

                <div className="col-sm-6 col-xl-4">
                    <div
                        className="card border-0 shadow-sm h-100"
                        style={{
                            borderRadius: "16px",
                            background: "#111827",
                            color: "#FFFFFF",
                        }}
                    >
                        <div className="card-body p-4">
                            <div className="d-flex justify-content-between align-items-start">

                                <div>
                                    <div
                                        className="small mb-2"
                                        style={{ color: "#D1D5DB" }}
                                    >
                                        Active Accounts
                                    </div>

                                    <div className="display-6 fw-bold">
                                        {displayMetric(metrics.active_users)}
                                    </div>

                                    <small style={{ color: "#D1D5DB" }}>
                                        Enabled system accounts
                                    </small>
                                </div>

                                <div
                                    className="rounded-3 p-3"
                                    style={{ background: "#374151" }}
                                >
                                    <i className="bi bi-shield-check fs-4"></i>
                                </div>

                            </div>
                        </div>
                    </div>
                </div>

                {/* SUPER ADMIN ACCOUNTS */}

                <div className="col-sm-6 col-xl-4">
                    <div
                        className="card border-0 shadow-sm h-100"
                        style={{ borderRadius: "16px" }}
                    >
                        <div className="card-body p-4">

                            <div className="text-muted small mb-2">
                                Super Admin Accounts
                            </div>

                            <div className="display-6 fw-bold">
                                {displayMetric(metrics.super_admins)}
                            </div>

                            <small className="text-muted">
                                Administrative accounts
                            </small>

                        </div>
                    </div>
                </div>

                {/* REGISTERED CENTERS */}

                <div className="col-sm-6 col-xl-4">
                    <div
                        className="card border-0 shadow-sm h-100"
                        style={{ borderRadius: "16px" }}
                    >
                        <div className="card-body p-4">

                            <div className="text-muted small mb-2">
                                Registered Centers
                            </div>

                            <div className="display-6 fw-bold">
                                {displayMetric(metrics.total_centers)}
                            </div>

                            <small className="text-muted">
                                {loading
                                    ? "—"
                                    : `${metrics.active_centers ?? "—"} active centers`}
                            </small>

                        </div>
                    </div>
                </div>

            </div>

            {/* FINANCIAL OVERVIEW */}

            <div
                className="card border-0 shadow-sm mb-4"
                role="button"
                tabIndex={0}
                onClick={openFeeRecords}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") openFeeRecords(); }}
                style={{ borderRadius: "16px", cursor: "pointer" }}
            >
                <div className="card-body p-4">

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">

                        <div>
                            <div className="text-muted small mb-2">
                                Total Fee Collected
                            </div>

                            <div className="display-5 fw-bold text-success">
                                {loading
                                    ? "—"
                                    : formatCurrency(metrics.total_fee_collected)}
                            </div>

                            <small className="text-muted">
                                From successful payment records · Click to view payment details
                            </small>
                        </div>

                        <div
                            className="d-flex align-items-center justify-content-center rounded-3"
                            style={{
                                width: "60px",
                                height: "60px",
                                background: "#D1FAE5",
                                color: "#059669",
                            }}
                        >
                            <i className="bi bi-wallet2 fs-2"></i>
                        </div>

                    </div>

                    <hr />

                    <div className="row g-3">

                        <div className="col-6 col-md-4">
                            <small className="text-muted">
                                Total Fee Records
                            </small>
                            <div className="fw-bold fs-5">
                                {displayMetric(metrics.total_fee_records)}
                            </div>
                        </div>

                        <div className="col-6 col-md-4">
                            <small className="text-muted">
                                Successful Payments
                            </small>
                            <div className="fw-bold fs-5 text-success">
                                {displayMetric(metrics.successful_payments)}
                            </div>
                        </div>

                        <div className="col-6 col-md-4">
                            <small className="text-muted">
                                Pending Payments
                            </small>
                            <div className="fw-bold fs-5 text-warning">
                                {displayMetric(metrics.pending_payments)}
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            {/* INSTITUTE RECORDS HEADER */}

            <div className="d-flex justify-content-between align-items-center mb-3">

                <div>
                    <h5 className="fw-bold mb-1">
                        Institute Records
                    </h5>

                    <small className="text-muted">
                        Counts from your existing database
                    </small>
                </div>

                <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => navigate("/super-admin-users")}
                >
                    <i className="bi bi-people me-2"></i>
                    Manage Users
                </button>

            </div>

            {/* INSTITUTE STATISTICS CARDS */}

            <div className="row g-3 mb-4">

                {dashboardCards.map((card) => (
                    <div
                        className="col-6 col-md-4 col-xl-3"
                        key={card.key}
                    >
                        <div
                            className="card border-0 shadow-sm h-100"
                            style={{ borderRadius: "14px" }}
                        >
                            <div className="card-body p-3 p-lg-4">

                                <div className="d-flex justify-content-between align-items-start gap-2">

                                    <div className="flex-grow-1">

                                        <small className="text-muted">
                                            {card.label}
                                        </small>

                                        <div className="fs-3 fw-bold mt-2">
                                            {displayMetric(metrics[card.key])}
                                        </div>

                                        <small className="text-muted">
                                            {card.secondaryLabel}:{" "}
                                            {displayMetric(metrics[card.secondaryKey])}
                                        </small>

                                    </div>

                                    <div
                                        className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
                                        style={{
                                            width: "42px",
                                            height: "42px",
                                            color: card.color,
                                            backgroundColor: card.background,
                                        }}
                                    >
                                        <i
                                            className={`bi ${card.icon} fs-5`}
                                        ></i>
                                    </div>

                                </div>

                            </div>
                        </div>
                    </div>
                ))}

            </div>

            {/* ADDITIONAL EXAM AND RESULT DETAILS */}

            <div className="row g-3 mb-4">

                <div className="col-md-6">
                    <div className="card border-0 shadow-sm h-100"
                        style={{ borderRadius: "14px" }}
                    >
                        <div className="card-body p-4">
                            <h6 className="fw-bold mb-3">
                                <i className="bi bi-pencil-square me-2 text-primary"></i>
                                Exam Overview
                            </h6>

                            <div className="d-flex justify-content-between mb-2">
                                <span className="text-muted">Scheduled Exams</span>
                                <strong>{displayMetric(metrics.scheduled_exams)}</strong>
                            </div>

                            <div className="d-flex justify-content-between">
                                <span className="text-muted">Completed Exams</span>
                                <strong>{displayMetric(metrics.completed_exams)}</strong>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-6">
                    <div className="card border-0 shadow-sm h-100"
                        style={{ borderRadius: "14px" }}
                    >
                        <div className="card-body p-4">
                            <h6 className="fw-bold mb-3">
                                <i className="bi bi-bar-chart me-2 text-success"></i>
                                Result Overview
                            </h6>

                            <div className="d-flex justify-content-between mb-2">
                                <span className="text-muted">Passed Results</span>
                                <strong className="text-success">
                                    {displayMetric(metrics.passed_results)}
                                </strong>
                            </div>

                            <div className="d-flex justify-content-between">
                                <span className="text-muted">Failed Results</span>
                                <strong className="text-danger">
                                    {displayMetric(metrics.failed_results)}
                                </strong>
                            </div>
                        </div>
                    </div>
                </div>

            </div>

            {/* RECENTLY CREATED ACCOUNTS */}

            <div
                className="card border-0 shadow-sm"
                style={{ borderRadius: "16px" }}
            >
                <div className="card-body p-0">

                    <div className="d-flex justify-content-between align-items-center p-4">

                        <div>
                            <h5 className="fw-bold mb-1">
                                Recently Created Accounts
                            </h5>

                            <small className="text-muted">
                                Latest six system accounts
                            </small>
                        </div>

                        <button
                            type="button"
                            className="btn btn-outline-success btn-sm"
                            onClick={() => navigate("/super-admin-users")}
                        >
                            View All
                        </button>

                    </div>

                    <div className="table-responsive">

                        <table className="table align-middle mb-0">

                            <thead className="table-light">
                                <tr>
                                    <th className="px-4">Username</th>
                                    <th>Name</th>
                                    <th>Role</th>
                                    <th>Status</th>
                                    <th className="pe-4">Joined</th>
                                </tr>
                            </thead>

                            <tbody>

                                {!loading && recentUsers.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan="5"
                                            className="text-center p-4 text-muted"
                                        >
                                            {errorMessage
                                                ? "Unable to load account records."
                                                : "Recent account data is not available yet."
                                            }
                                        </td>
                                    </tr>
                                )}

                                {recentUsers.map((user) => (
                                    <tr key={user.id}>

                                        <td className="px-4 fw-semibold">
                                            {user.username}
                                        </td>

                                        <td>
                                            {[user.first_name, user.last_name]
                                                .filter(Boolean)
                                                .join(" ") || "—"}
                                        </td>

                                        <td>
                                            <span className="badge text-bg-light border">
                                                {user.role}
                                            </span>
                                        </td>

                                        <td>
                                            <span
                                                className={`badge ${
                                                    user.is_active
                                                        ? "text-bg-success"
                                                        : "text-bg-secondary"
                                                }`}
                                            >
                                                {user.is_active
                                                    ? "Active"
                                                    : "Inactive"}
                                            </span>
                                        </td>

                                        <td className="pe-4">
                                            {formatDate(user.date_joined)}
                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>

                    </div>

                    {loading && (
                        <div className="p-4 text-center text-muted">
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Loading live database records...
                        </div>
                    )}

                </div>
            </div>

            {showFeeRecords && (
                <div
                    role="presentation"
                    onClick={(event) => { if (event.target === event.currentTarget) setShowFeeRecords(false); }}
                    style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
                >
                    <div className="bg-white rounded-4 shadow-lg w-100" style={{ maxWidth: 1050, maxHeight: "88vh", overflow: "hidden" }}>
                        <div className="d-flex justify-content-between align-items-center p-4 border-bottom">
                            <div>
                                <h5 className="fw-bold mb-1">Successful Fee Payments</h5>
                                <div className="text-muted small">Total collected: <strong className="text-success">{formatCurrency(feeRecordsTotal ?? metrics.total_fee_collected)}</strong> · {feeRecords.length} records shown (latest 500)</div>
                            </div>
                            <button type="button" className="btn-close" aria-label="Close" onClick={() => setShowFeeRecords(false)} />
                        </div>
                        <div className="p-3 p-md-4" style={{ overflowY: "auto", maxHeight: "calc(88vh - 90px)" }}>
                            {feeRecordsLoading && <div className="text-center py-5 text-muted"><span className="spinner-border spinner-border-sm me-2" />Loading payment records...</div>}
                            {feeRecordsError && <div className="alert alert-danger">{feeRecordsError}</div>}
                            {!feeRecordsLoading && !feeRecordsError && feeRecords.length === 0 && <div className="text-center text-muted py-5">No successful fee payments found.</div>}
                            {!feeRecordsLoading && feeRecords.length > 0 && (
                                <div className="table-responsive">
                                    <table className="table table-hover align-middle">
                                        <thead className="table-light"><tr><th>Receipt</th><th>Student</th><th>Center</th><th>Course</th><th>Date</th><th>Mode</th><th className="text-end">Amount</th></tr></thead>
                                        <tbody>{feeRecords.map((fee) => (
                                            <tr key={fee.id}>
                                                <td className="small">{fee.receipt_number || `#${fee.id}`}</td>
                                                <td><div className="fw-semibold">{fee.student_name || "—"}</div><small className="text-muted">{fee.registration_number}</small></td>
                                                <td>{fee.center_name || "—"}</td><td>{fee.course_name || "—"}</td>
                                                <td>{formatDate(fee.payment_date)}</td><td>{fee.payment_mode || "—"}</td>
                                                <td className="text-end fw-semibold text-success">{formatCurrency(fee.amount)}</td>
                                            </tr>
                                        ))}</tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* FOOTER */}

            <div className="text-center text-muted small py-4">
                © {new Date().getFullYear()} Acharya Skill Mission ·
                Super Admin
            </div>

        </SuperAdminLayout>
    );
}
