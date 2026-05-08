# Address Data Contract (Osdoo)

Last updated: April 26, 2026

This document defines the production contract for delivery address data across:

- Discover
- Public menu/shop
- Checkout/Grocery checkout
- Public order tracking/success pages
- Owner orders
- Driver orders
- Customer saved addresses

The goal is to keep one stable, backward-compatible address model across frontend state, API payloads, order snapshots, and UI display.

## 1) Frontend Address Object Shape

Canonical frontend shape (normalized by `normalizeDeliveryLocation`):

```ts
{
  id: string,
  address_id: number | null,
  label: string,
  address: string,
  address_line: string,
  city: string,
  street: string,
  building: string,
  floor: string,
  apartment: string,
  delivery_note: string,
  instructions: string,
  receiver_name: string,
  receiver_phone: string,
  lat: number | null,
  lng: number | null,
  source: "current_location" | "saved_address" | "manual_pin" | "manual_address" | string
}
```

Notes:

- `street` aliases `address_line`.
- `apartment` aliases `floor`.
- `instructions` aliases `delivery_note`.
- `lat/lng` are internal state only (never customer-visible inputs).

## 2) Guest localStorage Shape

Storage key: `osdoo_delivery_location`

- Stored value is the normalized object above.
- Invalid/empty objects are removed.
- Read/write helpers:
  - `readDeliveryLocationStorage()`
  - `writeDeliveryLocationStorage()`
  - `clearDeliveryLocationStorage()`

## 3) Customer Saved Address Shape (Account API)

Backend model fields (`Address`):

```ts
{
  id: number,
  user_id: number,
  label: string | null,
  address_line: string,
  phone_number: string,
  city: string | null,
  lat: number | null,
  lng: number | null,
  building: string | null,
  floor: string | null,
  note: string | null
}
```

Frontend mapping:

- `mapSavedAddressToDeliveryLocation(address)` converts this to canonical frontend shape.

## 4) Checkout Payload Fields

Checkout (`CheckoutPage`) and grocery checkout (`GroceryCheckoutPage`) submit additive, backward-compatible fields to `POST /api/public/orders/{slug}`:

Core:

- `customer_name`
- `customer_phone`
- `customer_email` (restaurant checkout)
- `customer_address`
- `delivery_type` (`delivery`/`pickup`/`table`)
- `payment_method`
- `notes`
- `items`

Address + receiver:

- `delivery_address`
- `delivery_address_line`
- `delivery_city`
- `delivery_instructions`
- `delivery_note`
- `receiver_name`
- `receiver_phone`
- `street`
- `delivery_street`
- `building`
- `delivery_building`
- `apartment`
- `delivery_apartment`
- `delivery_floor`

Saved address and coordinates:

- `address_id` (authenticated customers)
- `delivery_lat`
- `delivery_lng`

Legacy coordinate aliases also supported by backend:

- `delivery_latitude`, `delivery_longitude`
- `customer_latitude`, `customer_longitude`
- `customer_lat`, `customer_lng`

## 5) Backend Accepted Fields (PublicOrderController)

`PublicOrderController@store` validates and accepts all fields listed above, including aliases, without breaking older clients.

Important behavior:

- Delivery requires address context (`customer_address` effective value).
- If `address_id` is provided by authenticated customer, ownership is enforced.
- Delivery fee and distance are computed server-side.

## 6) Order Snapshot Fields (Order Source of Truth)

Persisted on `orders` and used as post-checkout source of truth:

- `delivery_address_id`
- `delivery_address_line`
- `delivery_city`
- `delivery_lat`
- `delivery_lng`
- `delivery_building`
- `delivery_floor`
- `delivery_note`
- `customer_address`

Saved-address snapshot helper:

- `Order::deliverySnapshotFromAddress(Address $address)`

## 7) Display Formatter Fields

Shared frontend formatter utility:

- `src/utils/orderDeliveryAddress.js`

Formatters:

- `formatOrderDeliveryAddress(order)`
- `formatOrderReceiverSummary(order)`
- `formatOrderDeliveryNote(order)`

Field precedence:

- Address prefers `delivery_city + delivery_address_line + delivery_building + delivery_floor`, then `customer_address`.
- Receiver uses `customer_name` + `customer_phone`.
- Note uses `delivery_note`, fallback `notes`.

## 8) Where Address Appears in UI

Customer/public:

- `TrackOrderPage`
- `OrderSuccessPage`

Owner:

- `dashboard/OrdersPage` (order detail modal)

Driver:

- `driver/DriverOrdersPage`

Address entry/edit:

- `DeliveryLocationSheet` + `CustomerAddressForm`
- `account/AccountAddressesPage`
- `CheckoutPage`
- `public/GroceryCheckoutPage`

## 9) Contract Rules

1. `lat/lng` are never shown as editable customer inputs.
2. Map picker/GPS sets `lat/lng` internally.
3. After checkout, order snapshot fields are the source of truth for display/tracking.
4. Public broadcast events must not include sensitive address/driver/payment detail payloads.
5. Driver delivery details are visible only in authenticated driver flows scoped to assigned/accessible orders.
6. Backward-compatible aliases remain accepted unless a migration plan explicitly removes them.

