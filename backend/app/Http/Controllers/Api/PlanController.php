<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;

class PlanController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        return response()->json([
            'plans' => Plan::query()
                ->orderBy('price')
                ->orderBy('id')
                ->get()
                ->map(fn (Plan $plan) => $this->serializePlan($plan))
                ->values(),
        ]);
    }

    public function store(Request $request)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $validated = $this->validatePlan($request);

        $plan = Plan::query()->create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Plan created successfully.',
            'plan' => $this->serializePlan($plan),
        ], 201);
    }

    public function update(Request $request, Plan $plan)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $validated = $this->validatePlan($request);

        $plan->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Plan updated successfully.',
            'plan' => $this->serializePlan($plan->fresh()),
        ]);
    }

    public function destroy(Request $request, Plan $plan)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if ($plan->subscriptions()->exists()) {
            $plan->update(['is_active' => false]);

            return response()->json([
                'success' => true,
                'message' => 'Plan has subscriptions, so it was deactivated safely.',
                'plan' => $this->serializePlan($plan->fresh()),
            ]);
        }

        $plan->delete();

        return response()->json([
            'success' => true,
            'message' => 'Plan deleted successfully.',
        ]);
    }

    public function available()
    {
        return response()->json([
            'plans' => Plan::query()
                ->where('is_active', true)
                ->orderBy('price')
                ->orderBy('id')
                ->get()
                ->map(fn (Plan $plan) => $this->serializePlan($plan))
                ->values(),
        ]);
    }

    public function publicIndex()
    {
        return response()->json([
            'plans' => Plan::query()
                ->where('is_active', true)
                ->orderBy('price')
                ->orderBy('id')
                ->get()
                ->map(fn (Plan $plan) => $this->serializePlan($plan))
                ->values(),
        ]);
    }

    private function validatePlan(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999.99'],
            'duration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'features' => ['nullable', 'array'],
            'features.analytics' => ['sometimes', 'boolean'],
            'features.pdf_export' => ['sometimes', 'boolean'],
            'features.campaigns' => ['sometimes', 'boolean'],
            'features.pos' => ['sometimes', 'boolean'],
            'features.stories' => ['sometimes', 'boolean'],
            'features.customers_export' => ['sometimes', 'boolean'],
            'features.smart_ranking' => ['sometimes', 'boolean'],
            'features.max_items' => ['sometimes', 'integer', 'min:1'],
            'features.max_categories' => ['sometimes', 'integer', 'min:1'],
            'features.max_marketplace_categories' => ['sometimes', 'integer', 'min:0'],
            'features.max_store_banners' => ['sometimes', 'integer', 'min:0'],
            'features.max_store_sections' => ['sometimes', 'integer', 'min:0'],
            'features.max_marketplace_promotions' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ]);
    }

    private function serializePlan(Plan $plan): array
    {
        return [
            'id' => $plan->id,
            'name' => $plan->name,
            'price' => (float) $plan->price,
            'currency' => $this->fallbackCurrencyCode(),
            'duration_days' => (int) $plan->duration_days,
            'features' => is_array($plan->features) ? $plan->features : [],
            'is_active' => (bool) $plan->is_active,
            'created_at' => $plan->created_at,
            'updated_at' => $plan->updated_at,
        ];
    }

    private function isPlatformAdmin(Request $request): bool
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        return in_array($role, ['admin', 'super_admin'], true);
    }
}
