import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LockedFeaturePage from "../components/LockedFeaturePage";
import PosModifierModal from "../components/pos/PosModifierModal";
import PosPaymentModal from "../components/pos/PosPaymentModal";
import PosReceiptModal from "../components/pos/PosReceiptModal";
import PosReviewModal from "../components/pos/PosReviewModal";
import { PosCartProvider, usePosCart } from "../context/PosCartContext";
import { PosSettingsProvider, usePosSettings } from "../context/PosSettingsContext";
import usePosMenu from "../hooks/usePosMenu";
import OrderListPanel from "../components/pos/OrderListPanel";
import { getOrders } from "../services/orderService";
import {
  createPosOrder,
  createPosTable,
  getPosTableSession,
  getPosTables,
  getItemOptionGroups,
  payPosTableSession,
  savePosTableSession,
  searchPosCustomersByPhone,
} from "../services/posService";
import { getSettings } from "../services/settingsService";
import { getStoredRestaurant, getStoredUser } from "../utils/authStorage";
import {
  BUSINESS_MODES,
  isHybridMode,
  isRetailBusinessMode,
  resolveBusinessMode,
} from "../utils/businessMode";
import {
  formatMoney,
  getPrimaryCurrencyCode,
  resolveCurrencyCode,
} from "../utils/currency";
import { hasFeature, isPlanFeatureDeniedError } from "../utils/planAccess";
import OrderPanel from "./OrderPanel";
import PosCreateCustomerModal from "./PosCreateCustomerModal";
import PosCustomerPanel from "./PosCustomerPanel";
import PosHeader from "./PosHeader";
import PosSettingsWorkspace from "./PosSettingsWorkspace";
import PosSidebarNav from "./PosSidebarNav";
import ProductCatalog from "./ProductCatalog";
import { playPosQrAlertSound } from "./posAlertSound";

function buildLineBasePrice(line) {
  const selectedOptions = Array.isArray(line?.selected_options)
    ? line.selected_options
    : [];
  const optionsTotal = selectedOptions.reduce(
    (sum, option) => sum + Number(option?.price || 0),
    0
  );
  const explicit = Number(line?.base_price);
  if (Number.isFinite(explicit)) return explicit;
  const unitPrice = Number(line?.unit_price || 0);
  return Number((unitPrice - optionsTotal).toFixed(2));
}

function PosWorkspace() {
  const { items, categories, brands, loading, error, reload } = usePosMenu();
  const {
    lines,
    itemCount,
    subtotal,
    total,
    addItem,
    increaseQuantity,
    decreaseQuantity,
    removeLine,
    clearAll,
  } = usePosCart();
  const posSettings = usePosSettings();
  const restaurant = getStoredRestaurant();
  const user = getStoredUser();
  const businessMode = resolveBusinessMode(
    posSettings?.business_mode ?? restaurant?.business_mode
  );
  const supportsDineIn =
    businessMode === BUSINESS_MODES.RESTAURANT || isHybridMode(businessMode);
  const supportsBrandFilter =
    isRetailBusinessMode(businessMode) || isHybridMode(businessMode);
  const diningOptions = useMemo(() => {
    if (supportsDineIn && supportsBrandFilter) {
      return [
        { value: "counter", label: "Counter" },
        { value: "dine_in", label: "Dine-in" },
        { value: "pickup", label: "Pickup" },
        { value: "delivery", label: "Delivery" },
      ];
    }
    if (supportsDineIn) {
      return [
        { value: "counter", label: "Counter" },
        { value: "dine_in", label: "Dine-in" },
        { value: "delivery", label: "Delivery" },
      ];
    }
    return [
      { value: "counter", label: "Counter" },
      { value: "pickup", label: "Pickup" },
      { value: "delivery", label: "Delivery" },
    ];
  }, [supportsBrandFilter, supportsDineIn]);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [quickTab, setQuickTab] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [diningMode, setDiningMode] = useState("counter");
  const [tableLabel, setTableLabel] = useState("POS");
  const [activeTab, setActiveTab] = useState("pos");
  const [customerPanelOpen, setCustomerPanelOpen] = useState(false);
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [lineNotes, setLineNotes] = useState({});
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerSearchError, setCustomerSearchError] = useState("");
  const [customerSearchLoading, setCustomerSearchLoading] = useState(false);
  const [customerResults, setCustomerResults] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [deliveryDetails, setDeliveryDetails] = useState({
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    delivery_notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [pendingItemId, setPendingItemId] = useState(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [receiptState, setReceiptState] = useState({
    open: false,
    order: null,
    autoPrint: false,
  });
  const [modifierState, setModifierState] = useState({
    open: false,
    item: null,
    groups: [],
    currency: null,
    loading: false,
    error: null,
  });
  const [qrOrders, setQrOrders] = useState([]);
  const [draftOrders, setDraftOrders] = useState([]);
  const [tabLoading, setTabLoading] = useState({ qr: false, draft: false });
  const [tabError, setTabError] = useState({ qr: "", draft: "" });
  const [qrNewBadge, setQrNewBadge] = useState(0);
  const [tableRows, setTableRows] = useState([]);
  const [tableLoading, setTableLoading] = useState(false);
  const [tableError, setTableError] = useState("");
  const [newTableLabel, setNewTableLabel] = useState("");
  const [activeTableSessionId, setActiveTableSessionId] = useState(null);
  const [discountType, setDiscountType] = useState("fixed");
  const [discountValue, setDiscountValue] = useState("");
  const paymentTotalRef = useRef(0);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const firstQrPollRef = useRef(true);
  const knownQrOrderIdsRef = useRef(new Set());

  const currency = getPrimaryCurrencyCode(posSettings);
  const rawSubtotal = Number(subtotal || 0);
  const rawDiscountInput = Number(discountValue || 0);
  const normalizedDiscountInput = Number.isFinite(rawDiscountInput)
    ? Math.max(0, rawDiscountInput)
    : 0;
  const discountAmount =
    discountType === "percent"
      ? (rawSubtotal * Math.min(100, normalizedDiscountInput)) / 100
      : normalizedDiscountInput;
  const clampedDiscount = Math.min(rawSubtotal, discountAmount);
  const discountBase = Math.max(0, rawSubtotal - clampedDiscount);
  const vatEnabled = Boolean(posSettings?.enable_vat);
  const vatLabel = String(posSettings?.vat_label || "VAT").trim() || "VAT";
  const vatPercentRaw = Number(posSettings?.vat_percentage || 0);
  const vatPercent = Number.isFinite(vatPercentRaw) ? Math.max(0, vatPercentRaw) : 0;
  const vatIncludedInPrices = Boolean(posSettings?.vat_included_in_prices);
  const vatAmount = vatEnabled
    ? vatIncludedInPrices
      ? discountBase - discountBase / (1 + vatPercent / 100)
      : discountBase * (vatPercent / 100)
    : 0;
  const grandTotal = vatEnabled && !vatIncludedInPrices ? discountBase + vatAmount : discountBase;
  const totalLabel = formatMoney(Number(grandTotal || 0), currency);
  const orderNumber = useMemo(() => {
    const raw = receiptState?.order?.order_number;
    if (raw === null || raw === undefined || raw === "") return "—";
    return String(raw);
  }, [receiptState?.order?.order_number]);
  const selectableTableOptions = useMemo(() => {
    const options = tableRows.map((row) => ({
      value: row?.label || "",
      label: row?.label || "",
    })).filter((opt) => opt.value);
    return options.length > 0 ? options : [{ value: "POS", label: "POS" }];
  }, [tableRows]);

  useEffect(() => {
    if (!diningOptions.some((option) => option.value === diningMode)) {
      setDiningMode(diningOptions[0]?.value || "counter");
    }
  }, [diningMode, diningOptions]);

  useEffect(() => {
    if (!supportsBrandFilter && selectedBrand !== "all") {
      setSelectedBrand("all");
    }
  }, [selectedBrand, supportsBrandFilter]);

  useEffect(() => {
    if (!supportsDineIn && activeTab === "table") {
      setActiveTab("pos");
    }
  }, [activeTab, supportsDineIn]);

  const loadTables = useCallback(async () => {
    setTableLoading(true);
    setTableError("");
    try {
      const data = await getPosTables();
      const rows = Array.isArray(data?.tables) ? data.tables : [];
      setTableRows(rows);
      if (rows.length > 0) {
        const currentExists = rows.some(
          (row) => String(row?.label || "") === String(tableLabel || "")
        );
        if (!currentExists) {
          setTableLabel(rows[0].label || "POS");
        }
      }
    } catch (err) {
      setTableError(err?.response?.data?.message || err?.message || "Failed to load tables.");
      setTableRows([]);
    } finally {
      setTableLoading(false);
    }
  }, [tableLabel]);

  const loadDraftIntoTicket = useCallback((session) => {
    const ticket = session?.ticket_data && typeof session.ticket_data === "object"
      ? session.ticket_data
      : {};
    const draftLines = Array.isArray(ticket?.items) ? ticket.items : [];
    if (!session || draftLines.length === 0) return false;

    clearAll();
    draftLines.forEach((line) => {
      const item = {
        id: Number(line?.id),
        name: line?.name || "Item",
        image: line?.image || null,
        price: Number(line?.base_price || line?.price || 0),
      };
      addItem(item, {
        quantity: Math.max(1, Number(line?.quantity || 1)),
        selected_options: Array.isArray(line?.selected_options)
          ? line.selected_options
          : [],
      });
    });

    setLineNotes(
      ticket?.line_notes && typeof ticket.line_notes === "object"
        ? ticket.line_notes
        : {}
    );
    setDiningMode("dine_in");
    setTableLabel(ticket?.table_label || session?.table?.label || "POS");
    setSelectedCustomer(ticket?.customer_id ? {
      id: Number(ticket.customer_id),
      name: ticket.customer_name || "",
      phone: ticket.customer_phone || "",
      address: ticket.customer_address || "",
    } : null);
    setDeliveryDetails(
      {
        customer_name: ticket?.customer_name || "",
        customer_phone: ticket?.customer_phone || "",
        customer_address: ticket?.customer_address || "",
        delivery_notes: ticket?.delivery_notes || "",
      }
    );
    setDiscountType(ticket?.discount_type || "fixed");
    setDiscountValue(String(ticket?.discount_value ?? ""));
    setOrderSearch("");
    setActionError("");
    setActiveTableSessionId(session?.id || null);
    setActiveTab("pos");
    return true;
  }, [addItem, clearAll]);

  const saveCurrentAsTableDraft = useCallback(async () => {
    if (diningMode !== "dine_in" || !Array.isArray(lines) || lines.length === 0) return;
    const currentTable = tableRows.find(
      (row) => String(row?.label || "") === String(tableLabel || "")
    );
    if (!currentTable?.id) {
      setActionError("Please create/select a real table before saving dine-in order.");
      return;
    }
    try {
      setSubmitting(true);
      setActionError("");
      await savePosTableSession({
        table_id: Number(currentTable.id),
        items: lines.map((line) => ({
          id: Number(line?.itemId),
          quantity: Number(line?.quantity) || 1,
          selected_options: Array.isArray(line?.selected_options)
            ? line.selected_options.map((opt) => ({
                id: Number(opt?.id),
                name: opt?.name || null,
                price: Number(opt?.price || 0),
                group_name: opt?.group_name || null,
              }))
            : [],
        })),
        line_notes: lineNotes,
        discount_type: discountType,
        discount_value: Number(normalizedDiscountInput.toFixed(2)),
        customer_id: selectedCustomer?.id ? Number(selectedCustomer.id) : undefined,
        customer_name: selectedCustomer?.name || deliveryDetails.customer_name || undefined,
        customer_phone: selectedCustomer?.phone || deliveryDetails.customer_phone || undefined,
        customer_address: selectedCustomer?.address || deliveryDetails.customer_address || undefined,
        delivery_notes: deliveryDetails.delivery_notes || undefined,
      });
    } catch (err) {
      setActionError(
        err?.response?.data?.message || err?.message || "Failed to save table order."
      );
      setSubmitting(false);
      return;
    }

    clearAll();
    setLineNotes({});
    setOrderSearch("");
    setCustomerSearch("");
    setCustomerSearchError("");
    setCustomerSearchLoading(false);
    setCustomerResults([]);
    setSelectedCustomer(null);
    setDeliveryDetails({
      customer_name: "",
      customer_phone: "",
      customer_address: "",
      delivery_notes: "",
    });
    setActionError("");
    setPaymentError(null);
    setPaymentOpen(false);
    setReviewOpen(false);
    setDiscountType("fixed");
    setDiscountValue("");
    setReceiptState({ open: false, order: null, autoPrint: false });
    setActiveTableSessionId(null);
    setDiningMode("dine_in");
    setActiveTab("table");
    setSubmitting(false);
    await loadTables();
  }, [
    diningMode,
    lines,
    tableLabel,
    tableRows,
    discountType,
    discountValue,
    selectedCustomer,
    deliveryDetails,
    clearAll,
    normalizedDiscountInput,
  ]);

  const resetTicket = useCallback(() => {
    clearAll();
    setLineNotes({});
    setOrderSearch("");
    setCustomerSearch("");
    setCustomerSearchError("");
    setCustomerSearchLoading(false);
    setCustomerResults([]);
    setSelectedCustomer(null);
    setDeliveryDetails({
      customer_name: "",
      customer_phone: "",
      customer_address: "",
      delivery_notes: "",
    });
    setActionError("");
    setPaymentError(null);
    setPaymentOpen(false);
    setReviewOpen(false);
    setDiscountType("fixed");
    setDiscountValue("");
    setReceiptState({ open: false, order: null, autoPrint: false });
    setActiveTableSessionId(null);
    setModifierState({
      open: false,
      item: null,
      groups: [],
      currency: null,
      loading: false,
      error: null,
    });
  }, [clearAll]);

  const handleDeliveryDetailChange = useCallback((field, value) => {
    setDeliveryDetails((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleNoteChange = useCallback((cartLineId, value) => {
    setLineNotes((prev) => ({ ...prev, [cartLineId]: value }));
  }, []);

  const buildLineNoteSummary = useCallback(() => {
    const notes = [];
    lines.forEach((line) => {
      const note = String(lineNotes[line.cartLineId] || "").trim();
      if (!note) return;
      notes.push(`${line.name}: ${note}`);
    });
    return notes.join(" | ");
  }, [lines, lineNotes]);

  const resolveTableLabel = useCallback(() => {
    if (diningMode === "dine_in") {
      return tableLabel || "POS";
    }
    if (diningMode === "pickup") {
      return "PICKUP";
    }
    if (diningMode === "delivery") {
      return "DELIVERY";
    }
    return "POS";
  }, [diningMode, tableLabel]);

  const resolveDeliveryType = useCallback(() => {
    if (diningMode === "delivery") return "delivery";
    if (diningMode === "pickup") return "pickup";
    return "table";
  }, [diningMode]);

  const buildPayload = useCallback(
    (paymentStatus, cashReceived = null) => {
      const lineNoteSummary = buildLineNoteSummary();
      const notes = [
        `Order mode: ${diningMode}`,
        lineNoteSummary ? `Line notes: ${lineNoteSummary}` : "",
        diningMode === "delivery" && deliveryDetails.delivery_notes
          ? `Delivery notes: ${String(deliveryDetails.delivery_notes).trim()}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const trimmedDeliveryName = String(deliveryDetails.customer_name || "").trim();
      const trimmedDeliveryPhone = String(deliveryDetails.customer_phone || "").trim();
      const trimmedDeliveryAddress = String(deliveryDetails.customer_address || "").trim();

      return {
        items: lines.map((line) => ({
          id: Number(line?.itemId),
          quantity: Number(line?.quantity) || 1,
          selected_options: Array.isArray(line?.selected_options)
            ? line.selected_options
                .map((opt) => ({ id: Number(opt?.id) }))
                .filter((opt) => Number.isFinite(opt.id) && opt.id > 0)
            : [],
        })),
        payment_method: "cash",
        payment_status: paymentStatus,
        customer_id: selectedCustomer?.id ? Number(selectedCustomer.id) : undefined,
        customer_name: diningMode === "delivery" ? trimmedDeliveryName || undefined : undefined,
        customer_phone: diningMode === "delivery" ? trimmedDeliveryPhone || undefined : undefined,
        customer_address: diningMode === "delivery" ? trimmedDeliveryAddress || undefined : undefined,
        delivery_notes: diningMode === "delivery"
          ? String(deliveryDetails.delivery_notes || "").trim() || undefined
          : undefined,
        delivery_type: resolveDeliveryType(),
        cash_received:
          paymentStatus === "paid" && cashReceived !== null
            ? Number(cashReceived.toFixed(2))
            : undefined,
        discount_type: discountType,
        discount_value: Number(normalizedDiscountInput.toFixed(2)),
        table_label: resolveDeliveryType() === "table" ? resolveTableLabel() : undefined,
        notes,
      };
    },
    [
      lines,
      diningMode,
      selectedCustomer,
      deliveryDetails,
      buildLineNoteSummary,
      resolveTableLabel,
      resolveDeliveryType,
      discountType,
      normalizedDiscountInput,
    ]
  );

  const reportBlockedAction = useCallback(
    (action, reason) => {
      console.warn(`[POS Action] ${action} blocked`, {
        reason,
        itemCount: lines.length,
        diningMode,
        submitting,
        activeTableSessionId,
      });
      setActionError(reason);
      if (typeof window !== "undefined" && typeof window.alert === "function") {
        window.alert(reason);
      }
    },
    [activeTableSessionId, diningMode, lines.length, submitting]
  );

  const submitOrder = useCallback(
    async ({
      paymentStatus,
      cashReceived = null,
      openReceipt = false,
      printAfterSave = false,
    }) => {
      if (!Array.isArray(lines) || lines.length === 0) {
        reportBlockedAction("submitOrder", "Add items to the ticket before submitting.");
        return;
      }
      if (submitting) {
        console.warn("[POS Action] submitOrder blocked", {
          reason: "submission already in progress",
        });
        return;
      }

      setSubmitting(true);
      setActionError("");
      setPaymentError(null);

      try {
        let createdOrder = null;
        if (activeTableSessionId && paymentStatus === "paid") {
          const data = await payPosTableSession(activeTableSessionId, {
            cash_received: cashReceived,
          });
          createdOrder = data?.order ?? null;
          setActiveTableSessionId(null);
          void loadTables();
        } else {
          const payload = buildPayload(paymentStatus, cashReceived);
          const data = await createPosOrder(payload);
          createdOrder = data?.order ?? null;
        }

        resetTicket();
        if (openReceipt || (printAfterSave && createdOrder)) {
          setReceiptState({
            open: true,
            order: createdOrder,
            autoPrint: Boolean(printAfterSave),
          });
        } else if ((openReceipt || printAfterSave) && !createdOrder) {
          setActionError("Order was submitted, but receipt data was unavailable.");
        }
      } catch (err) {
        if (isPlanFeatureDeniedError(err)) {
          setActionError(
            String(err?.response?.data?.message || "Plan does not allow POS actions.")
          );
        } else {
          const msg =
            err?.response?.data?.message ||
            (err?.response?.data?.errors
              ? Object.values(err.response.data.errors).flat().join(" ")
              : null) ||
            err?.message ||
            "Failed to submit POS order.";
          setActionError(msg);
          setPaymentError(msg);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [lines, submitting, buildPayload, resetTicket, activeTableSessionId, loadTables]
  );

  const handleAddProduct = useCallback(
    async (item) => {
      if (!item || item.id == null || pendingItemId !== null) return;

      const optionGroupsCount = Number(item?.option_groups_count || 0);
      if (!Number.isFinite(optionGroupsCount) || optionGroupsCount <= 0) {
        addItem(item);
        return;
      }

      const itemId = Number(item.id);
      setPendingItemId(itemId);

      try {
        const response = await getItemOptionGroups(itemId);
        const groups = Array.isArray(response?.groups) ? response.groups : [];
        const itemCurrency = resolveCurrencyCode(
          response?.currency,
          item?.currency,
          getPrimaryCurrencyCode(posSettings)
        );

        if (groups.length === 0) {
          addItem(item);
          return;
        }

        setModifierState({
          open: true,
          item,
          groups,
          currency: itemCurrency,
          loading: false,
          error: null,
        });
      } catch {
        // Modifier fetch failed — add the item without modifiers so the
        // ticket is never silently blocked by a failing option-groups call.
        addItem(item);
      } finally {
        setPendingItemId(null);
      }
    },
    [addItem, pendingItemId, posSettings]
  );

  const searchCustomers = useCallback(async () => {
    const q = String(customerSearch || "").trim();
    if (!q) {
      setCustomerResults([]);
      setCustomerSearchError("");
      return;
    }

    setCustomerSearchLoading(true);
    setCustomerSearchError("");
    try {
      const results = await searchPosCustomersByPhone(q);
      setCustomerResults(Array.isArray(results) ? results : []);
      if (!Array.isArray(results) || results.length === 0) {
        setCustomerSearchError("No customer found. You can continue with guest details.");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to search customers.";
      setCustomerSearchError(msg);
      setCustomerResults([]);
    } finally {
      setCustomerSearchLoading(false);
    }
  }, [customerSearch]);

  const selectCustomer = useCallback((customer) => {
    if (!customer) return;
    setSelectedCustomer(customer);
    setCustomerResults([]);
    setCustomerSearchError("");
    setCustomerPanelOpen(false);
    setDeliveryDetails((prev) => ({
      ...prev,
      customer_name: customer?.name || prev.customer_name || "",
      customer_phone: customer?.phone || prev.customer_phone || "",
      customer_address: customer?.address || prev.customer_address || "",
    }));
  }, []);

  const handleCustomerCreated = useCallback((customer, extra = {}) => {
    if (!customer) return;
    setCreateCustomerOpen(false);
    setSelectedCustomer(customer);
    setDeliveryDetails((prev) => ({
      ...prev,
      customer_name: customer?.name || prev.customer_name || "",
      customer_phone: customer?.phone || prev.customer_phone || "",
      customer_address: customer?.address || prev.customer_address || "",
      delivery_notes:
        String(extra?.delivery_notes || "").trim() || prev.delivery_notes || "",
    }));
  }, []);

  const goTab = useCallback((tab) => {
    if (tab !== "pos") {
      setCustomerPanelOpen(false);
    }
    setActiveTab(tab);
  }, []);

  const clearSelectedCustomer = useCallback(() => {
    setSelectedCustomer(null);
  }, []);

  const openTableDraft = useCallback(async (tableRow, { payNow = false } = {}) => {
    const sessionId = tableRow?.open_session?.id;
    if (!sessionId) return;
    let session = null;
    try {
      const data = await getPosTableSession(sessionId);
      session = data?.session || null;
    } catch (err) {
      setActionError(err?.response?.data?.message || err?.message || "Failed to open table ticket.");
      return;
    }
    if (!loadDraftIntoTicket(session)) return;
    if (payNow) {
      paymentTotalRef.current = Number(session?.total || 0);
      window.setTimeout(() => {
        setPaymentError(null);
        setPaymentOpen(true);
      }, 0);
    }
  }, [loadDraftIntoTicket]);

  const closeModifierModal = useCallback(() => {
    setModifierState({
      open: false,
      item: null,
      groups: [],
      currency: null,
      loading: false,
      error: null,
    });
  }, []);

  const confirmModifiers = useCallback(
    (selectedOptions) => {
      if (!modifierState.item) {
        closeModifierModal();
        return;
      }

      addItem(modifierState.item, {
        selected_options: Array.isArray(selectedOptions) ? selectedOptions : [],
      });
      closeModifierModal();
    },
    [modifierState.item, addItem, closeModifierModal]
  );

  const onBillPayment = useCallback(() => {
    if (submitting) {
      console.warn("[POS Action] Bill & Payment blocked", {
        reason: "submission already in progress",
      });
      return;
    }
    if (lines.length === 0) {
      reportBlockedAction("Bill & Payment", "Add items to the ticket before billing.");
      return;
    }
    paymentTotalRef.current = Number(grandTotal || 0);
    setPaymentError(null);
    setActionError("");
    setPaymentOpen(true);
  }, [diningMode, grandTotal, lines.length, reportBlockedAction, submitting]);

  const openReviewOrder = useCallback(() => {
    if (lines.length === 0) {
      reportBlockedAction(
        "Review order",
        "Add items to the ticket before reviewing the order."
      );
      return;
    }
    setActionError("");
    setReviewOpen(true);
  }, [lines.length, reportBlockedAction, submitting]);

  const continueReviewToPayment = useCallback(() => {
    setReviewOpen(false);
    onBillPayment();
  }, [onBillPayment]);

  const onConfirmPayment = useCallback(
    async (cashReceived) => {
      if (!Number.isFinite(Number(cashReceived))) {
        setPaymentError("Invalid cash received amount.");
        return;
      }
      const received = Number(cashReceived);
      await submitOrder({
        paymentStatus: "paid",
        cashReceived: received,
        openReceipt: true,
        printAfterSave: false,
      });
      setPaymentOpen(false);
    },
    [submitOrder]
  );

  const onBillPrint = useCallback(async () => {
    if (submitting) {
      console.warn("[POS Action] Bill & Print blocked", {
        reason: "submission already in progress",
      });
      return;
    }
    if (lines.length === 0) {
      reportBlockedAction(
        "Bill & Print",
        "Add items to the ticket before billing and printing."
      );
      return;
    }
    setActionError("");
    await submitOrder({
      paymentStatus: "paid",
      cashReceived: null,
      openReceipt: false,
      printAfterSave: true,
    });
  }, [diningMode, lines.length, reportBlockedAction, submitOrder, submitting]);

  const onDraft = useCallback(async () => {
    if (submitting) {
      console.warn("[POS Action] Draft blocked", {
        reason: "submission already in progress",
      });
      return;
    }
    if (lines.length === 0) {
      reportBlockedAction("Draft", "Add items to the ticket before saving a draft.");
      return;
    }
    setActionError("");
    if (diningMode === "dine_in") {
      const currentTable = tableRows.find(
        (row) => String(row?.label || "") === String(tableLabel || "")
      );
      if (!currentTable?.id) {
        reportBlockedAction(
          "Draft",
          "Dine-in requires selecting an existing backend table."
        );
        return;
      }
      saveCurrentAsTableDraft();
      return;
    }
    await submitOrder({
      paymentStatus: "unpaid",
      cashReceived: null,
      openReceipt: false,
      printAfterSave: false,
    });
  }, [
    diningMode,
    lines.length,
    reportBlockedAction,
    saveCurrentAsTableDraft,
    submitOrder,
    submitting,
    tableLabel,
    tableRows,
  ]);

  const loadOrdersTab = useCallback(async (tab, { silent = false } = {}) => {
    if (tab !== "qr" && tab !== "draft") return;

    const filters =
      tab === "qr"
        ? { source: "qr_public" }
        : { source: "pos", payment_status: "unpaid" };

    if (!silent) {
      setTabLoading((prev) => ({ ...prev, [tab]: true }));
    }
    setTabError((prev) => ({ ...prev, [tab]: "" }));

    try {
      const orders = await getOrders(filters);
      if (tab === "qr") {
        setQrOrders(Array.isArray(orders) ? orders : []);
      } else {
        setDraftOrders(Array.isArray(orders) ? orders : []);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to load orders.";
      setTabError((prev) => ({ ...prev, [tab]: msg }));
    } finally {
      if (!silent) {
        setTabLoading((prev) => ({ ...prev, [tab]: false }));
      }
    }
  }, []);

  const runQrOrderPoll = useCallback(async () => {
    try {
      const response = await getOrders({ source: "qr_public" });
      const list = Array.isArray(response) ? response : [];

      if (activeTabRef.current === "qr") {
        setQrOrders(list);
      }

      if (firstQrPollRef.current) {
        firstQrPollRef.current = false;
        list.forEach((o) => {
          if (o?.id) knownQrOrderIdsRef.current.add(o.id);
        });
        return;
      }

      let newCount = 0;
      for (const o of list) {
        if (!o?.id || knownQrOrderIdsRef.current.has(o.id)) continue;
        knownQrOrderIdsRef.current.add(o.id);
        newCount += 1;
        playPosQrAlertSound();
      }
      if (newCount > 0 && activeTabRef.current !== "qr") {
        setQrNewBadge((b) => b + newCount);
      }
    } catch {
      // Polling is best-effort; ignore errors for alerts.
    }
  }, []);

  useEffect(() => {
    if (activeTab === "qr") {
      setQrNewBadge(0);
      void loadOrdersTab("qr");
    } else if (activeTab === "draft") {
      void loadOrdersTab("draft");
    } else if (activeTab === "table") {
      void loadTables();
    }
  }, [activeTab, loadOrdersTab, loadTables]);

  useEffect(() => {
    void runQrOrderPoll();
    const intervalId = window.setInterval(() => {
      void runQrOrderPoll();
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [runQrOrderPoll]);

  const onKotPrint = useCallback(() => {
    if (submitting) return;
    if (lines.length === 0) {
      reportBlockedAction("Print Ticket", "Add items to the ticket before printing.");
      return;
    }
    // Build a synthetic order from the current ticket so the cashier can
    // preview and print a kitchen ticket before committing the order.
    const kotOrder = {
      order_number: "TICKET",
      created_at: new Date().toISOString(),
      delivery_type: diningMode,
      payment_method: "cash",
      payment_status: "",
      subtotal: rawSubtotal,
      total: grandTotal,
      discount_amount: clampedDiscount,
      vat_enabled: vatEnabled,
      vat_label: vatLabel,
      vat_percentage: vatPercent,
      vat_amount: vatAmount,
      vat_included_in_prices: vatIncludedInPrices,
      items: lines.map((line) => ({
        id: line.cartLineId,
        name: line.name || line.item_name || "Item",
        quantity: Number(line.quantity || 1),
        unit_price: Number(line.unit_price || 0),
        total_price: Number(line.unit_price || 0) * Number(line.quantity || 1),
        selected_options: Array.isArray(line.selected_options) ? line.selected_options : [],
      })),
    };
    setActionError("");
    setReceiptState({ open: true, order: kotOrder, autoPrint: false });
  }, [
    clampedDiscount,
    diningMode,
    grandTotal,
    lines,
    rawSubtotal,
    reportBlockedAction,
    submitting,
    vatAmount,
    vatEnabled,
    vatIncludedInPrices,
    vatLabel,
    vatPercent,
  ]);

  return (
    <div className="h-screen w-full min-h-0 overflow-hidden bg-slate-100">
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        <PosHeader
          businessName={restaurant?.name}
          cashierName={user?.name}
          itemCount={itemCount}
          totalLabel={totalLabel}
          onNewOrder={resetTicket}
          submitting={submitting}
        />

        <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <PosSidebarNav
            activeTab={activeTab}
            onTabChange={goTab}
            customerPanelOpen={customerPanelOpen}
            onOpenCustomerPanel={setCustomerPanelOpen}
            onCreateCustomer={() => setCreateCustomerOpen(true)}
            showQrOrders
            showDraftList
            showTableOrder={supportsDineIn}
            submitting={submitting}
            qrNewCount={qrNewBadge}
            highlightCustomers={diningMode === "delivery" && !selectedCustomer}
          />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-2 sm:p-3 lg:flex-row lg:overflow-hidden lg:p-0">
            {activeTab === "pos" && customerPanelOpen ? (
              <button
                type="button"
                aria-label="Close customer search"
                className="fixed inset-0 z-20 bg-slate-900/25 lg:hidden"
                onClick={() => setCustomerPanelOpen(false)}
              />
            ) : null}

            {activeTab === "pos" && customerPanelOpen ? (
              <div className="fixed inset-y-0 left-[84px] z-30 w-[min(20rem,calc(100%-5.25rem))] lg:static lg:z-0 lg:w-72 lg:max-w-[18rem] lg:shrink-0">
                <PosCustomerPanel
                  customerSearch={customerSearch}
                  onCustomerSearchChange={setCustomerSearch}
                  onCustomerSearchSubmit={searchCustomers}
                  customerSearchLoading={customerSearchLoading}
                  customerSearchError={customerSearchError}
                  customerResults={customerResults}
                  selectedCustomer={selectedCustomer}
                  onSelectCustomer={selectCustomer}
                  onClearSelectedCustomer={clearSelectedCustomer}
                  onClose={() => setCustomerPanelOpen(false)}
                  diningMode={diningMode}
                  deliveryDetails={deliveryDetails}
                  onDeliveryDetailChange={handleDeliveryDetailChange}
                />
              </div>
            ) : null}

            {activeTab === "pos" ? (
              <section className="min-h-0 min-w-0 flex-1 overflow-hidden px-1 sm:px-2 lg:order-2 lg:px-3 lg:pl-0">
                <ProductCatalog
                  items={items}
                  categories={categories}
                  brands={brands}
                  loading={loading}
                  error={error}
                  search={search}
                  onSearchChange={setSearch}
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  selectedBrand={selectedBrand}
                  onBrandChange={setSelectedBrand}
                  showBrandFilter={supportsBrandFilter}
                  quickTab={quickTab}
                  onQuickTabChange={setQuickTab}
                  onRetry={reload}
                  onAddItem={handleAddProduct}
                  pendingItemId={pendingItemId}
                  currency={currency}
                />
              </section>
            ) : null}

            {activeTab === "settings" ? (
              <section className="min-h-0 min-w-0 flex-1 overflow-hidden px-1 sm:px-2 lg:px-3 lg:pl-0">
                <PosSettingsWorkspace />
              </section>
            ) : null}

            {activeTab === "qr" ? (
              <section className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-1 sm:p-2 lg:pl-0">
                <OrderListPanel
                  title="QR Menu Orders"
                  subtitle="Incoming orders from public menu (auto refresh every 5 seconds)"
                  orders={qrOrders}
                  loading={tabLoading.qr}
                  error={tabError.qr}
                  emptyText="No QR orders found for this business."
                  fallbackCurrency={currency}
                />
              </section>
            ) : null}

            {activeTab === "draft" ? (
              <section className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-1 sm:p-2 lg:pl-0">
                <OrderListPanel
                  title="Draft POS Orders"
                  subtitle="Unpaid POS orders saved in your order stream"
                  orders={draftOrders}
                  loading={tabLoading.draft}
                  error={tabError.draft}
                  emptyText="No draft POS orders found."
                  fallbackCurrency={currency}
                />
              </section>
            ) : null}

            {activeTab === "table" ? (
              <section className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-lg font-extrabold text-slate-900">Table Orders</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Open dine-in tickets are persisted in backend and shared across devices.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    value={newTableLabel}
                    onChange={(e) => setNewTableLabel(e.target.value)}
                    placeholder="New table label (e.g. T12)"
                    className="w-full max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const label = String(newTableLabel || "").trim();
                      if (!label) return;
                      try {
                        await createPosTable({ label });
                        setNewTableLabel("");
                        void loadTables();
                      } catch (err) {
                        setTableError(err?.response?.data?.message || err?.message || "Failed to create table.");
                      }
                    }}
                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white"
                  >
                    Create Table
                  </button>
                </div>
                {tableError ? (
                  <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {tableError}
                  </div>
                ) : null}
                {tableLoading ? (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                    Loading tables...
                  </div>
                ) : tableRows.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                    No tables found. Create a table label to start dine-in lifecycle.
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {tableRows.map((table) => {
                      const session = table?.open_session || null;
                      return (
                      <article
                        key={table.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                              {table.label || "Table"}
                            </p>
                            <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                              {session?.ticket_data?.order_number || "—"}
                            </p>
                          </div>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            session ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                          }`}>
                            {session ? "Occupied" : "Available"}
                          </span>
                        </div>
                        <dl className="mt-2 space-y-1 text-xs">
                          <div className="flex items-center justify-between text-slate-600">
                            <dt>Items</dt>
                            <dd className="font-semibold text-slate-900">
                              {Number(session?.ticket_data?.items?.reduce?.((s, i) => s + Number(i?.quantity || 0), 0) || 0)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <dt>Total</dt>
                            <dd className="font-semibold text-slate-900">
                              {formatMoney(Number(session?.total || 0), currency)}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={!session}
                            onClick={() => openTableDraft(table)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            Open Ticket
                          </button>
                          <button
                            type="button"
                            disabled={!session}
                            onClick={() => openTableDraft(table, { payNow: true })}
                            className="rounded-lg bg-[var(--color-primary)] px-2.5 py-2 text-xs font-bold text-white hover:bg-[var(--color-secondary)]"
                          >
                            Pay
                          </button>
                        </div>
                      </article>
                    )})}
                  </div>
                )}
              </section>
            ) : null}

            {activeTab === "pos" || activeTab === "settings" ? (
              <section className="min-h-0 w-full min-w-0 max-w-full shrink-0 border-slate-200 p-1 sm:max-w-md sm:border-l sm:p-2 lg:order-3 lg:h-full lg:max-w-[26rem] lg:min-w-[24rem] xl:max-w-[28rem]">
                <div className="flex h-full min-h-0 min-w-0 flex-col lg:max-h-[calc(100vh-4.5rem)]">
                  <OrderPanel
                    lines={lines}
                    diningMode={diningMode}
                    diningOptions={diningOptions}
                    onDiningModeChange={setDiningMode}
                    tableLabel={tableLabel}
                    onTableLabelChange={setTableLabel}
                    tableOptions={selectableTableOptions}
                    orderNumber={orderNumber}
                    itemCount={itemCount}
                    onNewTicket={resetTicket}
                    selectedCustomer={selectedCustomer}
                    onClearSelectedCustomer={clearSelectedCustomer}
                    onOpenCustomerTools={() => {
                      setActiveTab("pos");
                      setCustomerPanelOpen(true);
                    }}
                    onOpenCreateCustomer={() => setCreateCustomerOpen(true)}
                    lineNotes={lineNotes}
                    onLineNoteChange={handleNoteChange}
                    onIncrease={increaseQuantity}
                    onDecrease={decreaseQuantity}
                    onDelete={removeLine}
                    subtotal={subtotal}
                    total={total}
                    grandTotal={grandTotal}
                    currency={currency}
                    discountType={discountType}
                    discountValue={discountValue}
                    onDiscountTypeChange={setDiscountType}
                    onDiscountValueChange={setDiscountValue}
                    vatEnabled={vatEnabled}
                    vatLabel={
                      vatIncludedInPrices ? `${vatLabel} (included)` : vatLabel
                    }
                    vatAmount={vatAmount}
                    submitting={submitting}
                    onKotPrint={onKotPrint}
                    onDraft={onDraft}
                    onBillPayment={onBillPayment}
                    onBillPrint={onBillPrint}
                    onReviewOrder={openReviewOrder}
                    showDraft
                    draftLabel={diningMode === "dine_in" ? "Save Table Order" : "Draft"}
                  />
                  {actionError ? (
                    <div className="mt-1.5 shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700">
                      {actionError}
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
        </main>
      </div>

      <PosCreateCustomerModal
        open={createCustomerOpen}
        onClose={() => setCreateCustomerOpen(false)}
        onCreated={handleCustomerCreated}
      />

      <PosModifierModal
        open={modifierState.open}
        item={modifierState.item}
        groups={modifierState.groups}
        currency={modifierState.currency}
        loading={modifierState.loading}
        error={modifierState.error}
        onClose={closeModifierModal}
        onConfirm={confirmModifiers}
      />

      <PosPaymentModal
        open={paymentOpen}
        total={paymentOpen ? paymentTotalRef.current : Number(grandTotal || 0)}
        submitting={submitting}
        error={paymentError}
        onClose={() => {
          if (submitting) return;
          setPaymentOpen(false);
          setPaymentError(null);
        }}
        onConfirm={onConfirmPayment}
      />

      <PosReviewModal
        open={reviewOpen}
        lines={lines}
        itemCount={itemCount}
        subtotal={subtotal}
        discount={clampedDiscount}
        vatEnabled={vatEnabled}
        vatLabel={vatIncludedInPrices ? `${vatLabel} (included)` : vatLabel}
        vatAmount={vatAmount}
        total={grandTotal || total || 0}
        currency={currency}
        submitting={submitting}
        onClose={() => {
          if (submitting) return;
          setReviewOpen(false);
        }}
        onIncrease={increaseQuantity}
        onDecrease={decreaseQuantity}
        onDelete={removeLine}
        onContinueToPayment={continueReviewToPayment}
      />

      <PosReceiptModal
        open={receiptState.open}
        order={receiptState.order}
        restaurant={restaurant}
        cashierName={user?.name}
        autoPrint={receiptState.autoPrint}
        onClose={() => setReceiptState({ open: false, order: null, autoPrint: false })}
      />
    </div>
  );
}

export default function PosLayout() {
  const canPos = hasFeature(getStoredRestaurant(), "pos");
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    if (!canPos) return undefined;
    let cancelled = false;

    getSettings()
      .then((data) => {
        if (!cancelled) {
          setSettings(data || null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSettings(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canPos]);

  if (!canPos) {
    return (
      <LockedFeaturePage
        title="Point of sale is not included in your plan"
        featureName="POS"
        description="Use the standalone in-store register to add items, take payments, and print receipts."
        adminNote="Your platform admin can include POS in your assigned plan."
      />
    );
  }

  return (
    <PosSettingsProvider
      settings={settings}
      onSettingsUpdate={(patch) => {
        setSettings((prev) =>
          prev && typeof prev === "object"
            ? { ...prev, ...patch }
            : { ...(patch || {}) }
        );
      }}
    >
      <PosCartProvider>
        <PosWorkspace />
      </PosCartProvider>
    </PosSettingsProvider>
  );
}
