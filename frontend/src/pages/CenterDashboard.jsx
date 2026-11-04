import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

// =====================================================
// CONSTANTS
// =====================================================

const COLORS = {
    background: "#F8FAFC",
    white: "#FFFFFF",
    text: "#1F2937",
    muted: "#6B7280",
    border: "#E5E7EB",
    green: "#16A34A",
    lightGreen: "#F0FDF4",
    greenBorder: "#DCFCE7",
    walletBackground: "#15FFA0",
    walletText: "#123B2A",
};

const SECTION_ROUTES = {
    students: "/center-students",
    courses: "/center-courses",
    batches: "/center-batches",
    admissions: "/center-admissions",
    fees: "/center-fees",
    attendance: "/center-attendance",
    exams: "/center-exams",
    results: "/center-results",
    certificates: "/center-certificates",
};

const MENU_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "bi-grid" },
    { id: "students", label: "Students", icon: "bi-people" },
    { id: "courses", label: "Courses", icon: "bi-book" },
    { id: "batches", label: "Batches", icon: "bi-collection" },
    { id: "admissions", label: "Admissions", icon: "bi-person-plus" },
    { id: "fees", label: "Fees", icon: "bi-currency-rupee" },
    { id: "attendance", label: "Attendance", icon: "bi-calendar-check" },
    { id: "exams", label: "Exams", icon: "bi-pencil-square" },
    { id: "results", label: "Results", icon: "bi-bar-chart" },
    { id: "certificates", label: "Certificates", icon: "bi-award" },
];

const STATS = [
    {
        title: "Total Students",
        value: "120",
        icon: "bi-people-fill",
        iconColor: "#2563EB",
        iconBackground: "#DBEAFE",
        description: "Registered students",
    },
    {
        title: "Active Courses",
        value: "8",
        icon: "bi-book-fill",
        iconColor: "#16A34A",
        iconBackground: "#DCFCE7",
        description: "Currently running",
    },
    {
        title: "Active Batches",
        value: "12",
        icon: "bi-collection-fill",
        iconColor: "#9333EA",
        iconBackground: "#F3E8FF",
        description: "Running batches",
    },
    {
        title: "Pending Fees",
        value: "₹45,000",
        icon: "bi-currency-rupee",
        iconColor: "#EA580C",
        iconBackground: "#FFEDD5",
        description: "To be collected",
    },
];

const ACTIVITIES = [
    {
        icon: "bi-person-plus-fill",
        title: "New student registered",
        description: "Rahul Kumar joined Python Full Stack",
        time: "10 minutes ago",
        iconColor: "#2563EB",
        background: "#DBEAFE",
    },
    {
        icon: "bi-cash-stack",
        title: "Fee payment received",
        description: "₹10,000 received from Priya Sharma",
        time: "1 hour ago",
        iconColor: "#16A34A",
        background: "#DCFCE7",
    },
    {
        icon: "bi-collection-fill",
        title: "New batch created",
        description: "Python Full Stack - Batch 12",
        time: "3 hours ago",
        iconColor: "#9333EA",
        background: "#F3E8FF",
    },
    {
        icon: "bi-calendar-check-fill",
        title: "Attendance updated",
        description: "Python Full Stack attendance marked",
        time: "Today",
        iconColor: "#EA580C",
        background: "#FFEDD5",
    },
];

const QUICK_ACTIONS = [
    {
        title: "Add Student",
        icon: "bi-person-plus",
        color: "#2563EB",
        background: "#DBEAFE",
        section: "students",
    },
    {
        title: "View Courses",
        icon: "bi-book",
        color: "#16A34A",
        background: "#DCFCE7",
        section: "courses",
    },
    {
        title: "View Batches",
        icon: "bi-collection",
        color: "#9333EA",
        background: "#F3E8FF",
        section: "batches",
    },
    {
        title: "Collect Fee",
        icon: "bi-currency-rupee",
        color: "#EA580C",
        background: "#FFEDD5",
        section: "fees",
    },
];

const WALLET_ERROR_MESSAGE =
    "Unable to load wallet balance. Please try again.";

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function CenterDashboard() {
    const navigate = useNavigate();

    const [activeSection, setActiveSection] = useState("dashboard");
    const [walletBalance, setWalletBalance] = useState(null);
    const [walletLoading, setWalletLoading] = useState(true);
    const [walletError, setWalletError] = useState("");

    // -------------------------------------------------
    // WALLET
    // -------------------------------------------------

    const fetchWalletBalance = useCallback(async () => {
        try {
            setWalletLoading(true);
            setWalletError("");

            const response = await api.get("/centers/wallet/");

            setWalletBalance(response.data.balance);
        } catch {
            setWalletError(WALLET_ERROR_MESSAGE);
        } finally {
            setWalletLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadWallet() {
            try {
                const response = await api.get("/centers/wallet/");

                if (!cancelled) {
                    setWalletBalance(response.data.balance);
                    setWalletError("");
                }
            } catch {
                if (!cancelled) {
                    setWalletError(WALLET_ERROR_MESSAGE);
                }
            } finally {
                if (!cancelled) {
                    setWalletLoading(false);
                }
            }
        }

        loadWallet();

        return () => {
            cancelled = true;
        };
    }, []);

    const formattedWalletBalance =
        walletBalance !== null && walletBalance !== undefined
            ? `₹${Number(walletBalance).toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
              })}`
            : "Unavailable";

    // -------------------------------------------------
    // NAVIGATION AND AUTHENTICATION
    // -------------------------------------------------

    function handleNavigation(section) {
        if (section === "dashboard") {
            setActiveSection("dashboard");
            return;
        }

        const route = SECTION_ROUTES[section];

        if (route) {
            navigate(route);
        }
    }

    function handleLogout() {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");

        navigate("/center-login", { replace: true });
    }

    // -------------------------------------------------
    // REUSABLE UI HELPERS
    // -------------------------------------------------

    function renderIcon(icon, className = "") {
        return <i className={`bi ${icon} ${className}`.trim()} />;
    }

    function renderNavigationItem(item) {
        const isActive = activeSection === item.id;

        return (
            <button
                key={item.id}
                type="button"
                className="btn w-100 text-start mb-1"
                onClick={() => handleNavigation(item.id)}
                style={{
                    backgroundColor: isActive
                        ? COLORS.lightGreen
                        : "transparent",
                    color: isActive ? COLORS.green : "#4B5563",
                    border: isActive
                        ? `1px solid ${COLORS.greenBorder}`
                        : "1px solid transparent",
                    borderRadius: "10px",
                    padding: "10px 14px",
                }}
            >
                {renderIcon(item.icon, "me-3")}

                <span className="fw-medium">{item.label}</span>
            </button>
        );
    }

    // =================================================
    // RENDER
    // =================================================

    return (
        <div
            className="min-vh-100"
            style={{ backgroundColor: COLORS.background }}
        >
            {/* =========================================
                DESKTOP SIDEBAR
            ========================================= */}

            <aside
                className="d-none d-lg-flex flex-column position-fixed top-0 start-0 h-100"
                style={{
                    width: "260px",
                    backgroundColor: COLORS.white,
                    borderRight: `1px solid ${COLORS.border}`,
                    zIndex: 1000,
                }}
            >
                {/* Logo */}

                <div
                    className="px-4 py-4"
                    style={{
                        borderBottom: `1px solid ${COLORS.border}`,
                    }}
                >
                    <div className="d-flex align-items-center">
                        <div
                            className="d-flex align-items-center justify-content-center rounded-3 me-3"
                            style={{
                                width: "45px",
                                height: "45px",
                                backgroundColor: COLORS.greenBorder,
                            }}
                        >
                            {renderIcon(
                                "bi-building",
                                "fs-4"
                            ) && (
                                <i
                                    className="bi bi-building fs-4"
                                    style={{ color: COLORS.green }}
                                />
                            )}
                        </div>

                        <div>
                            <h5 className="fw-bold mb-0" style={{ color: COLORS.text }}>
                                IMS
                            </h5>
                            <small className="text-muted">Center Portal</small>
                        </div>
                    </div>
                </div>

                {/* Navigation */}

                <div className="p-3 flex-grow-1">
                    <small
                        className="text-uppercase fw-semibold px-3"
                        style={{ color: "#9CA3AF", fontSize: "11px" }}
                    >
                        Main Menu
                    </small>

                    <div className="mt-2">
                        {MENU_ITEMS.map(renderNavigationItem)}
                    </div>
                </div>

                {/* Logout */}

                <div
                    className="p-3"
                    style={{ borderTop: `1px solid ${COLORS.border}` }}
                >
                    <button
                        type="button"
                        className="btn btn-light w-100 text-start text-danger"
                        onClick={handleLogout}
                    >
                        {renderIcon("bi-box-arrow-right", "me-3")}
                        Logout
                    </button>
                </div>
            </aside>

            {/* =========================================
                MAIN CONTENT
            ========================================= */}

            <main
                className="p-3 p-lg-4"
                style={{ marginLeft: "260px" }}
            >
                {/* Header */}

                <header className="d-flex justify-content-between align-items-center mb-4">
                    <div>
                        <h3
                            className="fw-bold mb-1"
                            style={{ color: COLORS.text }}
                        >
                            Center Dashboard
                        </h3>

                        <p className="text-muted mb-0">
                            Welcome back! Here's what's happening at your center.
                        </p>
                    </div>

                    <div className="d-flex align-items-center">
                        <button
                            type="button"
                            className="btn btn-light me-2"
                            title="Notifications"
                        >
                            {renderIcon("bi-bell")}
                        </button>

                        <div
                            className="d-flex align-items-center justify-content-center rounded-circle"
                            style={{
                                width: "42px",
                                height: "42px",
                                backgroundColor: COLORS.greenBorder,
                                color: COLORS.green,
                            }}
                        >
                            {renderIcon("bi-person-fill")}
                        </div>
                    </div>
                </header>

                {/* =====================================
                    WALLET BALANCE AND RECHARGE
                ===================================== */}

                <div className="row g-3 mb-4">
                    {/* Wallet Balance Card */}

                    <div className="col-md-6">
                        <div
                            className="card border-0 shadow-sm rounded-4 h-100"
                            style={{
                                background: "linear-gradient(135deg, #166534, #15803D)",
                                color: "#FFFFFF",
                            }}
                        >
                            <div className="card-body p-4">
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <p className="mb-2">
                                            Available Wallet Balance
                                        </p>

                                        <h2 className="fw-bold mb-2">
                                            {walletLoading
                                                ? "Loading..."
                                                : formattedWalletBalance}
                                        </h2>

                                        {walletError && (
                                            <small className="d-block mb-2">
                                                {walletError}
                                            </small>
                                        )}

                                        <small>
                                            Used for eligible purchases in IMS
                                        </small>
                                    </div>

                                    <div
                                        className="rounded-3 d-flex align-items-center justify-content-center"
                                        style={{
                                            width: "60px",
                                            height: "60px",
                                            backgroundColor:
                                                "rgba(255,255,255,0.35)",
                                        }}
                                    >
                                        {renderIcon("bi-wallet2", "fs-2")}
                                    </div>
                                </div>

                                {walletError && (
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-light mt-3"
                                        onClick={fetchWalletBalance}
                                        disabled={walletLoading}
                                    >
                                        {renderIcon(
                                            "bi-arrow-clockwise",
                                            "me-1"
                                        )}
                                        {walletLoading ? "Loading..." : "Retry"}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Wallet Recharge Card */}

                    <div className="col-md-6">
                        <div className="card border-0 shadow-sm rounded-4 h-100">
                            <div className="card-body p-4 d-flex flex-column justify-content-center align-items-start">
                                <div
                                    className="d-flex align-items-center justify-content-center rounded-3 mb-3"
                                    style={{
                                        width: "52px",
                                        height: "52px",
                                        backgroundColor: "#DBEAFE",
                                        color: "#1D4ED8",
                                    }}
                                >
                                    {renderIcon("bi-credit-card", "fs-3")}
                                </div>

                                <h5 className="fw-bold mb-2">
                                    Recharge Wallet
                                </h5>

                                <p className="text-muted mb-3">
                                    Add funds to your Center wallet for eligible
                                    IMS purchases.
                                </p>

                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() => navigate("/center-wallet")}
                                >
                                    {renderIcon("bi-plus-circle", "me-2")}
                                    Recharge Now
                                </button>

                                <small className="text-muted mt-2">
                                    Payment gateway setup is pending.
                                </small>
                            </div>
                        </div>
                    </div>
                </div>

                {/* =====================================
                    BACK TO DASHBOARD
                ===================================== */}

                {activeSection !== "dashboard" && (
                    <div className="mb-4">
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setActiveSection("dashboard")}
                        >
                            {renderIcon("bi-arrow-left", "me-2")}
                            Back to Dashboard
                        </button>
                    </div>
                )}

                {/* =====================================
                    WELCOME BANNER
                ===================================== */}

                <section
                    className="rounded-4 p-4 p-md-5 mb-4"
                    style={{
                        backgroundColor: COLORS.lightGreen,
                        border: `1px solid ${COLORS.greenBorder}`,
                    }}
                >
                    <div className="row align-items-center">
                        <div className="col-md-8">
                            <span
                                className="badge rounded-pill mb-3"
                                style={{
                                    backgroundColor: COLORS.greenBorder,
                                    color: "#15803D",
                                }}
                            >
                                Center Portal
                            </span>

                            <h2
                                className="fw-bold mb-2"
                                style={{ color: COLORS.text }}
                            >
                                Welcome to your Center Dashboard 👋
                            </h2>

                            <p
                                className="mb-0"
                                style={{ color: "#4B5563" }}
                            >
                                Manage students, courses, batches, admissions,
                                fees and academic activities from one place.
                            </p>
                        </div>

                        <div className="col-md-4 text-md-end mt-4 mt-md-0">
                            <div
                                className="d-inline-flex align-items-center justify-content-center rounded-circle"
                                style={{
                                    width: "110px",
                                    height: "110px",
                                    backgroundColor: COLORS.greenBorder,
                                }}
                            >
                                <i
                                    className="bi bi-building"
                                    style={{
                                        fontSize: "50px",
                                        color: COLORS.green,
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* =====================================
                    STATISTICS CARDS
                ===================================== */}

                <section className="row g-4 mb-4">
                    {STATS.map((stat) => (
                        <div
                            className="col-sm-6 col-xl-3"
                            key={stat.title}
                        >
                            <div className="card border-0 shadow-sm h-100 rounded-4">
                                <div className="card-body p-4">
                                    <div className="d-flex justify-content-between align-items-start">
                                        <div>
                                            <p
                                                className="text-muted mb-2"
                                                style={{ fontSize: "14px" }}
                                            >
                                                {stat.title}
                                            </p>

                                            <h3
                                                className="fw-bold mb-1"
                                                style={{ color: COLORS.text }}
                                            >
                                                {stat.value}
                                            </h3>

                                            <small className="text-muted">
                                                {stat.description}
                                            </small>
                                        </div>

                                        <div
                                            className="d-flex align-items-center justify-content-center rounded-3"
                                            style={{
                                                width: "48px",
                                                height: "48px",
                                                backgroundColor:
                                                    stat.iconBackground,
                                                color: stat.iconColor,
                                            }}
                                        >
                                            {renderIcon(stat.icon, "fs-5")}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </section>

                {/* =====================================
                    RECENT ACTIVITIES AND QUICK ACTIONS
                ===================================== */}

                <section className="row g-4">
                    {/* Recent Activities */}

                    <div className="col-lg-7">
                        <div className="card border-0 shadow-sm rounded-4 h-100">
                            <div className="card-body p-4">
                                <div className="d-flex justify-content-between align-items-center mb-4">
                                    <div>
                                        <h5
                                            className="fw-bold mb-1"
                                            style={{ color: COLORS.text }}
                                        >
                                            Recent Activities
                                        </h5>

                                        <small className="text-muted">
                                            Latest activities from your center
                                        </small>
                                    </div>

                                    <button
                                        type="button"
                                        className="btn btn-sm btn-light"
                                    >
                                        View All
                                    </button>
                                </div>

                                {ACTIVITIES.map((activity) => (
                                    <div
                                        key={activity.title}
                                        className="d-flex align-items-center mb-4"
                                    >
                                        <div
                                            className="d-flex align-items-center justify-content-center rounded-3 me-3 flex-shrink-0"
                                            style={{
                                                width: "44px",
                                                height: "44px",
                                                backgroundColor:
                                                    activity.background,
                                                color: activity.iconColor,
                                            }}
                                        >
                                            {renderIcon(activity.icon)}
                                        </div>

                                        <div className="flex-grow-1">
                                            <h6
                                                className="fw-semibold mb-1"
                                                style={{ color: COLORS.text }}
                                            >
                                                {activity.title}
                                            </h6>

                                            <p
                                                className="text-muted mb-0"
                                                style={{ fontSize: "13px" }}
                                            >
                                                {activity.description}
                                            </p>
                                        </div>

                                        <small
                                            className="text-muted ms-2"
                                            style={{ whiteSpace: "nowrap" }}
                                        >
                                            {activity.time}
                                        </small>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Quick Actions */}

                    <div className="col-lg-5">
                        <div className="card border-0 shadow-sm rounded-4 h-100">
                            <div className="card-body p-4">
                                <div className="mb-4">
                                    <h5
                                        className="fw-bold mb-1"
                                        style={{ color: COLORS.text }}
                                    >
                                        Quick Actions
                                    </h5>

                                    <small className="text-muted">
                                        Frequently used actions
                                    </small>
                                </div>

                                <div className="row g-3">
                                    {QUICK_ACTIONS.map((action) => (
                                        <div
                                            className="col-6"
                                            key={action.title}
                                        >
                                            <button
                                                type="button"
                                                className="btn w-100 text-start p-3"
                                                onClick={() =>
                                                    handleNavigation(
                                                        action.section
                                                    )
                                                }
                                                style={{
                                                    backgroundColor:
                                                        COLORS.white,
                                                    border: `1px solid ${COLORS.border}`,
                                                    borderRadius: "12px",
                                                }}
                                            >
                                                <div
                                                    className="d-flex align-items-center justify-content-center rounded-3 mb-3"
                                                    style={{
                                                        width: "42px",
                                                        height: "42px",
                                                        backgroundColor:
                                                            action.background,
                                                        color: action.color,
                                                    }}
                                                >
                                                    {renderIcon(action.icon)}
                                                </div>

                                                <span
                                                    className="fw-semibold"
                                                    style={{
                                                        color: "#374151",
                                                        fontSize: "14px",
                                                    }}
                                                >
                                                    {action.title}
                                                </span>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* =====================================
                    FOOTER
                ===================================== */}

                <footer className="text-center py-4 mt-4">
                    <small className="text-muted">
                        © 2026 Institute Management System · Center Portal
                    </small>
                </footer>
            </main>

            {/* =========================================
                MOBILE BOTTOM NAVIGATION
            ========================================= */}

            <nav
                className="d-lg-none fixed-bottom bg-white border-top shadow-sm"
                style={{ zIndex: 1000 }}
            >
                <div className="d-flex justify-content-around py-2">
                    {MENU_ITEMS.slice(0, 5).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className="btn border-0 d-flex flex-column align-items-center"
                            onClick={() => handleNavigation(item.id)}
                            style={{
                                color:
                                    activeSection === item.id
                                        ? COLORS.green
                                        : COLORS.muted,
                            }}
                        >
                            {renderIcon(item.icon, "mb-1")}

                            <small style={{ fontSize: "10px" }}>
                                {item.label}
                            </small>
                        </button>
                    ))}
                </div>
            </nav>
        </div>
    );
}