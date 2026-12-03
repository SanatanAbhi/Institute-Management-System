import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CENTER_SIDEBAR_ITEMS } from "../constants/centerSidebarItems";
import "../styles/center-dashboard-sidebar.css";


function matchesTargetPath(targetPath, location) {
    if (!targetPath) return false;
    const [pathname, search] = targetPath.split("?");
    if (location.pathname !== pathname) return false;
    if (search) {
        return location.search === `?${search}`;
    }
    return true;
}

function isDirectItemActive(item, location) {
    if (Array.isArray(item.children) && item.children.length > 0) {
        const matchedChild = item.children.some((child) => matchesTargetPath(child.path, location));
        if (matchedChild) return false;
    }
    return matchesTargetPath(item.path, location);
}

function isParentActive(item, location) {
    if (!Array.isArray(item.children) || item.children.length === 0) return false;
    return item.children.some((child) => matchesTargetPath(child.path, location)) || location.pathname === item.path;
}

export default function CenterSidebar({
    centerName = "",
    centerCode = "",
    collapsed = false,
    onToggleCollapse,
    mobileOpen = false,
    onCloseMobile,
    onLogout,
    onSelectSection,
}) {
    const location = useLocation();
    const locationPathname = location.pathname;
    const locationSearch = location.search;
    const navigate = useNavigate();
    const [expandedMenus, setExpandedMenus] = useState({});

    useEffect(() => {
        setExpandedMenus((prev) => {
            const next = { ...prev };
            const currentLocation = { pathname: locationPathname, search: locationSearch };
            for (const item of CENTER_SIDEBAR_ITEMS) {
                if (Array.isArray(item.children) && isParentActive(item, currentLocation)) {
                    next[item.id] = true;
                }
            }
            return next;
        });
    }, [locationPathname, locationSearch]);

    const resolvedName = (centerName || "").trim() || "Center Portal";
    const resolvedCode = (centerCode || "").trim();

    function handleNavigate(targetPath, sectionId) {
        if (typeof onSelectSection === "function" && sectionId) {
            onSelectSection(sectionId);
        }
        if (typeof onCloseMobile === "function") {
            onCloseMobile();
        }
        if (targetPath && `${location.pathname}${location.search}` !== targetPath) {
            navigate(targetPath);
        }
    }

    function handleParentSelect(item) {
        const hasChildren = Array.isArray(item.children) && item.children.length > 0;
        if (hasChildren && !collapsed) {
            setExpandedMenus((prev) => ({
                ...prev,
                [item.id]: !prev[item.id],
            }));
        }
        handleNavigate(item.path, item.id);
    }

    function handleToggleSubmenu(event, itemId) {
        event.stopPropagation();
        if (collapsed) return;
        setExpandedMenus((prev) => ({
            ...prev,
            [itemId]: !prev[itemId],
        }));
    }

    return (
        <>
            {mobileOpen && (
                <div
                    className="center-sidebar-backdrop d-lg-none"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside
                className={`center-sidebar ${mobileOpen ? "mobile-open" : ""}`}
                aria-label="Center Dashboard Sidebar"
            >
                <div className="center-sidebar-header d-flex align-items-center justify-content-between gap-2">
                    <div className="d-flex align-items-center gap-2 min-width-0">
                        <div
                            className="center-sidebar-brand-badge"
                            title={collapsed ? `${resolvedName}${resolvedCode ? ` (${resolvedCode})` : ""}` : undefined}
                        >
                            <i className="bi bi-building fs-5" aria-hidden="true" />
                        </div>

                        {!collapsed && (
                            <div className="min-width-0">
                                <div className="center-sidebar-center-name text-truncate" title={resolvedName}>
                                    {resolvedName}
                                </div>
                                <div className="center-sidebar-center-code text-truncate">
                                    {resolvedCode ? `Code: ${resolvedCode}` : "Center Portal"}
                                </div>
                            </div>
                        )}
                    </div>

                    {typeof onToggleCollapse === "function" && (
                        <button
                            type="button"
                            className="center-sidebar-toggle-btn d-none d-lg-inline-flex"
                            onClick={onToggleCollapse}
                            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                        >
                            <i className={`bi ${collapsed ? "bi-chevron-right" : "bi-chevron-left"}`} aria-hidden="true" />
                        </button>
                    )}
                </div>

                <div className="center-sidebar-body">
                    {!collapsed && <div className="center-sidebar-section-label">Main Menu</div>}

                    <nav aria-label="Center Dashboard Navigation">
                        {CENTER_SIDEBAR_ITEMS.map((item) => {
                            const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                            const isActive = isDirectItemActive(item, location);
                            const isBranchActive = isParentActive(item, location);
                            const isExpanded = Boolean(expandedMenus[item.id]);

                            return (
                                <div key={item.id}>
                                    <button
                                        type="button"
                                        className={`center-sidebar-item ${isActive ? "active" : ""} ${isBranchActive ? "parent-active" : ""}`}
                                        onClick={() => handleParentSelect(item)}
                                        title={collapsed ? item.label : undefined}
                                        aria-label={item.label}
                                        aria-expanded={hasChildren && !collapsed ? isExpanded : undefined}
                                    >
                                        <span className="center-sidebar-item-main">
                                            <i className={`bi ${item.icon} center-sidebar-icon`} aria-hidden="true" />
                                            {!collapsed && <span className="center-sidebar-label">{item.label}</span>}
                                        </span>

                                        {hasChildren && !collapsed && (
                                            <span
                                                role="button"
                                                tabIndex={0}
                                                className="px-1"
                                                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.label}`}
                                                onClick={(e) => handleToggleSubmenu(e, item.id)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter" || e.key === " ") {
                                                        e.preventDefault();
                                                        handleToggleSubmenu(e, item.id);
                                                    }
                                                }}
                                            >
                                                <i className={`bi bi-chevron-right center-sidebar-caret ${isExpanded ? "expanded" : ""}`} aria-hidden="true" />
                                            </span>
                                        )}
                                    </button>

                                    {hasChildren && !collapsed && isExpanded && (
                                        <div className="center-sidebar-submenu">
                                            {item.children.map((child) => {
                                                const childActive = matchesTargetPath(child.path, location);
                                                return (
                                                    <button
                                                        key={child.id}
                                                        type="button"
                                                        className={`center-sidebar-subitem ${childActive ? "active" : ""}`}
                                                        onClick={() => handleNavigate(child.path, item.id)}
                                                    >
                                                        <i className={`bi ${child.icon}`} aria-hidden="true" />
                                                        <span className="center-sidebar-label">{child.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </nav>
                </div>

                <div className="center-sidebar-footer">
                    <button
                        type="button"
                        className="center-sidebar-logout"
                        onClick={onLogout}
                        title={collapsed ? "Logout" : undefined}
                        aria-label="Logout"
                    >
                        <i className="bi bi-box-arrow-right" aria-hidden="true" />
                        {!collapsed && <span>Logout</span>}
                    </button>
                </div>
            </aside>
        </>
    );
}
