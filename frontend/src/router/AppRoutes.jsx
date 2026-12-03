import { Routes, Route } from "react-router-dom";

import HomePage from "../pages/HomePage";
import StudentLogin from "../pages/StudentLogin";
import ResetPassword from "../pages/ResetPassword";
import CenterLogin from "../pages/CenterLogin";
import SuperAdminLogin from "../pages/SuperAdminLogin";

import ProtectedRoute from "../routes/ProtectedRoute";
import CenterModuleLayout from "./CenterModuleLayout";

import StudentDashboard from "../pages/StudentDashboard";
import CenterDashboard from "../pages/CenterDashboard";
import Centers from "../pages/Centers";
import CenterStudents from "../pages/CenterStudents";
import CenterAdmissions from "../pages/CenterAdmissions";
import CenterFees from "../pages/CenterFees";
import CenterAttendance from "../pages/CenterAttendance";
import CenterExams from "../pages/CenterExams";
import CenterResults from "../pages/CenterResults";
import CenterCertificates from "../pages/CenterCertificates";
import ApplyNow from "../pages/ApplyNow";
import SuperAdminDashboard from "../pages/SuperAdminDashboard";
import SuperAdminUsers from "../pages/SuperAdminUsers";
import SuperAdminCourses from "../pages/SuperAdminCourses";
import SuperAdminCourseSubjects from "../pages/SuperAdminCourseSubjects";
import SuperAdminBatches from "../pages/SuperAdminBatches";
import CenterCourses from "../pages/CenterCourses";
import CenterBatches from "../pages/CenterBatches";
import CenterWallet from "../pages/CenterWallet";
import SuperAdminPaymentConfigurations from "../pages/SuperAdminPaymentConfigurations";
import SuperAdminWalletRecharges from "../pages/SuperAdminWalletRecharges";
import SuperAdminFinancialSettings from "../pages/SuperAdminFinancialSettings";
import SuperAdminCertificates from "../pages/SuperAdminCertificates";
import SuperAdminApplications from "../pages/SuperAdminApplications";
import CenterNewAdmission from "../pages/CenterNewAdmission";
import CenterPassedStudents from "../pages/CenterPassedStudents";
import DownloadCertificate from "../pages/DownloadCertificate";

export default function AppRoutes() {
    return (
        <Routes>
            {/* Public routes */}
            <Route
                path="/"
                element={<HomePage />}
            />

            <Route
                path="/student-login"
                element={<StudentLogin />}
            />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route
                path="/center-login"
                element={<CenterLogin />}
            />

            <Route path="/apply-now" element={<ApplyNow />} />

            <Route path="/download-certificate" element={<DownloadCertificate />} />

            <Route
                path="/super-admin-login"
                element={<SuperAdminLogin />}
            />


            {/* Student */}
            <Route
                path="/student-dashboard"
                element={
                    <ProtectedRoute>
                        <StudentDashboard />
                    </ProtectedRoute>
                }
            />


            {/* Center dashboard */}
            <Route
                path="/center-dashboard"
                element={
                    <ProtectedRoute>
                        <CenterDashboard />
                    </ProtectedRoute>
                }
            />


            {/* Center modules with shared Back button */}
            <Route
                path="/center-students"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterStudents />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-passed-students"
                element={
                    <ProtectedRoute>
                        <CenterPassedStudents />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-new-admission"
                element={
                    <ProtectedRoute>
                        <CenterNewAdmission />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-admissions"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterAdmissions />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-fees"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterFees />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-wallet"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterWallet />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-attendance"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterAttendance />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-exams"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterExams />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-courses"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterCourses />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/center-batches"
                element={
                    <ProtectedRoute>
                        <CenterModuleLayout>
                            <CenterBatches />
                        </CenterModuleLayout>
                    </ProtectedRoute>
                }
            />

            {/* Results has its own Back button */}
            <Route
                path="/center-results"
                element={
                    <ProtectedRoute>
                        <CenterResults />
                    </ProtectedRoute>
                }
            />


            {/* Certificates has its own Back button */}
            <Route
                path="/center-certificates"
                element={
                    <ProtectedRoute>
                        <CenterCertificates />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/centers"
                element={
                    <ProtectedRoute>
                        <Centers />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/super-admin-dashboard"
                element={
                    <ProtectedRoute>
                        <SuperAdminDashboard />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-applications"
                element={
                    <ProtectedRoute>
                        <SuperAdminApplications />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-users"
                element={
                    <ProtectedRoute>
                        <SuperAdminUsers />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-courses"
                element={
                    <ProtectedRoute>
                        <SuperAdminCourses />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-course-subjects"
                element={
                    <ProtectedRoute>
                        <SuperAdminCourseSubjects />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-batches"
                element={
                    <ProtectedRoute>
                        <SuperAdminBatches />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/super-admin-payment-configurations"
                element={
                    <ProtectedRoute>
                        <SuperAdminPaymentConfigurations />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/super-admin-wallet-recharges"
                element={
                    <ProtectedRoute>
                        <SuperAdminWalletRecharges />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/super-admin-financial-settings"
                element={
                    <ProtectedRoute>
                        <SuperAdminFinancialSettings />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/super-admin-certificates"
                element={
                    <ProtectedRoute>
                        <SuperAdminCertificates />
                    </ProtectedRoute>
            }
            />

        </Routes>
    );
}