<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class ReviewController extends Controller
{
    private const REVIEWABLE_STATUSES = ['completed', 'delivered'];

    /**
     * GET /api/public/restaurants/{restaurant}/reviews
     *
     * Paginated approved reviews for a restaurant. No PII beyond
     * customer_name (which may be null or masked at submission time).
     */
    public function index(Restaurant $restaurant): JsonResponse
    {
        if (!Schema::hasTable('reviews')) {
            return response()->json(['success' => true, 'reviews' => [], 'total' => 0]);
        }

        $reviews = $restaurant->reviews()
            ->where('is_approved', true)
            ->select(['id', 'customer_name', 'rating', 'comment', 'created_at'])
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json([
            'success' => true,
            'reviews' => $reviews->items(),
            'total' => $reviews->total(),
            'has_more' => $reviews->hasMorePages(),
        ]);
    }

    /**
     * POST /api/public/orders/{orderNumber}/review
     *
     * Submit a review for a completed/delivered order. Idempotent:
     * returns 200 with the existing review when one already exists
     * for this order_id.
     */
    public function store(Request $request, ?string $orderNumber = null): JsonResponse
    {
        try {
            if (!Schema::hasTable('reviews')) {
                return response()->json(['success' => false, 'message' => 'Reviews are not enabled.'], 503);
            }

            $validator = Validator::make($request->all(), [
                'order_id' => 'nullable',
                'order_number' => 'nullable|string',
                'rating' => 'required|integer|min:1|max:5',
                'comment' => 'nullable|string|max:1000',
                'customer_name' => 'nullable|string|max:120',
            ]);

            $validator->after(function ($validator) use ($request, $orderNumber) {
                $rawOrderId = $request->input('order_id');
                $rawOrderNumber = $request->input('order_number');

                if (
                    ($rawOrderId === null || $rawOrderId === '') &&
                    ($rawOrderNumber === null || trim((string) $rawOrderNumber) === '') &&
                    ($orderNumber === null || trim($orderNumber) === '')
                ) {
                    $validator->errors()->add('order_id', 'Provide order_id or order_number.');
                }
            });

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Review validation failed.',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $validated = $validator->validated();

            $rawOrderId = $validated['order_id'] ?? null;
            $rawOrderNumber = trim((string) ($validated['order_number'] ?? ''));

            if ($rawOrderNumber === '' && $orderNumber !== null && trim($orderNumber) !== '') {
                $rawOrderNumber = trim($orderNumber);
            }

            $order = null;

            if ($rawOrderId !== null && $rawOrderId !== '') {
                if (is_numeric($rawOrderId)) {
                    $order = Order::find((int) $rawOrderId);
                } else {
                    $rawOrderNumber = trim((string) $rawOrderId);
                }
            }

            if (!$order && $rawOrderNumber !== '') {
                $order = Order::where('order_number', $rawOrderNumber)->first();
            }

            if (!$order) {
                return response()->json(['message' => 'Order not found'], 404);
            }

            if (!in_array($order->status, self::REVIEWABLE_STATUSES, true)) {
                return response()->json(['message' => 'Order not eligible for review.'], 403);
            }

            $restaurantId = $order->restaurant_id;

            $existing = Review::where('order_id', $order->id)->first();
            if ($existing) {
                return response()->json([
                    'success' => true,
                    'already_reviewed' => true,
                    'review' => $this->formatReview($existing),
                ]);
            }

            $customerName = $validated['customer_name']
                ?? $order->customer_name
                ?? null;

            // Truncate name to first name + initial only to limit PII exposure.
            if ($customerName) {
                $parts = preg_split('/\s+/', trim($customerName), 2);
                $customerName = isset($parts[1])
                    ? $parts[0] . ' ' . mb_strtoupper(mb_substr($parts[1], 0, 1)) . '.'
                    : $parts[0];
            }

            $review = Review::create([
                'restaurant_id' => $restaurantId,
                'order_id' => $order->id,
                'customer_id' => $order->customer_id ?? null,
                'customer_name' => $customerName,
                'rating' => (int) $validated['rating'],
                'comment' => $validated['comment'] ?? null,
                'is_approved' => true,
            ]);

            $order->restaurant->recalculateRating();

            return response()->json([
                'success' => true,
                'message' => 'Review submitted',
                'already_reviewed' => false,
                'review' => $this->formatReview($review),
            ]);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Unable to submit review.'], 500);
        }
    }

    /**
     * POST /api/reviews
     *
     * Create a review from explicit order_id + restaurant_id payload.
     * One review per order (duplicate-safe). Requires authentication.
     */
    public function storeFromPayload(Request $request): JsonResponse
    {
        if (!Schema::hasTable('reviews')) {
            return response()->json(['success' => false, 'message' => 'Reviews are not enabled.'], 503);
        }

        $validator = Validator::make($request->all(), [
            'restaurant_id' => 'nullable|integer|exists:restaurants,id',
            'order_id' => 'nullable',
            'order_number' => 'nullable|string',
            'rating' => 'required|integer|min:1|max:5',
            'comment' => 'nullable|string|max:1000',
            'customer_name' => 'nullable|string|max:120',
        ]);

        $validator->after(function ($validator) use ($request) {
            $rawOrderId = $request->input('order_id');
            $rawOrderNumber = $request->input('order_number');

            if (
                ($rawOrderId === null || $rawOrderId === '') &&
                ($rawOrderNumber === null || trim((string) $rawOrderNumber) === '')
            ) {
                $validator->errors()->add('order_id', 'Provide order_id or order_number.');
            }
        });

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Review validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validated = $validator->validated();

        $rawOrderId = $validated['order_id'] ?? null;
        $rawOrderNumber = trim((string) ($validated['order_number'] ?? ''));

        $order = null;
        if ($rawOrderId !== null && $rawOrderId !== '') {
            if (is_numeric($rawOrderId)) {
                $order = Order::find((int) $rawOrderId);
            } else {
                $rawOrderNumber = trim((string) $rawOrderId);
            }
        }

        if (!$order && $rawOrderNumber !== '') {
            $order = Order::where('order_number', $rawOrderNumber)->first();
        }

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if (!in_array($order->status, self::REVIEWABLE_STATUSES, true)) {
            return response()->json(['success' => false, 'message' => 'Order not eligible for review.'], 403);
        }

        $restaurantId = isset($validated['restaurant_id']) && $validated['restaurant_id'] !== null
            ? (int) $validated['restaurant_id']
            : (int) $order->restaurant_id;

        if ((int) $order->restaurant_id !== $restaurantId) {
            return response()->json(['success' => false, 'message' => 'Order does not belong to this restaurant.'], 422);
        }

        $existing = Review::where('order_id', $order->id)->first();
        if ($existing) {
            return response()->json([
                'success' => true,
                'already_reviewed' => true,
                'review' => $this->formatReview($existing),
            ]);
        }

        $customerName = $validated['customer_name']
            ?? $order->customer_name
            ?? null;

        if ($customerName) {
            $parts = preg_split('/\s+/', trim($customerName), 2);
            $customerName = isset($parts[1])
                ? $parts[0] . ' ' . mb_strtoupper(mb_substr($parts[1], 0, 1)) . '.'
                : $parts[0];
        }

        $review = Review::create([
            'restaurant_id' => $restaurantId,
            'order_id' => $order->id,
            'customer_id' => $order->customer_id ?? null,
            'customer_name' => $customerName,
            'rating' => (int) $validated['rating'],
            'comment' => $validated['comment'] ?? null,
            'is_approved' => true,
        ]);

        $restaurant = Restaurant::find($restaurantId);
        $restaurant?->recalculateRating();

        return response()->json([
            'success' => true,
            'already_reviewed' => false,
            'review' => $this->formatReview($review),
        ], 201);
    }

    /**
     * GET /api/restaurants/{id}/rating
     */
    public function getRestaurantRating(int $restaurantId): JsonResponse
    {
        if (!Schema::hasTable('reviews')) {
            return response()->json([
                'success' => true,
                'avg_rating' => null,
                'reviews_count' => 0,
            ]);
        }

        $restaurant = Restaurant::find($restaurantId);
        if (!$restaurant) {
            return response()->json(['success' => false, 'message' => 'Restaurant not found.'], 404);
        }

        $stats = Review::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_approved', true)
            ->selectRaw('COUNT(*) as reviews_count, AVG(rating) as avg_rating')
            ->first();

        $count = (int) ($stats->reviews_count ?? 0);
        $avg = $count > 0 ? round((float) ($stats->avg_rating ?? 0), 1) : null;

        return response()->json([
            'success' => true,
            'avg_rating' => $avg,
            'reviews_count' => $count,
        ]);
    }

    private function formatReview(Review $review): array
    {
        return [
            'id' => $review->id,
            'customer_name' => $review->customer_name,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'created_at' => $review->created_at?->toISOString(),
        ];
    }
}
