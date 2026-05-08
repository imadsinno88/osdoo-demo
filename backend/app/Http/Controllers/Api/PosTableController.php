<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\Option;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Models\TableSession;
use App\Services\PlanEnforcement;
use App\Services\PosOrderBuilder;
use App\Support\ResolvesCurrency;
use App\Support\VatSupport;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class PosTableController extends Controller
{
    use ResolvesCurrency;

    public function indexTables(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }

        $tables = RestaurantTable::query()
            ->where('restaurant_id', $restaurantId)
            ->with(['openSession'])
            ->orderByRaw('COALESCE(sort_order, 999999) asc')
            ->orderBy('label')
            ->get();

        return response()->json([
            'success' => true,
            'tables' => $tables->map(fn ($table) => $this->transformTable($table))->values(),
        ]);
    }

    public function createTable(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'sort_order' => ['nullable', 'integer'],
        ]);

        $label = trim((string) ($validated['label'] ?? ''));
        if ($label === '') {
            return response()->json(['success' => false, 'message' => 'Table label is required.'], 422);
        }

        $table = RestaurantTable::create([
            'restaurant_id' => $restaurantId,
            'label' => $label,
            'status' => 'available',
            'sort_order' => $validated['sort_order'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Table created successfully.',
            'table' => $this->transformTable($table->load('openSession')),
        ], 201);
    }

    public function saveSession(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }
        $restaurant = Restaurant::query()->with('activeSubscription.plan')->find($restaurantId);
        if (!$restaurant) {
            return response()->json(['success' => false, 'message' => 'Restaurant not found.'], 404);
        }
        $denied = PlanEnforcement::ensureHasFeature($restaurant, 'pos', 'Upgrade your plan to use Point of Sale.');
        if ($denied) {
            return $denied;
        }

        $validated = $request->validate([
            'table_id' => ['required', 'integer'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.id' => ['required', 'integer', 'exists:items,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
            'items.*.selected_options' => ['nullable', 'array'],
            'items.*.selected_options.*.id' => ['nullable', 'integer'],
            'discount_type' => ['nullable', 'in:fixed,percent'],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'customer_id' => ['nullable', 'integer'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:60'],
            'customer_address' => ['nullable', 'string', 'max:1000'],
            'delivery_notes' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'line_notes' => ['nullable', 'array'],
            'line_notes.*' => ['nullable', 'string', 'max:500'],
        ]);

        $table = RestaurantTable::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', (int) $validated['table_id'])
            ->first();

        if (!$table) {
            return response()->json(['success' => false, 'message' => 'Table not found.'], 404);
        }

        $computed = $this->computeSessionTotals($restaurantId, $validated);

        $ticketData = [
            'table_id' => (int) $table->id,
            'delivery_type' => 'table',
            'table_label' => $table->label,
            'items' => $validated['items'],
            'discount_type' => $validated['discount_type'] ?? 'fixed',
            'discount_value' => (float) ($validated['discount_value'] ?? 0),
            'customer_id' => $validated['customer_id'] ?? null,
            'customer_name' => $validated['customer_name'] ?? null,
            'customer_phone' => $validated['customer_phone'] ?? null,
            'customer_address' => $validated['customer_address'] ?? null,
            'delivery_notes' => $validated['delivery_notes'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'line_notes' => is_array($validated['line_notes'] ?? null) ? $validated['line_notes'] : [],
            'subtotal' => $computed['subtotal'],
            'total' => $computed['total'],
            'discount_amount' => $computed['discount_amount'],
            'vat_amount' => $computed['vat_amount'],
        ];

        $session = DB::transaction(function () use ($restaurantId, $table, $ticketData, $computed) {
            $lockedTable = RestaurantTable::query()
                ->where('restaurant_id', $restaurantId)
                ->where('id', $table->id)
                ->lockForUpdate()
                ->firstOrFail();

            $session = TableSession::query()
                ->where('restaurant_id', $restaurantId)
                ->where('restaurant_table_id', $lockedTable->id)
                ->where('status', 'open')
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (!$session) {
                $session = TableSession::create([
                    'restaurant_id' => $restaurantId,
                    'restaurant_table_id' => $lockedTable->id,
                    'status' => 'open',
                    'opened_at' => now(),
                ]);
            }

            $session->update([
                'ticket_data' => $ticketData,
                'subtotal' => $computed['subtotal'],
                'total' => $computed['total'],
                'status' => 'open',
                'closed_at' => null,
            ]);

            $lockedTable->update(['status' => 'occupied']);

            return $session->fresh('table');
        });

        return response()->json([
            'success' => true,
            'message' => 'Table order saved.',
            'session' => $this->transformSession($session),
        ]);
    }

    public function showSession(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }

        $session = TableSession::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->with('table')
            ->first();

        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Table session not found.'], 404);
        }

        return response()->json([
            'success' => true,
            'session' => $this->transformSession($session),
        ]);
    }

    public function paySession(Request $request, int $id, PosOrderBuilder $builder)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }

        $validated = $request->validate([
            'cash_received' => ['nullable', 'numeric', 'min:0'],
            'print_after_save' => ['nullable', 'boolean'],
        ]);

        $order = null;
        $session = DB::transaction(function () use ($restaurantId, $id, $builder, $request, $validated, &$order) {
            $lockedSession = TableSession::query()
                ->where('restaurant_id', $restaurantId)
                ->where('id', $id)
                ->with('table')
                ->lockForUpdate()
                ->first();

            if (!$lockedSession || $lockedSession->status !== 'open') {
                throw new HttpResponseException(
                    response()->json(['success' => false, 'message' => 'Open table session not found.'], 404)
                );
            }

            if ($lockedSession->table) {
                RestaurantTable::query()
                    ->where('restaurant_id', $restaurantId)
                    ->where('id', $lockedSession->table->id)
                    ->lockForUpdate()
                    ->first();
            }

            $ticket = is_array($lockedSession->ticket_data) ? $lockedSession->ticket_data : [];
            $items = is_array($ticket['items'] ?? null) ? $ticket['items'] : [];
            if (count($items) === 0) {
                throw new HttpResponseException(
                    response()->json(['success' => false, 'message' => 'Table session has no items to pay.'], 422)
                );
            }

            $payload = [
                'items' => $items,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'cash_received' => array_key_exists('cash_received', $validated) ? $validated['cash_received'] : null,
                'delivery_type' => 'table',
                'table_label' => $ticket['table_label'] ?? $lockedSession->table?->label,
                'discount_type' => $ticket['discount_type'] ?? 'fixed',
                'discount_value' => (float) ($ticket['discount_value'] ?? 0),
                'customer_id' => $ticket['customer_id'] ?? null,
                'customer_name' => $ticket['customer_name'] ?? null,
                'customer_phone' => $ticket['customer_phone'] ?? null,
                'customer_address' => $ticket['customer_address'] ?? null,
                'delivery_notes' => $ticket['delivery_notes'] ?? null,
                'notes' => $this->mergeSessionNotes($ticket),
            ];

            $result = $builder->build($request->user(), $restaurantId, $payload);
            if (!($result['ok'] ?? false) || !($result['order'] ?? null)) {
                throw new HttpResponseException(
                    response()->json([
                        'success' => false,
                        'message' => $result['message'] ?? 'Failed to pay table session.',
                    ], (int) ($result['status'] ?? 422))
                );
            }

            /** @var Order $builtOrder */
            $builtOrder = $result['order'];
            $order = $builtOrder;

            $lockedSession->update([
                'status' => 'paid',
                'order_id' => $builtOrder->id,
                'subtotal' => (float) ($builtOrder->subtotal ?? 0),
                'total' => (float) ($builtOrder->total ?? 0),
                'closed_at' => now(),
            ]);
            if ($lockedSession->table) {
                $lockedSession->table->update(['status' => 'available']);
            }

            return $lockedSession->fresh('table');
        });

        return response()->json([
            'success' => true,
            'message' => 'Table session paid successfully.',
            'order' => $this->transformOrder($order->fresh()->load(['items.options'])),
            'session' => $this->transformSession($session->fresh('table')),
        ]);
    }

    public function cancelSession(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return response()->json(['success' => false, 'message' => 'No restaurant context found for this user.'], 422);
        }

        $session = TableSession::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->with('table')
            ->first();

        if (!$session || $session->status !== 'open') {
            return response()->json(['success' => false, 'message' => 'Open table session not found.'], 404);
        }

        DB::transaction(function () use ($session) {
            $session->update([
                'status' => 'cancelled',
                'closed_at' => now(),
            ]);
            if ($session->table) {
                $session->table->update(['status' => 'available']);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Table session cancelled.',
            'session' => $this->transformSession($session->fresh('table')),
        ]);
    }

    private function computeSessionTotals(int $restaurantId, array $validated): array
    {
        $subtotal = 0.0;
        foreach (($validated['items'] ?? []) as $row) {
            $itemId = (int) ($row['id'] ?? 0);
            $quantity = max(1, (int) ($row['quantity'] ?? 1));
            $item = Item::query()
                ->where('restaurant_id', $restaurantId)
                ->where('id', $itemId)
                ->first();

            if (!$item) {
                continue;
            }

            $selectedIds = collect($row['selected_options'] ?? [])
                ->map(fn ($option) => (int) ($option['id'] ?? 0))
                ->filter(fn ($id) => $id > 0)
                ->unique()
                ->values()
                ->all();

            $optionsTotal = 0.0;
            if (count($selectedIds) > 0) {
                $optionsTotal = (float) Option::query()
                    ->whereIn('id', $selectedIds)
                    ->whereHas('group', function ($query) use ($restaurantId, $itemId) {
                        $query->where('restaurant_id', $restaurantId)
                            ->whereHas('items', function ($itemsQuery) use ($itemId) {
                                $itemsQuery->where('items.id', $itemId);
                            });
                    })
                    ->sum('price');
            }

            $unitPrice = round((float) $item->price + round($optionsTotal, 2), 2);
            $subtotal += round($unitPrice * $quantity, 2);
        }

        $subtotal = round($subtotal, 2);
        $discountType = (string) ($validated['discount_type'] ?? 'fixed');
        $discountValue = max(0, (float) ($validated['discount_value'] ?? 0));
        $discountAmount = $discountType === 'percent'
            ? round($subtotal * (min(100, $discountValue) / 100), 2)
            : round($discountValue, 2);
        $discountAmount = round(min($subtotal, max(0, $discountAmount)), 2);
        $discountedSubtotal = round(max(0, $subtotal - $discountAmount), 2);

        $settings = Setting::query()->where('restaurant_id', $restaurantId)->first();
        $vatConfig = VatSupport::resolveConfig($settings);
        $vatComputation = VatSupport::calculate(
            $discountedSubtotal,
            0.0,
            (bool) ($vatConfig['vat_enabled'] ?? false),
            (float) ($vatConfig['vat_percentage'] ?? 0),
            (bool) ($vatConfig['vat_included_in_prices'] ?? false)
        );

        return [
            'subtotal' => $subtotal,
            'discount_amount' => $discountAmount,
            'vat_amount' => (float) ($vatComputation['vat_amount'] ?? 0),
            'total' => round((float) ($vatComputation['total'] ?? $discountedSubtotal), 2),
        ];
    }

    private function transformTable(RestaurantTable $table): array
    {
        $session = $table->openSession;
        $status = $session ? 'occupied' : 'available';

        if ($table->status !== $status) {
            $table->update(['status' => $status]);
        }

        return [
            'id' => $table->id,
            'label' => $table->label,
            'status' => $status,
            'sort_order' => $table->sort_order,
            'open_session' => $session ? $this->transformSession($session) : null,
        ];
    }

    private function mergeSessionNotes(array $ticket): ?string
    {
        $base = trim((string) ($ticket['notes'] ?? ''));
        $lineNotes = is_array($ticket['line_notes'] ?? null) ? $ticket['line_notes'] : [];
        $normalizedLineNotes = [];
        foreach ($lineNotes as $key => $note) {
            $lineKey = trim((string) $key);
            $lineValue = trim((string) $note);
            if ($lineKey === '' || $lineValue === '') {
                continue;
            }
            $normalizedLineNotes[] = $lineKey . ': ' . $lineValue;
        }

        if (count($normalizedLineNotes) === 0) {
            return $base !== '' ? $base : null;
        }

        $lineNotesSummary = 'Line notes: ' . implode(' | ', $normalizedLineNotes);
        $merged = $base !== '' ? ($base . PHP_EOL . $lineNotesSummary) : $lineNotesSummary;

        return trim($merged) !== '' ? trim($merged) : null;
    }

    private function transformSession(TableSession $session): array
    {
        return [
            'id' => $session->id,
            'restaurant_id' => $session->restaurant_id,
            'restaurant_table_id' => $session->restaurant_table_id,
            'order_id' => $session->order_id,
            'status' => $session->status,
            'subtotal' => isset($session->subtotal) ? (float) $session->subtotal : null,
            'total' => isset($session->total) ? (float) $session->total : null,
            'ticket_data' => is_array($session->ticket_data) ? $session->ticket_data : null,
            'opened_at' => $session->opened_at,
            'closed_at' => $session->closed_at,
            'table' => $session->relationLoaded('table') && $session->table ? [
                'id' => $session->table->id,
                'label' => $session->table->label,
                'status' => $session->table->status,
            ] : null,
        ];
    }

    private function transformOrder($order): array
    {
        $latestPaymentTransaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->latest()
            ->first();
        $currency = $this->resolveOrderCurrencyCode($order, $latestPaymentTransaction);

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'customer_id' => $order->customer_id,
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'delivery_type' => $order->delivery_type,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'currency' => $currency,
            'status' => $order->status,
            'table_number' => $order->table_number,
            'notes' => $order->notes,
            'subtotal' => (float) ($order->subtotal ?? 0),
            'discount_type' => $order->discount_type ?? 'fixed',
            'discount_value' => isset($order->discount_value) ? (float) $order->discount_value : 0.0,
            'discount_amount' => (float) ($order->discount_amount ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 0),
            'vat_enabled' => (bool) ($order->vat_enabled ?? false),
            'vat_label' => (string) ($order->vat_label ?? 'VAT'),
            'vat_percentage' => (float) ($order->vat_percentage ?? 0),
            'vat_amount' => (float) ($order->vat_amount ?? 0),
            'subtotal_before_vat' => (float) ($order->subtotal_before_vat ?? (float) ($order->subtotal ?? 0)),
            'total_before_vat' => (float) ($order->total_before_vat ?? ((float) ($order->subtotal ?? 0) + (float) ($order->delivery_fee ?? 0))),
            'vat_included_in_prices' => (bool) ($order->vat_included_in_prices ?? false),
            'total' => (float) ($order->total ?? 0),
            'source' => $order->source ?? null,
            'served_by_user_id' => $order->served_by_user_id ?? null,
            'cash_received' => isset($order->cash_received) ? (float) $order->cash_received : null,
            'cash_change' => isset($order->cash_change) ? (float) $order->cash_change : null,
            'created_at' => $order->created_at,
            'items' => $order->items->map(function ($item) {
                return [
                    'id' => $item->id,
                    'name' => $item->item_name,
                    'item_name' => $item->item_name,
                    'quantity' => (int) ($item->quantity ?? 1),
                    'unit_price' => (float) ($item->unit_price ?? $item->price ?? 0),
                    'price' => (float) ($item->price ?? 0),
                    'total_price' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                    'subtotal' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                    'options' => $item->options->map(function ($option) {
                        return [
                            'id' => $option->id,
                            'name' => $option->option_name ?? null,
                            'option_name' => $option->option_name ?? null,
                            'group_name' => $option->group_name ?? null,
                            'price' => isset($option->price) ? (float) $option->price : null,
                        ];
                    })->values(),
                ];
            })->values(),
            'payment_transaction' => $latestPaymentTransaction ? [
                'id' => $latestPaymentTransaction->id,
                'status' => $latestPaymentTransaction->status,
                'payment_method' => $latestPaymentTransaction->payment_method,
                'provider' => $latestPaymentTransaction->provider,
                'amount' => (float) ($latestPaymentTransaction->amount ?? 0),
                'currency' => $this->resolveTransactionCurrencyCode(
                    $latestPaymentTransaction,
                    $order->restaurant_id ? (int) $order->restaurant_id : null
                ),
            ] : null,
        ];
    }

    private function resolveRestaurantId($user): ?int
    {
        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            return (int) $user->restaurant_id;
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurantId = Restaurant::query()
                ->where('owner_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurantId = Restaurant::query()
                ->where('user_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        return null;
    }
}
