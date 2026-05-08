import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

/* Public */
import LandingPage from "./pages/HomePage";
import RestaurantsPage from "./pages/RestaurantsPage";
import SearchPlaceholderPage from "./pages/SearchPlaceholderPage";
import PublicMenuPage from "./pages/PublicMenuPage";
import PublicShopPage from "./pages/public/PublicShopPage";
import GroceryCheckoutPage from "./pages/public/GroceryCheckoutPage";
import CheckoutPage from "./pages/CheckoutPage";
import TrackOrderPage from "./pages/TrackOrderPage";
import TrackLookupPage from "./pages/TrackLookupPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import PaymentCancelPage from "./pages/PaymentCancelPage";
import StaticPage from "./pages/StaticPage";
import LoginPage from "./pages/LoginPage";
import CustomerLoginPage from "./pages/CustomerLoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

/* Owner Dashboard */
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardHomePage from "./pages/dashboard/DashboardHomePage";
import OrdersPage from "./pages/dashboard/OrdersPage";
import CustomersPage from "./pages/dashboard/CustomersPage";
import CustomerCampaignsPage from "./pages/dashboard/CustomerCampaignsPage";
import StoriesPage from "./pages/dashboard/StoriesPage";
import CategoriesPage from "./pages/dashboard/CategoriesPage";
import BrandsPage from "./pages/dashboard/BrandsPage";
import ItemsPage from "./pages/dashboard/ItemsPage";
import StoreBannersPage from "./pages/dashboard/StoreBannersPage";
import StoreSectionsPage from "./pages/dashboard/StoreSectionsPage";
import MarketplacePromotionsPage from "./pages/dashboard/MarketplacePromotionsPage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import SettingsLayout from "./layouts/SettingsLayout";
import SettingsPage from "./pages/dashboard/SettingsPage";
import SettingsCurrencyPage from "./pages/dashboard/settings/SettingsCurrencyPage";
import SettingsPOSPage from "./pages/dashboard/settings/SettingsPOSPage";
import SettingsPaymentsPage from "./pages/dashboard/settings/SettingsPaymentsPage";
import SettingsPromotionsPage from "./pages/dashboard/settings/SettingsPromotionsPage";
import PaymentSettingsPage from "./pages/dashboard/PaymentSettingsPage";
import ModifiersPage from "./pages/dashboard/ModifiersPage";
import QrPage from "./pages/dashboard/QrPage";
import PaymentsPage from "./pages/dashboard/PaymentsPage";
import SubscriptionPage from "./pages/dashboard/SubscriptionPage";
import DriversPage from "./pages/dashboard/DriversPage";

import DriverLayout from "./layouts/DriverLayout";
import DriverOrdersPage from "./pages/driver/DriverOrdersPage";
import MaintenanceGate from "./components/MaintenanceGate";
import PosLayout from "./pos/PosLayout";

/* Admin */
import AdminHomePage from "./pages/dashboard/AdminHomePage";
import AdminAnalyticsPage from "./pages/dashboard/AdminAnalyticsPage";
import AdminRestaurantsPage from "./pages/dashboard/AdminRestaurantsPage";
import AdminStoresPage from "./pages/dashboard/AdminStoresPage";
import AdminPlatformSettingsPage from "./pages/dashboard/AdminPlatformSettingsPage";
import AdminMarketplaceCategoriesPage from "./pages/dashboard/AdminMarketplaceCategoriesPage";
import AdminPlansPage from "./pages/dashboard/AdminPlansPage";
import AdminPublicMarketplacePage from "./pages/dashboard/AdminPublicMarketplacePage";

/* Auth / Protection */
import ProtectedRoute from "./components/ProtectedRoute";
import AccountLayout from "./layouts/AccountLayout";
import AccountHubPage from "./pages/account/AccountHubPage";
import AccountProfilePage from "./pages/account/AccountProfilePage";
import AccountOrdersPage from "./pages/account/AccountOrdersPage";
import AccountAddressesPage from "./pages/account/AccountAddressesPage";
import CustomerRegisterPage from "./pages/CustomerRegisterPage";
import AccountUnderReviewPage from "./pages/AccountUnderReviewPage";
import MarketplaceCartPage from "./pages/MarketplaceCartPage";
import PublicNotFoundPage from "./pages/PublicNotFoundPage";

export default function App() {
  function withMaintenance(element, mode = "public") {
    return <MaintenanceGate mode={mode}>{element}</MaintenanceGate>;
  }

  return (
    <Router>
      <Routes>
        <Route path="/" element={withMaintenance(<LandingPage />)} />
        {/* /discover is the new canonical public marketplace route.
            /restaurants keeps working for full backward compatibility with
            existing links, QR codes, and third-party references.
            /resturents is a common typo and silently forwards to /discover. */}
        <Route path="/discover" element={withMaintenance(<RestaurantsPage />)} />
        <Route path="/cart" element={withMaintenance(<MarketplaceCartPage />)} />
        <Route path="/search" element={withMaintenance(<SearchPlaceholderPage />)} />
        <Route path="/restaurants" element={withMaintenance(<RestaurantsPage />)} />
        <Route
          path="/resturents"
          element={<Navigate to="/discover" replace />}
        />
        <Route path="/menu/:slug" element={withMaintenance(<PublicMenuPage />)} />
        <Route path="/shop/:slug" element={withMaintenance(<PublicShopPage />)} />
        <Route path="/shop/:slug/checkout" element={withMaintenance(<GroceryCheckoutPage />)} />
        <Route path="/checkout/:slug" element={withMaintenance(<CheckoutPage />)} />
        <Route path="/track" element={withMaintenance(<TrackLookupPage />)} />
        <Route path="/track-order/:orderNumber" element={withMaintenance(<TrackOrderPage />)} />
        <Route path="/order-success/:slug" element={withMaintenance(<OrderSuccessPage />)} />
        <Route path="/payment-success" element={withMaintenance(<OrderSuccessPage />)} />
        <Route path="/payment-cancel" element={withMaintenance(<PaymentCancelPage />)} />
        <Route path="/payment-expiry" element={withMaintenance(<PaymentCancelPage />)} />
        <Route path="/payment-error" element={withMaintenance(<PaymentCancelPage />)} />
        <Route path="/about" element={withMaintenance(<StaticPage />)} />
        <Route path="/contact" element={withMaintenance(<StaticPage />)} />
        <Route path="/privacy" element={withMaintenance(<StaticPage />)} />
        <Route path="/terms" element={withMaintenance(<StaticPage />)} />
        <Route path="/login/customer" element={withMaintenance(<CustomerLoginPage />)} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={withMaintenance(<RegisterPage />)} />
        <Route path="/register/customer" element={withMaintenance(<CustomerRegisterPage />)} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/account-under-review"
          element={<AccountUnderReviewPage />}
        />

        <Route path="/account" element={<AccountLayout />}>
          <Route index element={<AccountHubPage />} />
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["customer"]}
                unauthenticatedRedirect="/login/customer"
              >
                <Outlet />
              </ProtectedRoute>
            }
          >
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="orders" element={<AccountOrdersPage />} />
            <Route path="addresses" element={<AccountAddressesPage />} />
          </Route>
        </Route>

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHomePage />} />
          <Route path="pos" element={<Navigate to="/pos" replace />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="drivers" element={<DriversPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customer-campaigns" element={<CustomerCampaignsPage />} />
          <Route path="store-banners" element={<StoreBannersPage />} />
          <Route path="store-sections" element={<StoreSectionsPage />} />
          <Route path="marketplace-promotions" element={<MarketplacePromotionsPage />} />
          <Route path="stories" element={<StoriesPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="payment-settings" element={<PaymentSettingsPage />} />
          <Route path="subscription" element={<SubscriptionPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route
            path="marketplace-categories"
            element={<AdminMarketplaceCategoriesPage />}
          />
          <Route path="brands" element={<BrandsPage />} />
          <Route path="items" element={<ItemsPage />} />
          <Route path="modifiers" element={<ModifiersPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />

          {/* Settings — structured multi-section layout.
              /dashboard/settings resolves to Restaurant for backward
              compatibility with any existing links or bookmarks. */}
          <Route path="settings" element={<SettingsLayout />}>
            <Route index element={<Navigate to="restaurant" replace />} />
            <Route path="restaurant" element={<SettingsPage />} />
            <Route path="pos" element={<SettingsPOSPage />} />
            <Route path="currency" element={<SettingsCurrencyPage />} />
            <Route path="payments" element={<SettingsPaymentsPage />} />
            <Route path="promotions" element={<SettingsPromotionsPage />} />
          </Route>

          <Route path="qr" element={<QrPage />} />
        </Route>

        <Route
          path="/pos"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <PosLayout />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver"
          element={
            <ProtectedRoute allowedRoles={["driver"]}>
              <DriverLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DriverOrdersPage />} />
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
          <Route path="stores" element={<AdminStoresPage />} />
          <Route path="restaurants" element={<AdminRestaurantsPage />} />
          <Route
            path="marketplace-categories"
            element={<AdminMarketplaceCategoriesPage />}
          />
          <Route path="plans" element={<AdminPlansPage />} />
          <Route
            path="public-marketplace"
            element={<AdminPublicMarketplacePage />}
          />
          <Route path="platform-settings" element={<AdminPlatformSettingsPage />} />
        </Route>

        <Route path="*" element={withMaintenance(<PublicNotFoundPage />)} />
      </Routes>
    </Router>
  );
}
