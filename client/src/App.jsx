import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Kitchen from "./pages/Kitchen";
import Menu from "./pages/Menu";
import Admin from "./pages/Admin";
import Tables from "./pages/Tables";
import Sales from "./pages/Sales";
import Dashboard from "./pages/Dashboard";
import AdminLayout from "./components/AdminLayout";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/kitchen" element={<Kitchen />} />
      <Route path="/menu/:slug/table/:tableNumber" element={<Menu />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="menu" element={<Admin />} />
        <Route path="tables" element={<Tables />} />
        <Route path="sales" element={<Sales />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}