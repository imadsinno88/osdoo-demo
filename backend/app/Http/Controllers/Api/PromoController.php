<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PromoCode;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Promo Codes — public validation endpoint.
 *
 * Route:
 *
 *     POST /api/promo/apply
 *
 * Body:
 *
 *     {
 *         "code":     string  (required)
 *         "slug":     string  (required, public restaurant slug)
 *         "subtotal": number  (required, pre-discount item subtotal)
 *     }
 *
 * Behaviour:
 *
 *     - Resolves the restaurant by slug so codes stay tenant-scoped.
 *     - Delegates validation + math to `PromoCode::resolveForApply`
 *       so the preview and the real redemption path in
 *       `PublicOrderController@store` can never diverge.
 *     - Does NOT mutate `used_count`. Consumption happens at order
 *       placement, which keeps retries / repeat previews free.
 */
class PromoController extends Controller
{
    public function apply(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:64'],
            'slug' => ['required', 'string', 'max:255'],
            'subtotal' => ['required', 'numeric', 'min:0'],
        ]);

        $slug = trim((string) $validated['slug']);
        if ($slug === '') {
            return response()->json([
                'success' => false,
                'message' => 'Missing shop.',
            ], 422);
        }

        $restaurant = Restaurant::where('slug', $slug)->first();
        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Shop not found.',
            ], 404);
        }

        $result = PromoCode::resolveForApply(
            (int) $restaurant->id,
            (string) $validated['code'],
            (float) $validated['subtotal']
        );

        if ($result['status'] !== 'ok') {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
                'min_order' => optional($result['promo'])->min_order,
            ], $result['http_status']);
        }

        /** @var PromoCode $promo */
        $promo = $result['promo'];

        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'code' => strtoupper($promo->code),
            'type' => strtolower((string) $promo->type) === 'fixed' ? 'fixed' : 'percent',
            'value' => (float) $promo->value,
            'subtotal' => $result['subtotal'],
            'discount' => $result['discount'],
            'final_total' => $result['final_total'],
            'min_order' => $promo->min_order !== null ? (float) $promo->min_order : null,
            'max_discount' => $promo->max_discount !== null
                ? (float) $promo->max_discount
                : null,
            'expires_at' => optional($promo->expires_at)->toIso8601String(),
        ]);
    }
}
