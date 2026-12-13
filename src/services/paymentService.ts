import { NativeModules } from 'react-native';
import { RAZORPAY_CONFIG } from '../constants';
import type { TablePreOrderItem } from '../types';

interface RazorpayNativeModule {
  openCheckout: (
    options: Record<string, unknown>,
  ) => Promise<RazorpaySuccessPayload>;
}

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
  orderId: string;
  invoiceNumber: string;
}

export interface OrderReference {
  orderId: string;
  invoiceNumber: string;
}

export interface OpenRazorpayPaymentInput {
  amountInr: number;
  bookingCode: string;
  description: string;
  orderId?: string;
  invoiceNumber?: string;
  customerName?: string;
  customerEmail?: string | null;
  customerPhone?: string;
}

let orderSequence = 100;

/**
 * Generates a unique order ID and tax invoice number for every booking or payment.
 */
export function generateOrderReference(referenceCode: string): OrderReference {
  orderSequence += 1;
  const sanitized =
    referenceCode
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8) || 'ABQ';
  const timeToken = Date.now().toString(36).slice(-4).toUpperCase();
  const seq = String(orderSequence).padStart(3, '0');
  return {
    orderId: `ORD-${sanitized}-${seq}${timeToken}`,
    invoiceNumber: `INV-${sanitized}-${seq}${timeToken}`,
  };
}

/**
 * Formats a concise deterministic billing timestamp for order receipts.
 */
export function formatBillingTimestamp(date: Date = new Date()): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()] ?? 'Jan';
  const year = date.getFullYear();
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hour12 = String(rawHours % 12 || 12).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hour12}:${minutes} ${period}`;
}

export function parseInrAmount(unitPrice: string): number {
  const numeric = Number(unitPrice.replace(/[^\d.]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

export const INITIAL_ROYAL_POINTS = 500;
export const ROYAL_POINT_VALUE_INR = 0.1;
export const ROYAL_POINT_MIN_PER_ITEM = 5;
export const ROYAL_POINT_MAX_PER_ITEM = 25;

export function roundInr(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatInrValue(value: number): string {
  const rounded = roundInr(value);
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/0$/, '');
}

/**
 * Converts Royal Points into INR discount where 1 Royal Point = ₹0.1.
 */
export function calculateRoyalPointsDiscount(points: number): number {
  return roundInr(Math.max(0, Math.floor(points)) * ROYAL_POINT_VALUE_INR);
}

/**
 * Awards random Royal Points (5–25 pts per unit) for each purchased food item.
 */
export function generateRandomPointsForItems(
  items: readonly TablePreOrderItem[],
  rng: () => number = Math.random,
): {
  totalPoints: number;
  breakdown: Array<{
    dishId: string;
    name: string;
    quantity: number;
    points: number;
  }>;
} {
  let totalPoints = 0;
  const breakdown = items.map(item => {
    const qty = Math.max(0, item.quantity);
    let itemPoints = 0;
    for (let i = 0; i < qty; i += 1) {
      const roll =
        ROYAL_POINT_MIN_PER_ITEM +
        Math.floor(
          rng() * (ROYAL_POINT_MAX_PER_ITEM - ROYAL_POINT_MIN_PER_ITEM + 1),
        );
      itemPoints += roll;
    }
    totalPoints += itemPoints;
    return {
      dishId: item.dishId,
      name: item.name,
      quantity: qty,
      points: itemPoints,
    };
  });
  return { totalPoints, breakdown };
}

/**
 * Returns the table pre-booking charge in INR based on table seating capacity:
 * 2-seater -> ₹100, 4-seater -> ₹200, 6-seater -> ₹300, 8-seater -> ₹400.
 */
export function getTablePreBookingCharge(tableCapacity: number): number {
  if (tableCapacity <= 0) {
    return 0;
  }
  if (tableCapacity <= 2) {
    return 100;
  }
  if (tableCapacity <= 4) {
    return 200;
  }
  if (tableCapacity <= 6) {
    return 300;
  }
  return 400;
}

/**
 * Computes itemized food subtotal, table-size pre-booking charge,
 * 2.5% CGST + 2.5% SGST (5% total GST on dishes), Royal Points discount (1 pt = ₹0.1),
 * and total payable INR.
 */
export function calculateOrderBill(
  items: readonly TablePreOrderItem[],
  tableCapacity: number = 0,
  redeemedPoints: number = 0,
): {
  subtotal: number;
  preBookingCharge: number;
  cgst: number;
  sgst: number;
  tax: number;
  grossTotal: number;
  redeemedPoints: number;
  pointsDiscount: number;
  total: number;
} {
  const subtotal = items.reduce(
    (sum, item) => sum + parseInrAmount(item.unitPrice) * item.quantity,
    0,
  );
  const preBookingCharge = getTablePreBookingCharge(tableCapacity);
  const tax = Math.round(subtotal * 0.05);
  const cgst = Math.round(subtotal * 0.025);
  const sgst = tax - cgst;
  const grossTotal = subtotal + tax + preBookingCharge;
  const maxRedeemablePoints = Math.floor(
    roundInr(grossTotal / ROYAL_POINT_VALUE_INR),
  );
  const appliedPoints = Math.min(
    Math.max(0, Math.floor(redeemedPoints)),
    maxRedeemablePoints,
  );
  const pointsDiscount = calculateRoyalPointsDiscount(appliedPoints);
  const total = Math.max(0, roundInr(grossTotal - pointsDiscount));
  return {
    subtotal,
    preBookingCharge,
    cgst,
    sgst,
    tax,
    grossTotal,
    redeemedPoints: appliedPoints,
    pointsDiscount,
    total,
  };
}

/**
 * Checks whether a Razorpay Key ID (`rzp_test_...` or `rzp_live_...`) is configured.
 */
export function isRazorpayConfigured(): boolean {
  const key = RAZORPAY_CONFIG.keyId.trim();
  return key.startsWith('rzp_') && !key.includes('REPLACE');
}

async function fetchBackendOrderId(
  amountPaise: number,
  receipt: string,
): Promise<string | undefined> {
  const endpoint = RAZORPAY_CONFIG.createOrderEndpoint.trim();
  if (!endpoint) {
    return undefined;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: amountPaise,
      currency: RAZORPAY_CONFIG.currency,
      receipt,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Unable to create Razorpay order (${response.status}). Check your backend Orders API.`,
    );
  }

  const data = (await response.json()) as { id?: string; orderId?: string };
  return data.orderId || data.id;
}

/**
 * Opens the native Razorpay Checkout activity configured for UPI app intent launch
 * (GPay, PhonePe, Paytm, BHIM) and cards/netbanking, then automatically closes back to the app.
 */
export async function openRazorpayUpiPayment({
  amountInr,
  bookingCode,
  description,
  orderId: providedOrderId,
  invoiceNumber: providedInvoiceNumber,
  customerName,
  customerEmail,
  customerPhone,
}: OpenRazorpayPaymentInput): Promise<RazorpaySuccessPayload> {
  if (!isRazorpayConfigured()) {
    throw new Error(
      'Razorpay API key is not configured yet. Add your Razorpay Key ID (rzp_test_... or rzp_live_...) in src/constants/payment.ts.',
    );
  }

  const razorpayNative = NativeModules.RazorpayCheckout as
    | RazorpayNativeModule
    | undefined;
  if (!razorpayNative?.openCheckout) {
    throw new Error(
      'Native Razorpay module is unavailable. Rebuild the Android app to enable Razorpay Checkout.',
    );
  }

  const amountPaise = Math.max(100, Math.round(amountInr * 100));
  const generatedRef = generateOrderReference(bookingCode);
  const orderRef = providedOrderId || generatedRef.orderId;
  const invoiceNumber = providedInvoiceNumber || generatedRef.invoiceNumber;
  const backendOrderId = await fetchBackendOrderId(amountPaise, orderRef);

  const options: Record<string, unknown> = {
    key: RAZORPAY_CONFIG.keyId.trim(),
    amount: amountPaise,
    currency: RAZORPAY_CONFIG.currency,
    name: RAZORPAY_CONFIG.merchantName,
    description,
    prefill: {
      name: customerName || 'ABQ Guest',
      email: customerEmail || '',
      contact: customerPhone || '',
    },
    notes: {
      bookingCode,
      orderRef,
      invoiceNumber,
    },
    method: {
      upi: true,
      card: true,
      netbanking: true,
      wallet: true,
    },
    config: {
      display: {
        blocks: {
          upi_block: {
            name: 'Pay via UPI Apps',
            instruments: [{ method: 'upi', flows: ['intent', 'collect'] }],
          },
        },
        sequence: ['block.upi_block'],
        preferences: { show_default_blocks: true },
      },
    },
    theme: {
      color: RAZORPAY_CONFIG.themeColor,
    },
  };

  if (backendOrderId) {
    options.order_id = backendOrderId;
  }

  const nativeResult = await razorpayNative.openCheckout(options);
  return {
    ...nativeResult,
    orderId: backendOrderId || nativeResult.razorpay_order_id || orderRef,
    invoiceNumber,
  };
}
