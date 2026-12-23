import { createBrowserRouter, Navigate } from "react-router-dom";
import Layout from "./Layout";
import AuthGuard from "@/features/auth/AuthGuard";
import Login from "@/features/auth/Login";
import ChangePassword from "@/features/auth/ChangePassword";
import Dashboard from "@/features/dashboard/Dashboard";
import Transactions from "@/features/transactions/Transactions";
import Alarms from "@/features/alarms/Alarms";
import Reports from "@/features/reports/Reports";
import Imports from "@/features/imports/Imports";
import Sites from "@/features/master-data/Sites";
import Bays from "@/features/master-data/Bays";
import Devices from "@/features/master-data/Devices";
import Users from "@/features/auth/Users";
import AuditLogs from "@/features/backup/AuditLogs";
import Settings from "@/features/backup/Settings";
import LicensePage from "@/features/license/LicensePage";

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    path: "/change-password",
    element: (
      <AuthGuard>
        <ChangePassword />
      </AuthGuard>
    ),
  },
  {
    path: "/",
    element: (
      <AuthGuard>
        <Layout />
      </AuthGuard>
    ),
    children: [
      { index: true, element: <Dashboard /> },
      { path: "transactions", element: <Transactions /> },
      { path: "alarms", element: <Alarms /> },
      { path: "reports", element: <Reports /> },
      { path: "imports", element: <Imports /> },
      { path: "sites", element: <Sites /> },
      { path: "bays", element: <Bays /> },
      { path: "devices", element: <Devices /> },
      { path: "users", element: <Users /> },
      { path: "audit-logs", element: <AuditLogs /> },
      { path: "settings", element: <Settings /> },
      { path: "license", element: <LicensePage /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
