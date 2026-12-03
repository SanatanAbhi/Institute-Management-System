import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import SuperAdminLayout from "../router/SuperAdminLayout";
import CourseSubjectsManager from "../components/CourseSubjectsManager";

function errorText(error) {
    const data = error?.response?.data;
    if (!data) return "Unable to connect to the server.";
    if (typeof data === "string") return data;
    if (data.detail) return data.detail;
    return Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : String(value)}`).join(" | ");
}

export default function SuperAdminCourseSubjects() {
    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadCourses = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const response = await api.get("/courses/");
            const data = response.data;
            setCourses(Array.isArray(data) ? data : data?.results || []);
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadCourses(); }, [loadCourses]);

    const visibleCourses = courses.filter(course =>
        `${course.course_code} ${course.course_name} ${course.duration}`.toLowerCase().includes(search.trim().toLowerCase())
    );

    return (
        <SuperAdminLayout active="course-subjects">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div>
                    <h3 className="fw-bold mb-1">Course Subject Management</h3>
                    <p className="text-secondary mb-0">Configure the subject modules and marks used in Center certificate requests and marksheets.</p>
                </div>
                <button type="button" className="btn btn-outline-secondary" onClick={loadCourses} disabled={loading}>Refresh Courses</button>
            </div>
            <div className="alert alert-info">
                Select a course and add every subject/module with its maximum marks and minimum passing marks. Only active subjects appear in the Center request form.
            </div>
            {error && <div className="alert alert-danger">{error}</div>}
            <div className="card border-0 shadow-sm">
                <div className="card-body">
                    <div className="row align-items-end g-3 mb-3">
                        <div className="col-md-7">
                            <label className="form-label" htmlFor="course-subject-search">Search Course</label>
                            <input id="course-subject-search" className="form-control" placeholder="Search by course code, name or duration" value={search} onChange={event => setSearch(event.target.value)} />
                        </div>
                        <div className="col-md-5 text-md-end text-secondary small">{visibleCourses.length} course(s)</div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light"><tr><th>Course Code</th><th>Course Name</th><th>Duration</th><th>Status</th><th className="text-end">Subject Setup</th></tr></thead>
                            <tbody>
                                {loading ? <tr><td colSpan="5" className="text-center py-5">Loading courses…</td></tr> : visibleCourses.map(course => (
                                    <tr key={course.id}>
                                        <td className="fw-semibold">{course.course_code}</td><td>{course.course_name}</td><td>{course.duration}</td>
                                        <td><span className={`badge ${course.status === "ACTIVE" ? "text-bg-success" : "text-bg-secondary"}`}>{course.status}</span></td>
                                        <td className="text-end"><button type="button" className="btn btn-sm btn-success" onClick={() => { setSelectedCourse(course); window.setTimeout(() => document.getElementById("course-subject-manager")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); }}>Manage Subjects</button></td>
                                    </tr>
                                ))}
                                {!loading && visibleCourses.length === 0 && <tr><td colSpan="5" className="text-center text-secondary py-5">No matching courses found.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            {selectedCourse && <CourseSubjectsManager course={selectedCourse} onClose={() => setSelectedCourse(null)} />}
        </SuperAdminLayout>
    );
}
