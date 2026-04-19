import { getStatusBadgeClass, formatMoney } from "../../utils/orderHelpers";
import { openWhatsApp } from "../../utils/whatsapp";

export default function OrderDetailsModal({
  selectedOrder,
  selectedItems,
  detailsLoading,
  closeModal,
  selectedStatus,
  setSelectedStatus,
  handleStatusUpdate,
  statusLoading,
}) {
  if (!selectedOrder) return null;

  const safeSelectedItems = Array.isArray(selectedItems) ? selectedItems : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {selectedOrder.order_number || `Order #${selectedOrder.id}`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Full order details and status management
            </p>
          </div>

          <button onClick={closeModal} className="btn-secondary">
            Close
          </button>
        </div>

        {detailsLoading ? (
          <div className="mt-6 card p-6 text-slate-500">Loading details...</div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="card p-5">
                <div className="text-sm font-medium text-slate-400">
                  Customer
                </div>
                <div className="mt-2 text-lg font-bold text-slate-900">
                  {selectedOrder.customer_name || "Guest"}
                </div>
                <div className="mt-2 text-sm text-slate-500">
                  Phone: {selectedOrder.customer_phone || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Address: {selectedOrder.customer_address || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Delivery Type: {selectedOrder.delivery_type || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Payment Method: {selectedOrder.payment_method || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Payment Status: {selectedOrder.payment_status || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Table Number: {selectedOrder.table_number || "--"}
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  Notes: {selectedOrder.notes || "--"}
                </div>
              </div>

              <div className="card p-5">
                <div className="text-sm font-medium text-slate-400">
                  Status Management
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <select
                    className="input flex-1"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                  >
                    <option value="pending">pending</option>
                    <option value="confirmed">confirmed</option>
                    <option value="preparing">preparing</option>
                    <option value="ready">ready</option>
                    <option value="completed">completed</option>
                    <option value="cancelled">cancelled</option>
                  </select>

                  <button
                    onClick={handleStatusUpdate}
                    disabled={statusLoading}
                    className="btn-primary"
                  >
                    {statusLoading ? "Saving..." : "Update Status"}
                  </button>
                </div>

                <div className="mt-4">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(
                      selectedOrder.status
                    )}`}
                  >
                    Current: {selectedOrder.status || "pending"}
                  </span>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsApp(selectedOrder, safeSelectedItems, {
                        mode: "full",
                      })
                    }
                    className="w-full rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700 transition hover:border-green-300 hover:bg-green-100"
                  >
                    WhatsApp Full Order
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="card p-5">
                <div className="text-sm font-medium text-slate-400">
                  Order Items
                </div>

                {safeSelectedItems.length === 0 ? (
                  <div className="mt-4 text-sm text-slate-500">
                    No items found for this order.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {safeSelectedItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                      >
                        <div className="font-semibold text-slate-900">
                          {item.item_name || item.name || "Item"}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          Quantity: {item.quantity}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          Price: {formatMoney(item.price)}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          Subtotal: {formatMoney(item.subtotal)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card p-5">
                <div className="text-sm font-medium text-slate-400">
                  Financial Summary
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(selectedOrder.subtotal)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Delivery Fee</span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(selectedOrder.delivery_fee)}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
                  <span className="font-semibold text-slate-700">Total</span>
                  <span className="text-xl font-extrabold text-slate-900">
                    {formatMoney(selectedOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}