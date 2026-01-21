import { Navigate, Route, Routes } from "react-router-dom";
import Login from "../pages/Login";
import Dashboard from "../pages/Dashboard";
import SettingsAccount from "../pages/SettingsAccount";
import SettingsExportHistory from "../pages/SettingsExportHistory";
import Universe from "../pages/Universe";
import DashboardLayout from "../components/DashboardLayout";

// Simple PrivateRoute wrapper
const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem("token");
  return token ? children : <Navigate to="/login" replace />;
};

// Safe function to get user object from localStorage
const getUser = () => {
  const raw = localStorage.getItem("user");
  if (!raw || raw === "undefined" || raw === "null") return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.warn("Failed to parse user from localStorage:", e);
    return null;
  }
};

export default function AppRoutes() {
  const user = getUser();

  return (
    <Routes>
      {/* Public login route */}
      <Route path="/login" element={<Login />} />

      {/* Protected routes wrapped by DashboardLayout */}
      <Route
        element={
          <PrivateRoute>
            <DashboardLayout user={user} />
          </PrivateRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/universe" element={<Universe />} />
        <Route path="/settings/account" element={<SettingsAccount />} />
        <Route path="/settings/exports" element={<SettingsExportHistory />} />
        {/* Fallback for unmatched routes inside protected area */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>

      {/* Fallback for all other unmatched routes */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
