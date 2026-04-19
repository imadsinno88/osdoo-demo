<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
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

        $restaurant = Restaurant::create([
            'name' => $normalizedRestaurantName,
            'slug' => $slug,
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'is_active' => true,
        ]);

        Setting::create([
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
        ]);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => 'owner',
            'restaurant_id' => $restaurant->id,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Owner account created successfully.',
            'token' => $token,
            'user' => $user->load('restaurant'),
            'restaurant' => $restaurant,
        ], 201);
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

        $user = User::with('restaurant')
            ->where('email', $validated['email'])
            ->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (!$user->restaurant_id || !$user->restaurant) {
            return response()->json([
                'message' => 'This owner account is not linked to a restaurant.',
            ], 422);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'user' => $user,
            'restaurant' => $user->restaurant,
        ]);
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

        if ($user) {
            $token = Password::broker()->createToken($user);
            $platformName = $this->platformName();

            $frontendBaseUrl = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');
            $resetUrl = $frontendBaseUrl . '/reset-password?token=' . urlencode($token) . '&email=' . urlencode($user->email);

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
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('restaurant');

        return response()->json([
            'user' => $user,
            'restaurant' => $user->restaurant,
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
        ]);
    }

    private function normalizeEmail(?string $email): string
    {
        return Str::lower(trim((string) $email));
    }

    private function platformName(): string
    {
        try {
            return PlatformSetting::current()->platform_name ?: 'Osdoo';
        } catch (\Throwable $error) {
            return 'Osdoo';
        }
    }
}
