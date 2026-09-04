import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./routes/Login";
import AdminLayout from "./routes/admin/AdminLayout";
import Overview from "./routes/admin/Overview";
import Students from "./routes/admin/Students";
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
				<Route path="devices" element={<StubPage title="Devices" />} />
				<Route path="study-modes" element={<StubPage title="Study Modes" />} />
				<Route path="apps-web" element={<StubPage title="Apps & Web" />} />
				<Route path="activity" element={<StubPage title="Activity" />} />
				<Route path="alerts" element={<StubPage title="Alerts" />} />
				<Route path="reports" element={<StubPage title="Reports" />} />
				<Route path="settings" element={<StubPage title="Settings" />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Route>
		</Routes>
	);
}
