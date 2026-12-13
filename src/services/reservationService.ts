import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from '@react-native-firebase/firestore';
import { DINING_TABLES, getTableHoldDurationMinutes } from '../constants';
import type {
  DiningBookingRecord,
  DiningZone,
  PaymentMethod,
  PaymentStatus,
  TableBookingConfirmation,
  TablePreOrderItem,
} from '../types';
import {
  getFirestoreDb,
  RESERVATIONS_COLLECTION,
  USERS_COLLECTION,
} from './firebase';

export interface SaveReservationInput {
  confirmation: TableBookingConfirmation;
  dateId: string;
  timeSlotId: string;
  uid?: string | null;
  guestName?: string;
  guestEmail?: string | null;
}

export interface ActiveTableReservation {
  bookingCode: string;
  dateKey: string;
  tableId: string;
  tableCapacity: number;
  startMinutes: number;
  durationMinutes: number;
  endMinutes: number;
}

export interface ReservationCancellationResult {
  cancellationFeeInr: number;
  refundAmountInr: number;
  refundPoints: number;
  pointsDelta: number;
}

export const RESERVATION_CANCELLATION_FEE_RATE = 0.2;
export const ROYAL_POINTS_PER_RUPEE = 10;
export const DEMO_BOOKINGS_ACCOUNT_EMAIL = 'sample.visits@example.com';

export async function ensureDemoReservationsForAccount(
  uid: string,
  email: string,
  guestName?: string,
): Promise<void> {
  if (
    !uid ||
    email.trim().toLowerCase() !== DEMO_BOOKINGS_ACCOUNT_EMAIL
  ) {
    return;
  }

  const examples = [
    {
      legacyBookingCode: 'DEMO-20261128-T6',
      record: {
        bookingCode: 'ABQ-20261128-T6-0700PM-6C4P9A',
        orderId: 'ORD-20261128-6C4P9A',
        invoiceNumber: 'INV-20261128-6C4P9A',
        dateKey: '2026-11-28',
        dateLabel: 'Sat, Nov 28, 2026',
        dateId: '2026-11-28',
        timeSlotId: 'evening-1900',
        timeLabel: '07:00 PM',
        startMinutes: 19 * 60,
        tableId: 't6',
        guests: 6,
        totalAmountInr: 3480,
        occasion: 'Family Dinner',
      },
    },
    {
      legacyBookingCode: 'DEMO-20261205-T4',
      record: {
        bookingCode: 'ABQ-20261205-T4-0800PM-2F8D1C',
        orderId: 'ORD-20261205-2F8D1C',
        invoiceNumber: 'INV-20261205-2F8D1C',
        dateKey: '2026-12-05',
        dateLabel: 'Sat, Dec 5, 2026',
        dateId: '2026-12-05',
        timeSlotId: 'evening-2000',
        timeLabel: '08:00 PM',
        startMinutes: 20 * 60,
        tableId: 't4',
        guests: 4,
        totalAmountInr: 2240,
        occasion: 'Birthday Dinner',
      },
    },
  ];
  const db = getFirestoreDb();

  await runTransaction(db, async transaction => {
    const snapshots = [];
    for (const example of examples) {
      const currentRef = doc(
        db,
        RESERVATIONS_COLLECTION,
        example.record.bookingCode,
      );
      const legacyRef = doc(
        db,
        RESERVATIONS_COLLECTION,
        example.legacyBookingCode,
      );
      const currentSnapshot = await transaction.get(currentRef);
      const legacySnapshot = await transaction.get(legacyRef);
      snapshots.push({
        example,
        currentRef,
        legacyRef,
        currentSnapshot,
        legacySnapshot,
      });
    }

    for (const {
      example,
      currentRef,
      legacyRef,
      currentSnapshot,
      legacySnapshot,
    } of snapshots) {
      const legacyData = legacySnapshot.exists()
        ? (legacySnapshot.data() as Record<string, unknown>)
        : null;
      const legacyBelongsToAccount =
        legacyData?.uid === uid && legacyData.isDemo === true;
      if (currentSnapshot.exists()) {
        if (legacyBelongsToAccount) {
          transaction.delete(legacyRef);
        }
        continue;
      }

      const record = example.record;
      const table = DINING_TABLES.find(item => item.id === record.tableId);
      if (!table) {
        throw new Error(
          `Booking history references unknown table ${record.tableId}.`,
        );
      }
      const durationMinutes = getTableHoldDurationMinutes(table.capacity);
      if (legacyBelongsToAccount && legacyData) {
        transaction.set(currentRef, {
          ...legacyData,
          ...record,
          uid,
          guestName: guestName?.trim() || 'Member',
          guestEmail: DEMO_BOOKINGS_ACCOUNT_EMAIL,
          occasion: record.occasion,
          isDemo: true,
        });
        transaction.delete(legacyRef);
        continue;
      }

      transaction.set(currentRef, {
        ...record,
        uid,
        guestName: guestName?.trim() || 'Member',
        guestEmail: DEMO_BOOKINGS_ACCOUNT_EMAIL,
        guestPhone: '',
        tableCode: table.code,
        tableCapacity: table.capacity,
        zone: table.zone,
        assignedSeats: Array.from(
          { length: record.guests },
          (_value, index) => `S${index + 1}`,
        ),
        durationMinutes,
        endMinutes: record.startMinutes + durationMinutes,
        originalDateKey: record.dateKey,
        originalTimeLabel: record.timeLabel,
        originalStartMinutes: record.startMinutes,
        preOrderItems: [],
        subtotalInr: record.totalAmountInr,
        preBookingChargeInr: 0,
        cgstInr: 0,
        sgstInr: 0,
        taxInr: 0,
        royalPointsRedeemed: 0,
        pointsDiscountInr: 0,
        royalPointsEarned: 0,
        totalAmountInr: record.totalAmountInr,
        isDemo: true,
        status: 'done',
        createdAt: serverTimestamp(),
      });
    }
  });
}

export function generateBookingCode(
  tableCode: string,
  dateKey: string,
  timeLabel: string,
): string {
  const reservationId = doc(
    collection(getFirestoreDb(), RESERVATIONS_COLLECTION),
  ).id;
  const dateToken = dateKey.replace(/-/g, '');
  const timeToken = timeLabel.replace(/[:\s]/g, '');
  return `ABQ-${dateToken}-${tableCode}-${timeToken}-${reservationId.toUpperCase()}`;
}

/**
 * Persists a table reservation, optional food pre-order, and payment metadata to Firestore.
 */
export async function saveTableReservation({
  confirmation,
  dateId,
  timeSlotId,
  uid,
  guestName,
  guestEmail,
}: SaveReservationInput): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(doc(db, RESERVATIONS_COLLECTION, confirmation.bookingCode), {
    bookingCode: confirmation.bookingCode,
    orderId: confirmation.orderId ?? null,
    invoiceNumber: confirmation.invoiceNumber ?? null,
    uid: uid ?? null,
    guestName: confirmation.guestName ?? guestName ?? 'ABQ Guest',
    guestEmail: confirmation.guestEmail ?? guestEmail ?? '',
    guestPhone: confirmation.guestPhone ?? '',
    dateId,
    dateKey: confirmation.dateKey ?? null,
    dateLabel: confirmation.dateLabel,
    timeSlotId,
    timeLabel: confirmation.timeLabel,
    startMinutes: confirmation.startMinutes ?? null,
    durationMinutes: confirmation.durationMinutes ?? null,
    endMinutes: confirmation.endMinutes ?? null,
    originalDateKey: confirmation.originalDateKey ?? confirmation.dateKey ?? null,
    originalTimeLabel:
      confirmation.originalTimeLabel ?? confirmation.timeLabel,
    originalStartMinutes:
      confirmation.originalStartMinutes ?? confirmation.startMinutes ?? null,
    guests: confirmation.guests,
    tableId: confirmation.table.id,
    tableCode: confirmation.table.code,
    tableCapacity: confirmation.table.capacity,
    zone: confirmation.table.zone,
    assignedSeats: confirmation.assignedSeats,
    occasion: confirmation.occasion,
    preOrderItems: confirmation.preOrderItems,
    preOrderStatus:
      confirmation.preOrderItems.length > 0 ? 'requested' : 'none',
    subtotalInr: confirmation.subtotalInr ?? 0,
    preBookingChargeInr: confirmation.preBookingChargeInr ?? 0,
    cgstInr: confirmation.cgstInr ?? 0,
    sgstInr: confirmation.sgstInr ?? 0,
    taxInr: confirmation.taxInr ?? 0,
    royalPointsRedeemed: confirmation.royalPointsRedeemed ?? 0,
    pointsDiscountInr: confirmation.pointsDiscountInr ?? 0,
    royalPointsEarned: confirmation.royalPointsEarned ?? 0,
    paymentMethod: confirmation.paymentMethod ?? 'pay_at_restaurant',
    paymentStatus: confirmation.paymentStatus ?? 'unpaid',
    paymentId: confirmation.paymentId ?? null,
    totalAmountInr: confirmation.totalAmountInr ?? 0,
    paidAtLabel: confirmation.paidAtLabel ?? null,
    status: 'confirmed',
    createdAt: serverTimestamp(),
  });
}

/**
 * Fetches active reservations from Cloud Firestore so overlapping dining durations
 * are blocked across customers for 1 hr (1-2P), 3 hr (3-4P), or 4 hr (5-8P).
 */
export async function fetchActiveReservations(): Promise<
  ActiveTableReservation[]
> {
  if (
    typeof collection !== 'function' ||
    typeof query !== 'function' ||
    typeof where !== 'function' ||
    typeof getDocs !== 'function'
  ) {
    throw new Error('Reservation availability service is unavailable.');
  }
  const db = getFirestoreDb();
  const q = query(
    collection(db, RESERVATIONS_COLLECTION),
    where('status', '==', 'confirmed'),
  );
  const snapshot = await getDocs(q);
  const entries: ActiveTableReservation[] = [];
  snapshot.forEach(docSnap => {
    const data = docSnap.data() as Partial<{
      bookingCode: string;
      dateKey: string;
      tableId: string;
      tableCapacity: number;
      startMinutes: number;
      durationMinutes: number;
      endMinutes: number;
    }>;
    if (
      data.dateKey &&
      data.tableId &&
      typeof data.startMinutes === 'number' &&
      typeof data.durationMinutes === 'number'
    ) {
      entries.push({
        bookingCode: data.bookingCode || docSnap.id,
        dateKey: data.dateKey,
        tableId: data.tableId,
        tableCapacity: data.tableCapacity ?? 4,
        startMinutes: data.startMinutes,
        durationMinutes: data.durationMinutes,
        endMinutes:
          typeof data.endMinutes === 'number'
            ? data.endMinutes
            : data.startMinutes + data.durationMinutes,
      });
    }
  });
  return entries;
}

interface QuerySnapshotLike {
  forEach: (
    callback: (docSnap: { id: string; data: () => unknown }) => void,
  ) => void;
}

function mapSnapshotToUserBookings(
  snapshot: QuerySnapshotLike,
): DiningBookingRecord[] {
  const records: DiningBookingRecord[] = [];
  snapshot.forEach(docSnap => {
    const data = docSnap.data() as Partial<{
      bookingCode: string;
      orderId: string;
      invoiceNumber: string;
      dateKey: string;
      dateLabel: string;
      timeLabel: string;
      startMinutes: number;
      durationMinutes: number;
      endMinutes: number;
      originalDateKey: string;
      originalTimeLabel: string;
      originalStartMinutes: number;
      guests: number;
      tableId: string;
      tableCode: string;
      tableCapacity: number;
      zone: DiningZone;
      assignedSeats: string[];
      occasion: string;
      preOrderItems: TablePreOrderItem[];
      subtotalInr: number;
      preBookingChargeInr: number;
      cgstInr: number;
      sgstInr: number;
      taxInr: number;
      royalPointsRedeemed: number;
      pointsDiscountInr: number;
      royalPointsEarned: number;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      paymentId: string;
      totalAmountInr: number;
      paidAtLabel: string;
      guestName: string;
      guestEmail: string;
      guestPhone: string;
      status: string;
      cancellationFeeInr: number;
      cancellationRefundInr: number;
      cancellationRefundPoints: number;
      isDemo: boolean;
    }>;
    if (!data.bookingCode && !docSnap.id) {
      return;
    }
    const matchedTable =
      DINING_TABLES.find(t => t.id === data.tableId) ?? {
        id: data.tableId || 't1',
        code: data.tableCode || 'T1',
        zone: data.zone || 'Royal Center',
        capacity: data.tableCapacity ?? 4,
        shape: 'rect' as const,
        leftPct: 50,
        topPct: 50,
        perks: 'ABQ Signature Table',
      };
    const isDone = data.status === 'done';
    const isCancelled = data.status === 'cancelled';
    records.push({
      bookingCode: data.bookingCode || docSnap.id,
      orderId: data.orderId ?? undefined,
      invoiceNumber: data.invoiceNumber ?? undefined,
      dateKey: data.dateKey ?? undefined,
      dateLabel: data.dateLabel || 'Today',
      timeLabel: data.timeLabel || '08:00 PM',
      startMinutes:
        typeof data.startMinutes === 'number' ? data.startMinutes : undefined,
      durationMinutes:
        typeof data.durationMinutes === 'number'
          ? data.durationMinutes
          : undefined,
      endMinutes:
        typeof data.endMinutes === 'number' ? data.endMinutes : undefined,
      originalDateKey: data.originalDateKey ?? undefined,
      originalTimeLabel: data.originalTimeLabel ?? undefined,
      originalStartMinutes:
        typeof data.originalStartMinutes === 'number'
          ? data.originalStartMinutes
          : undefined,
      guests: typeof data.guests === 'number' ? data.guests : 2,
      table: matchedTable,
      assignedSeats: Array.isArray(data.assignedSeats)
        ? data.assignedSeats
        : ['S1', 'S2'],
      occasion: data.occasion || 'Royal Dining',
      preOrderItems: Array.isArray(data.preOrderItems)
        ? data.preOrderItems
        : [],
      subtotalInr: data.subtotalInr,
      preBookingChargeInr: data.preBookingChargeInr,
      cgstInr: data.cgstInr,
      sgstInr: data.sgstInr,
      taxInr: data.taxInr,
      royalPointsRedeemed: data.royalPointsRedeemed,
      pointsDiscountInr: data.pointsDiscountInr,
      royalPointsEarned: data.royalPointsEarned,
      paymentMethod: data.paymentMethod,
      paymentStatus: data.paymentStatus,
      paymentId: data.paymentId ?? undefined,
      totalAmountInr: data.totalAmountInr,
      paidAtLabel: data.paidAtLabel ?? undefined,
      guestName: data.guestName,
      guestEmail: data.guestEmail,
      guestPhone: data.guestPhone,
      status: isCancelled ? 'cancelled' : isDone ? 'done' : 'booked',
      createdLabel: isCancelled
        ? 'Cancelled reservation'
        : isDone
        ? 'Completed • Past visit'
        : 'Booked • Upcoming reservation',
      cancellationFeeInr: data.cancellationFeeInr,
      cancellationRefundInr: data.cancellationRefundInr,
      cancellationRefundPoints: data.cancellationRefundPoints,
      isDemo: data.isDemo === true,
    });
  });
  return records;
}

/**
 * Fetches saved reservations belonging to a specific authenticated user UID.
 * New accounts with no reservations receive an empty array.
 */
export async function fetchUserReservations(
  uid: string,
): Promise<DiningBookingRecord[]> {
  if (
    !uid ||
    typeof collection !== 'function' ||
    typeof query !== 'function' ||
    typeof where !== 'function' ||
    typeof getDocs !== 'function'
  ) {
    return [];
  }
  try {
    const db = getFirestoreDb();
    const q = query(
      collection(db, RESERVATIONS_COLLECTION),
      where('uid', '==', uid),
    );
    const snapshot = await getDocs(q);
    return mapSnapshotToUserBookings(snapshot);
  } catch {
    return [];
  }
}

/**
 * Subscribes to live Firestore reservation updates for a user so phone & mirror views stay synced.
 */
export function subscribeToUserReservations(
  uid: string,
  onUpdate: (records: DiningBookingRecord[]) => void,
): () => void {
  if (
    !uid ||
    typeof collection !== 'function' ||
    typeof query !== 'function' ||
    typeof where !== 'function' ||
    typeof onSnapshot !== 'function'
  ) {
    return () => {};
  }
  try {
    const db = getFirestoreDb();
    const q = query(
      collection(db, RESERVATIONS_COLLECTION),
      where('uid', '==', uid),
    );
    return onSnapshot(
      q,
      snapshot => {
        onUpdate(mapSnapshotToUserBookings(snapshot));
      },
      () => {},
    );
  } catch {
    return () => {};
  }
}

/**
 * Marks a reservation completed in Cloud Firestore so the table frees up immediately.
 */
export async function markReservationDone(bookingCode: string): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(
    doc(db, RESERVATIONS_COLLECTION, bookingCode),
    { status: 'done', completedAt: serverTimestamp() },
    { merge: true },
  );
}

/**
 * Cancels a reservation without deleting its payment or order history.
 */
export async function cancelReservation(
  bookingCode: string,
  uid: string,
): Promise<ReservationCancellationResult> {
  if (!bookingCode || !uid) {
    throw new Error('A booking and signed-in account are required to cancel.');
  }

  const db = getFirestoreDb();
  const reservationRef = doc(db, RESERVATIONS_COLLECTION, bookingCode);
  const userRef = doc(db, USERS_COLLECTION, uid);

  return runTransaction(db, async transaction => {
    const reservationSnapshot = await transaction.get(reservationRef);
    if (!reservationSnapshot.exists()) {
      throw new Error('This reservation could not be found.');
    }

    const reservation = reservationSnapshot.data() as {
      uid?: string;
      status?: string;
      paymentStatus?: string;
      totalAmountInr?: number;
      pointsDiscountInr?: number;
      royalPointsRedeemed?: number;
      royalPointsEarned?: number;
      cancellationFeeInr?: number;
      cancellationRefundInr?: number;
      cancellationRefundPoints?: number;
    };

    if (reservation.uid !== uid) {
      throw new Error('You can only cancel your own reservation.');
    }
    if (reservation.status === 'cancelled') {
      return {
        cancellationFeeInr: reservation.cancellationFeeInr ?? 0,
        refundAmountInr: reservation.cancellationRefundInr ?? 0,
        refundPoints: reservation.cancellationRefundPoints ?? 0,
        pointsDelta: 0,
      };
    }
    if (reservation.status !== 'confirmed' && reservation.status !== 'booked') {
      throw new Error('Only active reservations can be cancelled.');
    }

    const isPaid = reservation.paymentStatus === 'paid';
    const redeemedPoints = Math.max(
      0,
      Math.floor(reservation.royalPointsRedeemed ?? 0),
    );
    const pointsDiscount =
      typeof reservation.pointsDiscountInr === 'number'
        ? reservation.pointsDiscountInr
        : redeemedPoints / ROYAL_POINTS_PER_RUPEE;
    const billAmount = isPaid
      ? Math.max(
          0,
          (reservation.totalAmountInr ?? 0) + pointsDiscount,
        )
      : 0;
    const cancellationFeeInr = Math.round(
      billAmount * RESERVATION_CANCELLATION_FEE_RATE * 100,
    ) / 100;
    const refundAmountInr = Math.round(
      (billAmount - cancellationFeeInr) * 100,
    ) / 100;
    const refundPoints = isPaid
      ? Math.floor(refundAmountInr * ROYAL_POINTS_PER_RUPEE)
      : redeemedPoints;
    const earnedPoints = Math.max(
      0,
      Math.floor(reservation.royalPointsEarned ?? 0),
    );
    const requestedPointsDelta = refundPoints - earnedPoints;

    let pointsDelta = 0;
    if (requestedPointsDelta !== 0) {
      const userSnapshot = await transaction.get(userRef);
      if (!userSnapshot.exists()) {
        throw new Error('Your rewards account could not be found.');
      }
      const userData = userSnapshot.data() as { royalPoints?: number };
      const currentPoints =
        typeof userData.royalPoints === 'number'
          ? Math.max(0, Math.floor(userData.royalPoints))
          : 0;
      const nextPoints = Math.max(0, currentPoints + requestedPointsDelta);
      pointsDelta = nextPoints - currentPoints;
      transaction.set(userRef, { royalPoints: nextPoints }, { merge: true });
    }

    transaction.update(reservationRef, {
      status: 'cancelled',
      cancellationFeeInr,
      cancellationRefundInr: refundAmountInr,
      cancellationRefundPoints: refundPoints,
      cancellationPointsDelta: pointsDelta,
      cancelledAt: serverTimestamp(),
    });

    return {
      cancellationFeeInr,
      refundAmountInr,
      refundPoints,
      pointsDelta,
    };
  });
}

/**
 * Updates an existing reservation's date and time slot in Cloud Firestore.
 */
export async function updateReservationSchedule(input: {
  bookingCode: string;
  dateKey: string;
  dateLabel: string;
  timeSlotId: string;
  timeLabel: string;
  startMinutes: number;
  durationMinutes: number;
  endMinutes: number;
  originalDateKey: string;
  originalTimeLabel: string;
  originalStartMinutes: number;
}): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(
    doc(db, RESERVATIONS_COLLECTION, input.bookingCode),
    {
      dateKey: input.dateKey,
      dateLabel: input.dateLabel,
      timeSlotId: input.timeSlotId,
      timeLabel: input.timeLabel,
      startMinutes: input.startMinutes,
      durationMinutes: input.durationMinutes,
      endMinutes: input.endMinutes,
      originalDateKey: input.originalDateKey,
      originalTimeLabel: input.originalTimeLabel,
      originalStartMinutes: input.originalStartMinutes,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/**
 * Updates an existing reservation's online payment status in Cloud Firestore.
 */
export async function updateReservationPayment(
  bookingCode: string,
  paymentId: string,
  paymentStatus: PaymentStatus = 'paid',
  paymentMethod: PaymentMethod = 'razorpay_upi',
  orderId?: string,
  invoiceNumber?: string,
  paidAtLabel?: string,
  discountUpdate?: {
    royalPointsRedeemed?: number;
    pointsDiscountInr?: number;
    totalAmountInr?: number;
  },
): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(
    doc(db, RESERVATIONS_COLLECTION, bookingCode),
    {
      paymentId,
      paymentStatus,
      paymentMethod,
      ...(orderId ? { orderId } : {}),
      ...(invoiceNumber ? { invoiceNumber } : {}),
      ...(paidAtLabel ? { paidAtLabel } : {}),
      ...(typeof discountUpdate?.royalPointsRedeemed === 'number'
        ? { royalPointsRedeemed: discountUpdate.royalPointsRedeemed }
        : {}),
      ...(typeof discountUpdate?.pointsDiscountInr === 'number'
        ? { pointsDiscountInr: discountUpdate.pointsDiscountInr }
        : {}),
      ...(typeof discountUpdate?.totalAmountInr === 'number'
        ? { totalAmountInr: discountUpdate.totalAmountInr }
        : {}),
      paidAt: serverTimestamp(),
    },
    { merge: true },
  );
}
