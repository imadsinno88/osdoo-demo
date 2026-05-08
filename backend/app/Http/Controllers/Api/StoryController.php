<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\Story;
use App\Services\PlanEnforcement;
use App\Support\PublicMediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class StoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $restaurant = $this->resolveRestaurant($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $stories = Story::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'success' => true,
            'stories' => $stories->map(function (Story $story) {
                return $this->transformStory($story);
            })->values(),
        ]);
    }

    public function publicIndex(string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $stories = Story::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->where('expires_at', '>', now())
            ->orderBy('sort_order')
            ->orderBy('created_at')
            ->get();

        return response()->json([
            'success' => true,
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'slug' => $restaurant->slug,
            ],
            'stories' => $stories->map(function (Story $story) {
                return $this->transformStory($story);
            })->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurant = $this->resolveRestaurant($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $restaurant->load('activeSubscription.plan');

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'stories',
            'Upgrade your plan to use stories'
        );
        if ($denied) {
            return $denied;
        }

        $validated = $request->validate([
            'image' => ['required', 'image', 'max:5120'],
            'caption' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $imagePath = app(PublicMediaStorage::class)->store($request->file('image'), 'stories');

        $story = Story::create([
            'restaurant_id' => $restaurant->id,
            'image' => $imagePath,
            'caption' => $validated['caption'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => true,
            'expires_at' => now()->addDay(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Story created successfully.',
            'story' => $this->transformStory($story),
        ], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveRestaurant($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $story = Story::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('id', $id)
            ->first();

        if (!$story) {
            return response()->json([
                'success' => false,
                'message' => 'Story not found.',
            ], 404);
        }

        app(PublicMediaStorage::class)->delete($story->image);

        $story->delete();

        return response()->json([
            'success' => true,
            'message' => 'Story deleted successfully.',
        ]);
    }

    private function transformStory(Story $story): array
    {
        return [
            'id' => $story->id,
            'image' => $this->resolveImageUrl($story->image),
            'caption' => $story->caption,
            'sort_order' => $story->sort_order,
            'is_active' => (bool) $story->is_active,
            'expires_at' => optional($story->expires_at)->toISOString(),
            'created_at' => optional($story->created_at)->toISOString(),
        ];
    }

    private function resolveImageUrl(?string $image): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($image);
    }

    private function resolveRestaurant($user): ?Restaurant
    {
        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            $restaurant = Restaurant::find($user->restaurant_id);
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurant = Restaurant::where('owner_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurant = Restaurant::where('user_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        return null;
    }
}
