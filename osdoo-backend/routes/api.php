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
use App\Http\Controllers\Api\PlatformSettingController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\UploadController;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::get('/public/restaurants', [PublicRestaurantsController::class, 'index']);
Route::get('/platform/settings', [PlatformSettingController::class, 'publicShow']);
Route::get('/public/menu/{slug}', [PublicMenuController::class, 'show']);
Route::get('/public/stories/{slug}', [StoryController::class, 'publicIndex']);

Route::post('/public/orders/{slug}', [PublicOrderController::class, 'store'])
    ->middleware('throttle:10,1');

Route::get('/public/orders/track/{orderNumber}', [PublicOrderController::class, 'track'])
    ->middleware('throttle:20,1');

Route::post('/public/orders/{orderNumber}/payment-proof', [PaymentProofController::class, 'submit'])
    ->middleware('throttle:10,1');

Route::post('/checkout/callback', [CheckoutController::class, 'callback']);
Route::get('/checkout/return-status', [CheckoutController::class, 'returnStatus']);
Route::post('/public/checkout/session', [CheckoutController::class, 'createSession'])
    ->middleware('throttle:10,1');

Route::get('/public/items/{itemId}/option-groups', [OptionGroupController::class, 'itemGroups']);

/*
|--------------------------------------------------------------------------
| Protected Routes
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/orders/{id}/mark-paid', [OrderController::class, 'markPaid']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/admin/summary', [AdminController::class, 'summary']);
    Route::get('/admin/analytics', [AdminController::class, 'analytics']);
    Route::get('/admin/platform-settings', [PlatformSettingController::class, 'show']);
    Route::put('/admin/platform-settings', [PlatformSettingController::class, 'update']);
    Route::post('/admin/platform-settings', [PlatformSettingController::class, 'update']);
    Route::get('/admin/system-settings', [SystemSettingController::class, 'show']);
    Route::put('/admin/system-settings', [SystemSettingController::class, 'update']);
    Route::post('/upload/image', [UploadController::class, 'image']);
    Route::get('/admin/restaurants', [AdminController::class, 'restaurants']);
    Route::post('/admin/restaurants', [AdminController::class, 'storeRestaurant']);
    Route::put('/admin/restaurants/{id}', [AdminController::class, 'updateRestaurant']);
    Route::delete('/admin/restaurants/{id}', [AdminController::class, 'destroyRestaurant']);
    Route::patch('/admin/restaurants/{id}/toggle', [AdminController::class, 'toggleRestaurant']);
    Route::patch('/admin/restaurants/{id}/verify', [AdminController::class, 'verifyRestaurant']);
    Route::patch('/admin/restaurants/{id}/plan', [AdminController::class, 'updateRestaurantPlan']);
    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);

    Route::get('/restaurant/me', [RestaurantController::class, 'me']);
    Route::get('/restaurant/qr-data', [RestaurantController::class, 'qrData']);

    Route::get('/settings', [SettingController::class, 'show']);
    Route::post('/settings', [SettingController::class, 'store']);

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

    Route::get('/payments', [PaymentTransactionController::class, 'index']);
    Route::get('/payments-export', [PaymentTransactionController::class, 'export']);
    Route::get('/payments/{id}', [PaymentTransactionController::class, 'show']);
    Route::post('/payments/{id}/verify', [PaymentTransactionController::class, 'verify']);
    Route::post('/payments/{id}/reject', [PaymentTransactionController::class, 'reject']);
    Route::post('/payments/{id}/refund', [PaymentTransactionController::class, 'refund']);
    Route::post('/payments/{id}/void', [PaymentTransactionController::class, 'void']);
    Route::post('/payments/{id}/retry', [PaymentTransactionController::class, 'retry']);

    Route::get('/customers', [CustomerController::class, 'index']);
    Route::get('/customers-export', [CustomerController::class, 'export']);
    Route::get('/customers/{id}', [CustomerController::class, 'show']);
    Route::put('/customers/{id}', [CustomerController::class, 'update']);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{id}', [CategoryController::class, 'update']);
    Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);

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
});
