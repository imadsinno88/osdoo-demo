<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\StoreBanner;
use App\Models\StoreSection;
use App\Services\PlanEnforcement;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesRestaurantContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StoreBannerController extends Controller
{
    use ResolvesRestaurantContext;

    public function publicIndex(string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant || !$restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Shop not found.',
            ], 404);
        }

        if ($this->normalizeBusinessMode($restaurant->business_mode ?? null) === 'restaurant') {
            return response()->json([
                'success' => true,
                'banners' => [],
            ]);
        }

        $now = Carbon::now();

        $banners = StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->where(function ($query) use ($now) {
                $query->whereNull('starts_at')
                    ->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($query) use ($now) {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>=', $now);
            })
            ->orderBy('placement')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->with('storeSection')
            ->get();

        return response()->json([
            'success' => true,
            'banners' => $banners->map(fn (StoreBanner $banner) => $this->serializeBanner($banner))->values(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner management is unavailable for this account.',
            ], 403);
        }

        $banners = StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->orderBy('placement')
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->with('storeSection')
            ->get();

        return response()->json([
            'success' => true,
            'banners' => $banners->map(fn (StoreBanner $banner) => $this->serializeBanner($banner))->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner management is unavailable for this account.',
            ], 403);
        }

        if ($limitResponse = PlanEnforcement::ensureWithinLimit(
            $restaurant,
            'max_store_banners',
            StoreBanner::query()->where('restaurant_id', $restaurant->id)->count(),
            'Your plan limit for storefront banners has been reached.'
        )) {
            return $limitResponse;
        }

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:255'],
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'placement' => ['required', Rule::in(StoreBanner::PLACEMENTS)],
            'store_section_id' => ['nullable', 'integer'],
            'link_type' => ['nullable', 'string', 'max:64'],
            'link_value' => ['nullable', 'string', 'max:2048'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $storeSectionId = $this->resolveStoreSectionId(
            $validated['store_section_id'] ?? null,
            $validated['placement'] ?? null,
            $restaurant->id
        );

        [$startsAt, $endsAt] = $this->normalizeDateWindow(
            $validated['starts_at'] ?? null,
            $validated['ends_at'] ?? null
        );

        $banner = StoreBanner::query()->create([
            'restaurant_id' => $restaurant->id,
            'title' => $this->normalizeNullableString($validated['title'] ?? null),
            'image_path' => $this->storeUploadedImage($request),
            'placement' => $validated['placement'],
            'store_section_id' => $storeSectionId,
            'link_type' => $this->normalizeNullableString($validated['link_type'] ?? null),
            'link_value' => $this->normalizeNullableString($validated['link_value'] ?? null),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Store banner created successfully.',
            'banner' => $this->serializeBanner($banner->load('storeSection')),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner management is unavailable for this account.',
            ], 403);
        }

        $banner = StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$banner) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner not found.',
            ], 404);
        }

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:255'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'placement' => ['required', Rule::in(StoreBanner::PLACEMENTS)],
            'store_section_id' => ['nullable', 'integer'],
            'link_type' => ['nullable', 'string', 'max:64'],
            'link_value' => ['nullable', 'string', 'max:2048'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $storeSectionId = $this->resolveStoreSectionId(
            $validated['store_section_id'] ?? null,
            $validated['placement'] ?? null,
            $restaurant->id
        );

        [$startsAt, $endsAt] = $this->normalizeDateWindow(
            $validated['starts_at'] ?? null,
            $validated['ends_at'] ?? null
        );

        $banner->update([
            'title' => $this->normalizeNullableString($validated['title'] ?? null),
            'image_path' => $this->syncBannerImage($request, $banner->image_path),
            'placement' => $validated['placement'],
            'store_section_id' => $storeSectionId,
            'link_type' => $this->normalizeNullableString($validated['link_type'] ?? null),
            'link_value' => $this->normalizeNullableString($validated['link_value'] ?? null),
            'is_active' => (bool) ($validated['is_active'] ?? $banner->is_active),
            'sort_order' => (int) ($validated['sort_order'] ?? $banner->sort_order ?? 0),
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Store banner updated successfully.',
            'banner' => $this->serializeBanner($banner->fresh()->load('storeSection')),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner management is unavailable for this account.',
            ], 403);
        }

        $banner = StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$banner) {
            return response()->json([
                'success' => false,
                'message' => 'Store banner not found.',
            ], 404);
        }

        $this->deleteStoredImage($banner->image_path);
        $banner->delete();

        return response()->json([
            'success' => true,
            'message' => 'Store banner deleted successfully.',
        ]);
    }

    private function serializeBanner(StoreBanner $banner): array
    {
        return [
            'id' => $banner->id,
            'restaurant_id' => $banner->restaurant_id,
            'title' => $banner->title,
            'image_path' => $banner->image_path,
            'image_url' => $this->resolveImageUrl($banner->image_path),
            'image' => $this->resolveImageUrl($banner->image_path),
            'placement' => $banner->placement,
            'store_section_id' => $banner->store_section_id,
            'store_section_title' => $banner->storeSection?->title,
            'link_type' => $banner->link_type,
            'link_value' => $banner->link_value,
            'is_active' => (bool) ($banner->is_active ?? true),
            'sort_order' => (int) ($banner->sort_order ?? 0),
            'starts_at' => $banner->starts_at?->toIso8601String(),
            'ends_at' => $banner->ends_at?->toIso8601String(),
            'created_at' => $banner->created_at,
            'updated_at' => $banner->updated_at,
        ];
    }

    private function normalizeNullableString(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim($value);

        return $normalized === '' ? null : $normalized;
    }

    private function resolveStoreSectionId(mixed $sectionId, ?string $placement, int $restaurantId): ?int
    {
        if ($placement !== StoreBanner::PLACEMENT_SECTION_AFTER) {
            return null;
        }

        if (!$sectionId) {
            throw ValidationException::withMessages([
                'store_section_id' => ['Choose a homepage section for section-linked banners.'],
            ]);
        }

        $exists = StoreSection::query()
            ->where('restaurant_id', $restaurantId)
            ->whereKey($sectionId)
            ->exists();

        if (!$exists) {
            throw ValidationException::withMessages([
                'store_section_id' => ['The selected section is invalid for this banner.'],
            ]);
        }

        return (int) $sectionId;
    }

    private function normalizeDateWindow(?string $startsAt, ?string $endsAt): array
    {
        $start = $startsAt ? Carbon::parse($startsAt)->startOfDay() : null;
        $end = $endsAt ? Carbon::parse($endsAt)->endOfDay() : null;

        return [$start, $end];
    }

    private function storeUploadedImage(Request $request): string
    {
        return app(PublicMediaStorage::class)->store($request->file('image'), 'store-banners');
    }

    private function syncBannerImage(Request $request, string $currentPath): string
    {
        if (!$request->hasFile('image')) {
            return $currentPath;
        }

        $newPath = $this->storeUploadedImage($request);

        if ($currentPath !== $newPath) {
            $this->deleteStoredImage($currentPath);
        }

        return $newPath;
    }

    private function deleteStoredImage(?string $path): void
    {
        app(PublicMediaStorage::class)->delete($path);
    }

    private function resolveImageUrl(?string $path): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($path);
    }

    private function normalizeBusinessMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));

        if (in_array($normalized, ['food', 'restaurant'], true)) {
            return 'restaurant';
        }

        if (in_array($normalized, ['grocery', 'store', 'hybrid'], true)) {
            return $normalized;
        }

        return 'restaurant';
    }

    private function resolveMarketplaceRestaurantForUser(mixed $user): ?Restaurant
    {
        $restaurantId = $this->resolveRestaurantIdForUser($user);

        if (!$restaurantId) {
            return null;
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (!$restaurant) {
            return null;
        }

        return $this->normalizeBusinessMode($restaurant->business_mode ?? null) === 'restaurant'
            ? null
            : $restaurant;
    }
}
