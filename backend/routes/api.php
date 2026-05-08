<?php
use App\Http\Controllers\Api\AdminController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PublicMenuController;
use App\Http\Controllers\Api\PublicOrderController;
use App\Http\Controllers\Api\PublicRestaurantsController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ItemController;
use App\Http\Controllers\Api\OptionController;
use App\Http\Controllers\Api\OptionGroupController;
use App\Http\Controllers\Api\RestaurantController;
use App\Http\Controllers\Api\PaymentMethodController;
use App\Http\Controllers\Api\StoryController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\PaymentTransactionController;
use App\Http\Controllers\Api\PaymentProofController;
use App\Http\Controllers\Api\PaymentSettingsController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\MarketplaceCategoryController;
use App\Http\Controllers\Api\PlatformSettingController;
use App\Http\Controllers\Api\BrandController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\StripeController;
use App\Http\Controllers\Api\StripeConnectController;
use App\Http\Controllers\Api\PosOrderController;
use App\Http\Controllers\Api\PosTableController;
use App\Http\Controllers\Api\PromoController;
use App\Http\Controllers\Api\PromoCodeController;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\DriverOrderController;
use App\Http\Controllers\Api\RestaurantDriverController;
use App\Http\Controllers\Api\BusinessBackupController;
use App\Http\Controllers\Api\AdminSystemManagementController;
use App\Http\Controllers\Api\BusinessDataController;
use App\Http\Controllers\Api\AdminReportController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\StoreBannerController;
use App\Http\Controllers\Api\MarketplacePromotionController;
use App\Http\Controllers\Api\StoreSectionController;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/register/customer', [AuthController::class, 'registerCustomer']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::get('/platform/settings', [PlatformSettingController::class, 'publicShow']);
Route::post('/checkout/callback', [CheckoutController::class, 'callback'])
    ->middleware('throttle:60,1');
Route::post('/stripe/webhook', [StripeController::class, 'webhook']);

Route::middleware('maintenance:public')->group(function () {
    Route::get('/public/restaurants', [PublicRestaurantsController::class, 'index']);
    Route::get('/public/plans', [PlanController::class, 'publicIndex']);
    Route::get('/public/menu/{slug}', [PublicMenuController::class, 'show']);
    Route::get('/public/marketplace-categories/{slug}', [MarketplaceCategoryController::class, 'publicIndex'])
        ->middleware('throttle:30,1');
    Route::get('/public/store-banners/{slug}', [StoreBannerController::class, 'publicIndex'])
        ->middleware('throttle:30,1');
    Route::get('/public/store/{slug}/sections', [StoreSectionController::class, 'publicIndex'])
        ->middleware('throttle:30,1');
    Route::get('/public/stories/{slug}', [StoryController::class, 'publicIndex']);

    Route::post('/public/orders/{slug}', [PublicOrderController::class, 'store'])
        ->middleware('throttle:10,1');

    // Grocery promo-code validation (public, rate-limited). Read-only:
    // does not mutate promo usage counters — see PromoController.
    Route::post('/promo/apply', [PromoController::class, 'apply'])
        ->middleware('throttle:20,1');

    Route::get('/public/orders/track/{orderNumber}', [PublicOrderController::class, 'track'])
        ->middleware('throttle:10,1');
    Route::get('/public/orders/lookup', [PublicOrderController::class, 'lookupByPhone'])
        ->middleware('throttle:10,1');

    Route::post('/public/orders/{orderNumber}/payment-proof', [PaymentProofController::class, 'submit'])
        ->middleware('throttle:10,1');

    Route::get('/checkout/return-status', [CheckoutController::class, 'returnStatus'])
        ->middleware('throttle:10,1');
    Route::post('/public/checkout/session', [CheckoutController::class, 'createSession'])
        ->middleware('throttle:10,1');

    Route::get('/public/items/{itemId}/option-groups', [OptionGroupController::class, 'itemGroups']);

    // Reviews — public read only.
    Route::get('/public/restaurants/{restaurant}/reviews', [ReviewController::class, 'index'])
        ->middleware('throttle:30,1');
    Route::post('/public/orders/{orderNumber}/review', [ReviewController::class, 'store'])
        ->middleware('throttle:5,1');
    Route::get('/restaurants/{id}/rating', [ReviewController::class, 'getRestaurantRating'])
        ->middleware('throttle:60,1');
});

/*
|--------------------------------------------------------------------------
| Protected Routes
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Reviews — authenticated write (requires login to post a review).
    Route::post('/reviews', [ReviewController::class, 'storeFromPayload'])
        ->middleware('throttle:10,1');

    Route::middleware(['maintenance:protected', 'driver', 'approved_business'])->prefix('driver')->group(function () {
        Route::get('/overview', [DriverOrderController::class, 'overview']);
        Route::get('/orders', [DriverOrderController::class, 'index']);
        Route::patch('/orders/{id}/status', [DriverOrderController::class, 'updateStatus']);
        Route::post('/orders/{id}/assignment/accept', [DriverOrderController::class, 'acceptAssignment']);
        Route::post('/orders/{id}/assignment/reject', [DriverOrderController::class, 'rejectAssignment']);
        Route::post('/orders/{id}/assignment/skip', [DriverOrderController::class, 'skipAssignment']);
        Route::patch('/location', [DriverOrderController::class, 'updateLocation']);
    });

    Route::middleware(['maintenance:protected', 'reject_driver_from_owner', 'approved_business'])->group(function () {
    Route::post('/orders/{id}/mark-paid', [OrderController::class, 'markPaid']);

    Route::prefix('account')->group(function () {
        Route::get('/profile', [AccountController::class, 'profile']);
        Route::patch('/profile', [AccountController::class, 'updateProfile']);
        Route::get('/orders', [AccountController::class, 'orders']);
        Route::get('/orders/{id}', [AccountController::class, 'orderShow']);
        Route::get('/addresses', [AccountController::class, 'addresses']);
    });

    Route::get('/addresses', [AddressController::class, 'index']);
    Route::post('/addresses', [AddressController::class, 'store']);
    Route::delete('/addresses/{id}', [AddressController::class, 'destroy']);

    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/summary', [AdminController::class, 'summary']);
        Route::get('/analytics', [AdminController::class, 'analytics']);
        Route::get('/reports', [AdminReportController::class, 'report']);
        Route::get('/backups', [AdminSystemManagementController::class, 'index']);
        Route::post('/backups/create', [AdminSystemManagementController::class, 'createBackup']);
        Route::post('/backups/restore/{id}', [AdminSystemManagementController::class, 'restoreBackup']);
        Route::post('/system/update', [AdminSystemManagementController::class, 'updateSystem']);
        Route::get('/platform-settings', [PlatformSettingController::class, 'show']);
        Route::put('/platform-settings', [PlatformSettingController::class, 'update']);
        Route::post('/platform-settings', [PlatformSettingController::class, 'update']);
        Route::get('/system-settings', [SystemSettingController::class, 'show']);
        Route::put('/system-settings', [SystemSettingController::class, 'update']);
        Route::get('/plans', [PlanController::class, 'index']);
        Route::post('/plans', [PlanController::class, 'store']);
        Route::put('/plans/{plan}', [PlanController::class, 'update']);
        Route::delete('/plans/{plan}', [PlanController::class, 'destroy']);
        Route::get('/restaurants', [AdminController::class, 'restaurants']);
        Route::get('/restaurants/{id}', [AdminController::class, 'showRestaurant']);
        Route::post('/restaurants', [AdminController::class, 'storeRestaurant']);
        Route::put('/restaurants/{id}', [AdminController::class, 'updateRestaurant']);
        Route::delete('/restaurants/{id}', [AdminController::class, 'destroyRestaurant']);
        Route::patch('/restaurants/{id}/toggle', [AdminController::class, 'toggleRestaurant']);
        Route::patch('/restaurants/{id}/approval', [AdminController::class, 'updateRestaurantApproval']);
        Route::patch('/restaurants/{id}/verify', [AdminController::class, 'verifyRestaurant']);
        Route::patch('/restaurants/{id}/plan', [AdminController::class, 'updateRestaurantPlan']);
        Route::patch('/restaurants/{id}/marketplace-flags', [AdminController::class, 'updateMarketplaceFlags']);
        Route::patch('/restaurants/{id}/feature-overrides', [AdminController::class, 'updateRestaurantFeatureOverrides']);
        Route::patch('/restaurants/{restaurantId}/store-banners/{bannerId}', [AdminController::class, 'updateRestaurantBannerStatus']);
        Route::patch('/restaurants/{restaurantId}/store-sections/{sectionId}', [AdminController::class, 'updateRestaurantSectionStatus']);
        Route::get('/marketplace-categories', [MarketplaceCategoryController::class, 'adminIndex']);
        Route::post('/marketplace-categories', [MarketplaceCategoryController::class, 'adminStore']);
        Route::put('/marketplace-categories/{id}', [MarketplaceCategoryController::class, 'adminUpdate']);
        Route::delete('/marketplace-categories/{id}', [MarketplaceCategoryController::class, 'adminDestroy']);
    });

    Route::post('/upload/image', [UploadController::class, 'image']);
    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);
    Route::middleware('owner')->get('/analytics/export', [DashboardController::class, 'export']);

    Route::get('/restaurant/me', [RestaurantController::class, 'me']);
    Route::get('/restaurant/qr-data', [RestaurantController::class, 'qrData']);
    Route::get('/restaurant/subscription', [SubscriptionController::class, 'current']);
    Route::get('/restaurant/plans', [PlanController::class, 'available']);
    Route::get('/restaurant/drivers', [RestaurantDriverController::class, 'index']);
    Route::post('/restaurant/drivers', [RestaurantDriverController::class, 'store']);
    Route::patch('/restaurant/drivers/{id}', [RestaurantDriverController::class, 'update']);
    Route::delete('/restaurant/drivers/{id}', [RestaurantDriverController::class, 'destroy']);
    Route::post('/restaurant/subscribe', [SubscriptionController::class, 'subscribe']);
    Route::post('/restaurant/subscription/cancel-auto-renew', [SubscriptionController::class, 'cancelAutoRenew']);
    Route::post('/stripe/create-checkout-session', [StripeController::class, 'createCheckoutSession']);
    Route::post('/restaurant/stripe/connect', [StripeConnectController::class, 'connect']);
    Route::get('/restaurant/stripe/onboarding-link', [StripeConnectController::class, 'onboardingLink']);
    Route::get('/restaurant/stripe/status', [StripeConnectController::class, 'status']);

    Route::get('/settings', [SettingController::class, 'show']);
    Route::post('/settings', [SettingController::class, 'store']);

    Route::middleware('owner')->prefix('business/backups')->group(function () {
        Route::get('/', [BusinessBackupController::class, 'index']);
        Route::post('/create', [BusinessBackupController::class, 'create']);
        Route::post('/restore/{id}', [BusinessBackupController::class, 'restore']);
        Route::post('/restore-upload', [BusinessBackupController::class, 'restoreUpload']);
        Route::get('/download/{id}', [BusinessBackupController::class, 'download']);
        Route::delete('/{id}', [BusinessBackupController::class, 'delete']);
    });
    Route::middleware('owner')->post('/business/system/update', [BusinessBackupController::class, 'updateSystem']);
    Route::middleware('owner')->prefix('business')->group(function () {
        Route::get('/export/items', [BusinessDataController::class, 'exportItems']);
        Route::get('/export/categories', [BusinessDataController::class, 'exportCategories']);
        Route::get('/export/customers', [BusinessDataController::class, 'exportCustomers']);
        Route::get('/export/settings', [BusinessDataController::class, 'exportSettings']);

        Route::post('/import/items', [BusinessDataController::class, 'importItems']);
        Route::post('/import/categories', [BusinessDataController::class, 'importCategories']);
        Route::post('/import/customers', [BusinessDataController::class, 'importCustomers']);
        Route::post('/import/settings', [BusinessDataController::class, 'importSettings']);

        Route::get('/reports', [BusinessDataController::class, 'report']);
    });

    Route::get('/payment-settings', [PaymentSettingsController::class, 'show']);
    Route::post('/payment-settings', [PaymentSettingsController::class, 'store']);

    Route::post('/checkout/session', [CheckoutController::class, 'createSession']);

    Route::get('/stories', [StoryController::class, 'index']);
    Route::post('/stories', [StoryController::class, 'store']);
    Route::delete('/stories/{id}', [StoryController::class, 'destroy']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::patch('/orders/{id}/status', [OrderController::class, 'updateStatus']);
    Route::patch('/orders/{id}/delivery-assignment', [OrderController::class, 'updateDeliveryAssignment']);

    Route::get('/payments', [PaymentTransactionController::class, 'index']);
    Route::get('/payments-export', [PaymentTransactionController::class, 'export']);
    Route::get('/payments/{id}', [PaymentTransactionController::class, 'show']);
    Route::post('/payments/{id}/verify', [PaymentTransactionController::class, 'verify']);
    Route::post('/payments/{id}/reject', [PaymentTransactionController::class, 'reject']);
    Route::post('/payments/{id}/refund', [PaymentTransactionController::class, 'refund']);
    Route::post('/payments/{id}/void', [PaymentTransactionController::class, 'void']);
    Route::post('/payments/{id}/retry', [PaymentTransactionController::class, 'retry']);

    Route::get('/customers', [CustomerController::class, 'index']);
    Route::post('/customers', [CustomerController::class, 'store']);
    Route::get('/campaigns/customers', [CustomerController::class, 'campaignIndex']);
    Route::get('/customers-export', [CustomerController::class, 'export']);
    Route::get('/campaigns/customers-export', [CustomerController::class, 'campaignExport']);
    Route::get('/customers/{id}', [CustomerController::class, 'show']);
    Route::put('/customers/{id}', [CustomerController::class, 'update']);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{id}', [CategoryController::class, 'update']);
    Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);

    Route::get('/brands', [BrandController::class, 'index']);
    Route::post('/brands', [BrandController::class, 'store']);
    Route::put('/brands/{id}', [BrandController::class, 'update']);
    Route::delete('/brands/{id}', [BrandController::class, 'destroy']);

    Route::middleware('owner')->group(function () {
        Route::get('/store-banners', [StoreBannerController::class, 'index']);
        Route::post('/store-banners', [StoreBannerController::class, 'store']);
        Route::put('/store-banners/{id}', [StoreBannerController::class, 'update']);
        Route::delete('/store-banners/{id}', [StoreBannerController::class, 'destroy']);

        Route::get('/store/sections', [StoreSectionController::class, 'index']);
        Route::post('/store/sections', [StoreSectionController::class, 'store']);
        Route::put('/store/sections/{id}', [StoreSectionController::class, 'update']);
        Route::delete('/store/sections/{id}', [StoreSectionController::class, 'destroy']);

        Route::get('/marketplace-promotions', [MarketplacePromotionController::class, 'index']);
        Route::post('/marketplace-promotions', [MarketplacePromotionController::class, 'store']);
        Route::put('/marketplace-promotions/{id}', [MarketplacePromotionController::class, 'update']);
        Route::delete('/marketplace-promotions/{id}', [MarketplacePromotionController::class, 'destroy']);
    });

    Route::get('/marketplace-categories', [MarketplaceCategoryController::class, 'index']);
    Route::middleware('owner')->post('/marketplace-categories', [MarketplaceCategoryController::class, 'store']);
    Route::middleware('owner')->put('/marketplace-categories/{id}', [MarketplaceCategoryController::class, 'update']);
    Route::middleware('owner')->delete('/marketplace-categories/{id}', [MarketplaceCategoryController::class, 'destroy']);

    Route::get('/items', [ItemController::class, 'index']);
    Route::post('/items', [ItemController::class, 'store']);
    Route::put('/items/{id}', [ItemController::class, 'update']);
    Route::delete('/items/{id}', [ItemController::class, 'destroy']);

    Route::get('/option-groups', [OptionGroupController::class, 'index']);
    Route::post('/option-groups', [OptionGroupController::class, 'store']);
    Route::get('/option-groups/{id}', [OptionGroupController::class, 'show']);
    Route::put('/option-groups/{id}', [OptionGroupController::class, 'update']);
    Route::delete('/option-groups/{id}', [OptionGroupController::class, 'destroy']);

    Route::post('/options', [OptionController::class, 'store']);
    Route::put('/options/{id}', [OptionController::class, 'update']);
    Route::delete('/options/{id}', [OptionController::class, 'destroy']);

    Route::post('/items/{itemId}/option-groups', [OptionGroupController::class, 'attachToItem']);
    Route::get('/items/{itemId}/option-groups', [OptionGroupController::class, 'itemGroups']);

    Route::get('/payment-methods', [PaymentMethodController::class, 'index']);
    Route::post('/payment-methods', [PaymentMethodController::class, 'store']);
    Route::put('/payment-methods/{id}', [PaymentMethodController::class, 'update']);
    Route::delete('/payment-methods/{id}', [PaymentMethodController::class, 'destroy']);

    // POS Phase 1 (Step 1) — owner-side POS order creation.
    // Feature-flag middleware will be added in a later step.
    Route::post('/pos/orders', [PosOrderController::class, 'store']);
    Route::get('/pos/tables', [PosTableController::class, 'indexTables']);
    Route::post('/pos/tables', [PosTableController::class, 'createTable']);
    Route::post('/pos/table-sessions', [PosTableController::class, 'saveSession']);
    Route::get('/pos/table-sessions/{id}', [PosTableController::class, 'showSession']);
    Route::post('/pos/table-sessions/{id}/pay', [PosTableController::class, 'paySession']);
    Route::patch('/pos/table-sessions/{id}/cancel', [PosTableController::class, 'cancelSession']);

    // Promo Codes — owner dashboard CRUD (restaurant-scoped).
    Route::get('/promo-codes', [PromoCodeController::class, 'index']);
    Route::post('/promo-codes', [PromoCodeController::class, 'store']);
    Route::get('/promo-codes/{id}', [PromoCodeController::class, 'show']);
    Route::put('/promo-codes/{id}', [PromoCodeController::class, 'update']);
    Route::patch('/promo-codes/{id}/toggle', [PromoCodeController::class, 'toggle']);
    Route::delete('/promo-codes/{id}', [PromoCodeController::class, 'destroy']);
    });
});
