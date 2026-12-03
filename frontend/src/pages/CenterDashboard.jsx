import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import CenterSidebar from "../components/CenterSidebar";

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

const STAT_CONFIG = [
    {
        key: "total_students",
        title: "Total Students",
        icon: "bi-people-fill",
        iconColor: "#2563EB",
        iconBackground: "#DBEAFE",
        description: "Registered at this center",
    },
    {
        key: "active_courses",
        title: "Active Courses",
        icon: "bi-book-fill",
        iconColor: "#16A34A",
        iconBackground: "#DCFCE7",
        description: "Available in ASM course catalogue",
    },
    {
        key: "active_batches",
        title: "Active Batches",
        icon: "bi-collection-fill",
        iconColor: "#9333EA",
        iconBackground: "#F3E8FF",
        description: "Currently running batches",
    },
    {
        key: "pending_fees",
        title: "Pending Fees",
        icon: "bi-currency-rupee",
        iconColor: "#EA580C",
        iconBackground: "#FFEDD5",
        description: "Outstanding admission balance",
        currency: true,
    },
];


const QUICK_ACTIONS = [
    { title: "New Admission", icon: "bi-person-plus", color: "#2563EB", background: "#DBEAFE", path: "/center-new-admission" },
    { title: "Confirmed Students", icon: "bi-people", color: "#16A34A", background: "#DCFCE7", path: "/center-students?confirmed=true" },
    { title: "Certificate Requests", icon: "bi-file-earmark-check", color: "#9333EA", background: "#F3E8FF", path: "/center-certificates" },
    { title: "Passed Students", icon: "bi-award", color: "#EA580C", background: "#FFEDD5", path: "/center-passed-students" },
    { title: "Download Certificate", icon: "bi-download", color: "#0D9488", background: "#CCFBF1", path: "/download-certificate" },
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
    const [dashboardSummary, setDashboardSummary] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const [summaryError, setSummaryError] = useState("");
    const [walletLoading, setWalletLoading] = useState(true);
    const [walletError, setWalletError] = useState("");
    const [recentActivities, setRecentActivities] = useState([]);
    const [activitiesLoading, setActivitiesLoading] = useState(true);
    const [activitiesError, setActivitiesError] = useState("");
    const [showAllActivities, setShowAllActivities] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function loadDashboardSummary() {
            try {
                setSummaryLoading(true);
                setSummaryError("");
                const response = await api.get("/centers/dashboard/summary/");
                if (!cancelled) setDashboardSummary(response.data);
            } catch (error) {
                if (!cancelled) {
                    setSummaryError(error.response?.data?.detail || "Unable to load dashboard statistics.");
                }
            } finally {
                if (!cancelled) setSummaryLoading(false);
            }
        }

        loadDashboardSummary();
        return () => { cancelled = true; };
    }, []);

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

    useEffect(() => {
        let cancelled = false;
        async function loadRecentActivities() {
            try {
                setActivitiesLoading(true);
                const response = await api.get("/centers/dashboard/recent-activity/");
                if (!cancelled) setRecentActivities(Array.isArray(response.data.activities) ? response.data.activities : []);
            } catch (error) {
                if (!cancelled) setActivitiesError(error.response?.data?.detail || "Unable to load recent activities.");
            } finally {
                if (!cancelled) setActivitiesLoading(false);
            }
        }
        loadRecentActivities();
        return () => { cancelled = true; };
    }, []);

    function formatActivityTime(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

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


    // =================================================
    // RENDER
    // =================================================

    return (
        <div className={`center-dashboard-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
            <CenterSidebar
                centerName={dashboardSummary?.center_name || ""}
                centerCode={dashboardSummary?.center_code || ""}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
                mobileOpen={mobileDrawerOpen}
                onCloseMobile={() => setMobileDrawerOpen(false)}
                onLogout={handleLogout}
                onSelectSection={(sectionId) => setActiveSection(sectionId)}
            />

            <main className="p-3 p-lg-4 center-dashboard-main">
                <div className="center-mobile-topbar d-lg-none">
                    <div className="d-flex align-items-center gap-2 min-width-0">
                        <button
                            type="button"
                            className="center-mobile-hamburger"
                            onClick={() => setMobileDrawerOpen(true)}
                            aria-label="Open sidebar menu"
                        >
                            <i className="bi bi-list" aria-hidden="true" />
                        </button>
                        <div className="min-width-0">
                            <div className="fw-bold text-truncate" style={{ fontSize: "0.95rem" }}>
                                {dashboardSummary?.center_name || "Center Dashboard"}
                            </div>
                            {dashboardSummary?.center_code && (
                                <small className="text-truncate d-block" style={{ color: "#94A3B8" }}>
                                    Code: {dashboardSummary.center_code}
                                </small>
                            )}
                        </div>
                    </div>
                </div>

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
                                            Certificate fee is deducted during student admission.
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
                                    Add funds to your Center wallet for student admissions.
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
                                Welcome{dashboardSummary?.center_name ? `, ${dashboardSummary.center_name}` : ""} 👋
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
                    {STAT_CONFIG.map((stat) => (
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
                                                {summaryLoading
                                                    ? "—"
                                                    : summaryError
                                                        ? "—"
                                                        : stat.currency
                                                            ? `₹${Number(dashboardSummary?.[stat.key] || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                                                            : Number(dashboardSummary?.[stat.key] || 0).toLocaleString("en-IN")}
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
                {summaryError && <div className="alert alert-warning py-2 mb-4">{summaryError}</div>}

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
                                            Live activity from students, admissions, fees, batches, attendance, exams, results and certificates
                                        </small>
                                    </div>

                                    <button
                                        type="button"
                                        className="btn btn-sm btn-light"
                                        onClick={() => setShowAllActivities(value => !value)}
                                        disabled={activitiesLoading || recentActivities.length === 0}
                                    >
                                        {showAllActivities ? "Show Less" : "View All"}
                                    </button>
                                </div>

                                {activitiesLoading && <div className="text-muted py-3"><span className="spinner-border spinner-border-sm me-2" />Loading recent activities...</div>}
                                {activitiesError && <div className="alert alert-warning py-2">{activitiesError}</div>}
                                {!activitiesLoading && !activitiesError && recentActivities.length === 0 && <p className="text-muted mb-0">No activity has been recorded yet.</p>}
                                {(showAllActivities ? recentActivities : recentActivities.slice(0, 6)).map((activity) => (
                                    <div
                                        key={activity.id}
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
                                            {formatActivityTime(activity.timestamp)}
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
                                                onClick={() => navigate(action.path)}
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
                        © 2026 Acharya Skill Mission · Center Portal
                    </small>
                </footer>
            </main>

            {/* =========================================
                MOBILE BOTTOM NAVIGATION
            ========================================= */}

            <nav
                className="d-lg-none fixed-bottom bg-white border-top shadow-sm"
                style={{ zIndex: 1030 }}
            >
                <div className="d-flex justify-content-around py-2">
                    {MENU_ITEMS.slice(0, 5).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className="btn border-0 d-flex flex-column align-items-center"
                            onClick={() => {
                                setMobileDrawerOpen(false);
                                handleNavigation(item.id);
                            }}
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