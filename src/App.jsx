import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./routes/Login";
import AdminLayout from "./routes/admin/AdminLayout";
import Overview from "./routes/admin/Overview";
import Students from "./routes/admin/Students";
import Devices from "./routes/admin/Devices";
import StudyModes from "./routes/admin/StudyModes";
import AppsWeb from "./routes/admin/AppsWeb";
import Reports from "./routes/admin/Reports";
import Settings from "./routes/admin/Settings";
import StubPage from "./routes/admin/StubPage";

function RequireAuth({ children }) {
	const { isAuthenticated, status } = useAuth();
	if (status === "loading") return null;
	if (!isAuthenticated) return <Navigate to="/login" replace />;
	return children;
}

export default function App() {
	const { isAuthenticated } = useAuth();

	return (
		<Routes>
			<Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
			<Route
				path="/"
				element={
					<RequireAuth>
						<AdminLayout />
					</RequireAuth>
				}
			>
				<Route index element={<Overview />} />
				<Route path="students" element={<Students />} />
				<Route path="devices" element={<Devices />} />
				<Route path="study-modes" element={<StudyModes />} />
				<Route path="apps-web" element={<AppsWeb />} />
				<Route path="activity" element={<StubPage title="Activity" />} />
				<Route path="alerts" element={<StubPage title="Alerts" />} />
				<Route path="reports" element={<Reports />} />
				<Route path="settings" element={<Settings />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Route>
		</Routes>
	);
}
