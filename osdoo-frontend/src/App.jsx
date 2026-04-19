import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

/* Public */
import LandingPage from "./pages/HomePage";
import RestaurantsPage from "./pages/RestaurantsPage";
import PublicMenuPage from "./pages/PublicMenuPage";
import CheckoutPage from "./pages/CheckoutPage";
import TrackOrderPage from "./pages/TrackOrderPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import PaymentCancelPage from "./pages/PaymentCancelPage";
import StaticPage from "./pages/StaticPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

/* Owner Dashboard */
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardHomePage from "./pages/dashboard/DashboardHomePage";
import OrdersPage from "./pages/dashboard/OrdersPage";
import CustomersPage from "./pages/dashboard/CustomersPage";
import CustomerCampaignsPage from "./pages/dashboard/CustomerCampaignsPage";
import CategoriesPage from "./pages/dashboard/CategoriesPage";
import ItemsPage from "./pages/dashboard/ItemsPage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import SettingsPage from "./pages/dashboard/SettingsPage";
import PaymentSettingsPage from "./pages/dashboard/PaymentSettingsPage";
import ModifiersPage from "./pages/dashboard/ModifiersPage";
import QrPage from "./pages/dashboard/QrPage";
import PaymentsPage from "./pages/dashboard/PaymentsPage";

/* Admin */
import AdminHomePage from "./pages/dashboard/AdminHomePage";
import AdminAnalyticsPage from "./pages/dashboard/AdminAnalyticsPage";
import AdminRestaurantsPage from "./pages/dashboard/AdminRestaurantsPage";
import AdminPlatformSettingsPage from "./pages/dashboard/AdminPlatformSettingsPage";

/* Auth / Protection */
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/restaurants" element={<RestaurantsPage />} />
        <Route path="/menu/:slug" element={<PublicMenuPage />} />
        <Route path="/checkout/:slug" element={<CheckoutPage />} />
        <Route path="/track-order/:orderNumber" element={<TrackOrderPage />} />
        <Route path="/order-success/:slug" element={<OrderSuccessPage />} />
        <Route path="/payment-success" element={<OrderSuccessPage />} />
        <Route path="/payment-cancel" element={<PaymentCancelPage />} />
        <Route path="/payment-expiry" element={<PaymentCancelPage />} />
        <Route path="/payment-error" element={<PaymentCancelPage />} />
        <Route path="/about" element={<StaticPage />} />
        <Route path="/contact" element={<StaticPage />} />
        <Route path="/privacy" element={<StaticPage />} />
        <Route path="/terms" element={<StaticPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHomePage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customer-campaigns" element={<CustomerCampaignsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="payment-settings" element={<PaymentSettingsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="items" element={<ItemsPage />} />
          <Route path="modifiers" element={<ModifiersPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="qr" element={<QrPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminHomePage />} />
          <Route path="analytics" element={<AdminAnalyticsPage />} />
          <Route path="restaurants" element={<AdminRestaurantsPage />} />
          <Route path="platform-settings" element={<AdminPlatformSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
