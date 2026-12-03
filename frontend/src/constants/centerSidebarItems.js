export const CENTER_SIDEBAR_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "bi-grid", path: "/center-dashboard" },
    {
        id: "students",
        label: "Students",
        icon: "bi-people",
        path: "/center-students",
        children: [
            { id: "all-students", label: "All Students", icon: "bi-people", path: "/center-students" },
            { id: "confirmed-students", label: "Confirmed Students", icon: "bi-person-check", path: "/center-students?confirmed=true" },
            { id: "passed-students", label: "Passed Students", icon: "bi-award", path: "/center-passed-students" },
        ],
    },
    { id: "courses", label: "Courses", icon: "bi-book", path: "/center-courses" },
    { id: "batches", label: "Batches", icon: "bi-collection", path: "/center-batches" },
    {
        id: "admissions",
        label: "Admissions",
        icon: "bi-person-plus",
        path: "/center-admissions",
        children: [
            { id: "all-admissions", label: "All Admissions", icon: "bi-list-check", path: "/center-admissions" },
            { id: "new-admission", label: "New Admission", icon: "bi-plus-circle", path: "/center-new-admission" },
        ],
    },
    {
        id: "fees",
        label: "Fees",
        icon: "bi-currency-rupee",
        path: "/center-fees",
        children: [
            { id: "fee-records", label: "Fee Records", icon: "bi-currency-rupee", path: "/center-fees" },
            { id: "center-wallet", label: "Center Wallet", icon: "bi-wallet2", path: "/center-wallet" },
        ],
    },
    { id: "attendance", label: "Attendance", icon: "bi-calendar-check", path: "/center-attendance" },
    { id: "exams", label: "Exams", icon: "bi-pencil-square", path: "/center-exams" },
    { id: "results", label: "Results", icon: "bi-bar-chart", path: "/center-results" },
    { id: "certificates", label: "Certificates", icon: "bi-award", path: "/center-certificates" },
];
