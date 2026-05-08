<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\SystemSetting;
use App\Models\User;
use App\Support\PlatformMaintenance;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Lifetime (minutes) of the HttpOnly auth cookie.
     * 60 * 24 * 30 = 30 days — aligned with how long Sanctum tokens remain usable.
     */
    private const AUTH_COOKIE_LIFETIME_MINUTES = 43200;

    private const AUTH_COOKIE_NAME = 'auth_token';

    public function register(Request $request): JsonResponse
    {
        if (PlatformMaintenance::isEnabled()) {
            return PlatformMaintenance::response('owner');
        }

        $request->merge([
            'email' => $this->normalizeEmail($request->input('email')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'restaurant_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:50'],
            'password' => [
                'required',
                'string',
                'confirmed',
                PasswordRule::min(8)->letters()->mixedCase()->numbers(),
            ],

            // Business Mode — additive, optional. Legacy clients that
            // omit this field will register exactly as before; the
            // restaurant row falls back to the DB default ('food'),
            // which preserves the behaviour of every existing owner.
            'business_mode' => ['nullable', 'string', 'in:food,restaurant,grocery,store,hybrid'],
        ]);

        $normalizedRestaurantName = trim($validated['restaurant_name']);
        $baseSlug = Str::slug($normalizedRestaurantName);
        $baseSlug = $baseSlug !== '' ? $baseSlug : 'restaurant';

        $slug = $baseSlug;
        $counter = 1;

        while (Restaurant::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter;
            $counter++;
        }

        $businessMode = $this->normalizeBusinessMode($validated['business_mode'] ?? null);
        $initialCurrencyCode = $this->resolveInitialRestaurantCurrencyCode();

        [$restaurant, $user] = DB::transaction(function () use (
            $normalizedRestaurantName,
            $slug,
            $validated,
            $businessMode,
            $initialCurrencyCode
        ) {
            $restaurantAttributes = [
                'name' => $normalizedRestaurantName,
                'slug' => $slug,
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'is_active' => true,
            ];

            // Only persist `business_mode` when the column actually
            // exists (schema-guarded). Older deployments that haven't
            // run the `business_mode` migration keep working.
            if (Schema::hasColumn('restaurants', 'business_mode')) {
                $restaurantAttributes['business_mode'] = $businessMode;
            }

            if (Schema::hasColumn('restaurants', 'approval_status')) {
                $restaurantAttributes['approval_status'] = 'pending';
            }

            $restaurant = Restaurant::create($restaurantAttributes);

            $settingAttributes = [
                'restaurant_id' => $restaurant->id,
                'name' => $normalizedRestaurantName,
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'address' => null,
                'brand_name' => $normalizedRestaurantName,
                'description' => null,
                'primary_color' => '#14B8A6',
                'secondary_color' => '#0F172A',
                'accepts_orders' => true,
                'enable_delivery' => true,
                'enable_pickup' => true,
                'enable_table_order' => true,
                'use_schedule' => false,
                'min_order' => 0,
                'delivery_fee' => 0,
                'delivery_time' => 30,
                'cash' => true,
                'whish_money' => false,
                'monty_pay' => false,
                'montypay_enabled' => false,
                'montypay_merchant_id' => null,
                'montypay_api_key' => null,
                'montypay_webhook_secret' => null,
                'card_ready' => false,
            ];

            if (Schema::hasColumn('settings', 'currency')) {
                $settingAttributes['currency'] = $initialCurrencyCode;
            }

            if (Schema::hasColumn('settings', 'base_currency')) {
                $settingAttributes['base_currency'] = $initialCurrencyCode;
            }

            if (Schema::hasColumn('settings', 'secondary_currency')) {
                $settingAttributes['secondary_currency'] = $initialCurrencyCode === 'USD' ? 'LBP' : 'USD';
            }

            if (Schema::hasColumn('settings', 'show_secondary_currency')) {
                $settingAttributes['show_secondary_currency'] = false;
            }

            Setting::create($settingAttributes);

            $user = User::create([
                'name' => trim($validated['name']),
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'role' => 'owner',
                'restaurant_id' => $restaurant->id,
            ]);

            return [$restaurant, $user];
        });

        $token = $user->createToken('auth_token')->plainTextToken;

        $user->load('restaurant.activeSubscription.plan');

        return response()->json([
            'message' => 'Owner account created successfully.',
            'token' => $token,
            'user' => $this->userArrayWithRestaurantPayload($user),
            'restaurant' => $this->restaurantPayloadForAuth($user->restaurant),
        ], 201)->withCookie($this->makeAuthCookie($token));
    }

    /**
     * Customer (diner) signup — no restaurant. Additive; owner /register unchanged.
     */
    public function registerCustomer(Request $request): JsonResponse
    {
        if (PlatformMaintenance::isEnabled()) {
            return PlatformMaintenance::response('customer');
        }

        $request->merge([
            'email' => $this->normalizeEmail($request->input('email')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => [
                'required',
                'string',
                'confirmed',
                PasswordRule::min(8)->letters()->mixedCase()->numbers(),
            ],
        ]);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => 'customer',
            'restaurant_id' => null,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Account created successfully.',
            'token' => $token,
            'user' => $user,
            'restaurant' => null,
        ], 201)->withCookie($this->makeAuthCookie($token));
    }

    public function login(Request $request): JsonResponse
    {
        $request->merge([
            'email' => $this->normalizeEmail($request->input('email')),
        ]);

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::with('restaurant.activeSubscription.plan')
            ->where('email', $validated['email'])
            ->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (
            strtolower((string) $user->role) === 'driver'
            && Schema::hasColumn('users', 'is_active')
            && isset($user->is_active)
            && ! (bool) $user->is_active
        ) {
            throw ValidationException::withMessages([
                'email' => ['This account is disabled.'],
            ]);
        }

        if (PlatformMaintenance::isEnabled() && !PlatformMaintenance::allowsUser($user)) {
            return PlatformMaintenance::response((string) $user->role);
        }

        $isPlatformAdmin = in_array($user->role, ['admin', 'super_admin'], true);
        $isCustomer = strtolower((string) $user->role) === 'customer';

        if (!$isPlatformAdmin && !$isCustomer && (!$user->restaurant_id || !$user->restaurant)) {
            return response()->json([
                'message' => 'This owner account is not linked to a restaurant.',
            ], 422);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'user' => $this->userArrayWithRestaurantPayload($user),
            'restaurant' => $this->restaurantPayloadForAuth($user->restaurant),
        ])->withCookie($this->makeAuthCookie($token));
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->merge([
            'email' => $this->normalizeEmail($request->input('email')),
        ]);

        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if ($user && PlatformMaintenance::isEnabled() && !PlatformMaintenance::allowsUser($user)) {
            return PlatformMaintenance::response((string) $user->role);
        }

        if ($user) {
            $token = Password::broker()->createToken($user);
            $platformName = $this->platformName();

            $frontendBaseUrl = rtrim((string) config('app.frontend_url'), '/');
            $resetUrl = $frontendBaseUrl
                . '/reset-password/'
                . rawurlencode($token)
                . '?email='
                . urlencode($user->email);

            Mail::raw(
                "You requested a password reset for your {$platformName} account.\n\nReset your password using this link:\n{$resetUrl}\n\nIf you did not request this, you can ignore this email.",
                function ($message) use ($user, $platformName) {
                    $message->to($user->email)
                        ->subject("Reset your {$platformName} password");
                }
            );
        }

        return response()->json([
            'message' => 'If an account with that email exists, a password reset link has been sent.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->merge([
            'email' => $this->normalizeEmail($request->input('email')),
        ]);

        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => [
                'required',
                'string',
                'confirmed',
                PasswordRule::min(8)->letters()->mixedCase()->numbers(),
            ],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if ($user && PlatformMaintenance::isEnabled() && !PlatformMaintenance::allowsUser($user)) {
            return PlatformMaintenance::response((string) $user->role);
        }

        $status = Password::broker()->reset(
            [
                'email' => $validated['email'],
                'password' => $validated['password'],
                'password_confirmation' => $request->input('password_confirmation'),
                'token' => $validated['token'],
            ],
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'message' => __($status),
            ], 422);
        }

        return response()->json([
            'message' => 'Password reset successfully.',
        ])->withCookie($this->forgetAuthCookie());
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['restaurant.activeSubscription.plan']);
        $role = strtolower(str_replace('-', '_', (string) $user->role));

        if (in_array($role, ['admin', 'super_admin'], true)) {
            return response()->json([
                'user' => $this->userArrayWithRestaurantPayload($user),
                'restaurant' => $this->restaurantPayloadForAuth($user->restaurant),
            ]);
        }

        if (PlatformMaintenance::isEnabled() && !PlatformMaintenance::allowsUser($user)) {
            return PlatformMaintenance::response((string) $user->role);
        }

        if ($role === 'owner' && $user->restaurant && ! $user->restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Your business is under review',
            ], 403);
        }

        return response()->json([
            'user' => $this->userArrayWithRestaurantPayload($user),
            'restaurant' => $this->restaurantPayloadForAuth($user->restaurant),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
        }

        return response()->json([
            'message' => 'Logged out successfully.',
        ])->withCookie($this->forgetAuthCookie());
    }

    /**
     * @return array<string, mixed>|null
     */
    private function restaurantPayloadForAuth(?Restaurant $restaurant): ?array
    {
        if (! $restaurant) {
            return null;
        }

        $restaurant->loadMissing('activeSubscription.plan');
        $data = $restaurant->toArray();
        if (array_key_exists('plan', $data)) {
            $data['plan_tier'] = $data['plan'];
        }
        $data['plan'] = $restaurant->activePlanForApiResponse();

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function userArrayWithRestaurantPayload(User $user): array
    {
        $user->loadMissing('restaurant.activeSubscription.plan');
        $arr = $user->toArray();
        if ($user->relationLoaded('restaurant') && $user->restaurant) {
            $arr['restaurant'] = $this->restaurantPayloadForAuth($user->restaurant);
        }

        return $arr;
    }

    private function normalizeEmail(?string $email): string
    {
        return Str::lower(trim((string) $email));
    }

    /**
     * Canonical: restaurant, grocery, store, hybrid. Legacy `food` →
     * `restaurant`. Unknown → `restaurant`.
     */
    private function normalizeBusinessMode(?string $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));
        if ($normalized === 'food' || $normalized === 'restaurant') {
            return 'restaurant';
        }
        if (in_array($normalized, ['grocery', 'store', 'hybrid'], true)) {
            return $normalized;
        }

        return 'restaurant';
    }

    private function platformName(): string
    {
        try {
            return PlatformSetting::current()->platform_name ?: 'Osdoo';
        } catch (\Throwable $error) {
            return 'Osdoo';
        }
    }

    private function resolveInitialRestaurantCurrencyCode(): string
    {
        $systemCurrency = null;

        try {
            $systemCurrency = SystemSetting::query()->value('currency');
        } catch (\Throwable $error) {
            $systemCurrency = null;
        }

        $normalized = strtoupper(trim((string) $systemCurrency));

        return $normalized !== '' ? $normalized : 'USD';
    }

    /**
     * Build the HttpOnly auth cookie that transports the Sanctum token.
     *
     * httpOnly  => not readable by JS (blocks XSS token theft)
     * secure    => only on HTTPS in production
     * sameSite  => 'lax' by default, 'none' only when the app runs cross-site on HTTPS
     */
    private function makeAuthCookie(string $token): \Symfony\Component\HttpFoundation\Cookie
    {
        $isSecure = $this->shouldUseSecureCookie();
        $sameSite = $this->resolveCookieSameSite($isSecure);

        return Cookie::make(
            name: self::AUTH_COOKIE_NAME,
            value: $token,
            minutes: self::AUTH_COOKIE_LIFETIME_MINUTES,
            path: '/',
            domain: null,
            secure: $isSecure,
            httpOnly: true,
            raw: false,
            sameSite: $sameSite
        );
    }

    private function forgetAuthCookie(): \Symfony\Component\HttpFoundation\Cookie
    {
        return Cookie::forget(self::AUTH_COOKIE_NAME, '/');
    }

    private function shouldUseSecureCookie(): bool
    {
        if (app()->environment('production')) {
            return true;
        }

        $appUrl = (string) config('app.url', '');
        $frontendUrl = (string) config('app.frontend_url', '');

        return str_starts_with($appUrl, 'https://')
            || str_starts_with($frontendUrl, 'https://');
    }

    private function resolveCookieSameSite(bool $isSecure): string
    {
        $frontendUrl = (string) config('app.frontend_url', '');
        $appUrl = (string) config('app.url', '');

        if ($isSecure && $frontendUrl !== '' && $appUrl !== '') {
            $frontendHost = parse_url($frontendUrl, PHP_URL_HOST) ?: '';
            $appHost = parse_url($appUrl, PHP_URL_HOST) ?: '';

            if ($frontendHost !== '' && $appHost !== '' && $frontendHost !== $appHost) {
                return 'none';
            }
        }

        return 'lax';
    }
}
