import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import {
  DiningFloor3D,
  GradientSurface,
  PreOrderMenu,
  ScreenContainer,
  TablePhotoPreview,
} from '../components';
import {
  DINING_DATES,
  DINING_OCCASIONS,
  DINING_PARTY_QUICK_COUNTS,
  DINING_TABLES,
  getTableHoldDurationMinutes,
  getTimeSlotsForPartySize,
  SIGNATURE_DISHES,
} from '../constants';
import { useAppTheme } from '../hooks';
import {
  buildMergedActiveReservations,
  doIntervalsOverlap,
  formatCalendarDateFromKey,
  formatClockTime,
  formatDisplayDate,
  formatMinutesTo12Hour,
  parseSlotMinutes,
  resolveDateKey,
  toDateKey,
} from '../utils';
import {
  INITIAL_ROYAL_POINTS,
  ROYAL_POINT_VALUE_INR,
  calculateOrderBill,
  fetchActiveReservations,
  formatBillingTimestamp,
  generateBookingCode,
  formatInrValue,
  generateOrderReference,
  generateRandomPointsForItems,
  getTablePreBookingCharge,
  isRazorpayConfigured,
  openRazorpayUpiPayment,
  parseInrAmount,
  saveTableReservation,
  type ActiveTableReservation,
} from '../services';
import type {
  DiningBookingRecord,
  DiningTableSpec,
  DiningTimeSlot,
  PaymentMethod,
  TableBookingConfirmation,
  TablePreOrderItem,
  UserProfile,
} from '../types';

type BookingStep = 'details' | 'seats' | 'order' | 'confirmed';

interface BookTableScreenProps {
  onBack: () => void;
  onOpenMenu?: () => void;
  onBookingConfirmed?: (confirmation: TableBookingConfirmation) => void;
  activeBookings?: readonly DiningBookingRecord[];
  royalPoints?: number;
  userProfile?: UserProfile | null;
  userEmail?: string | null;
}

const MIN_GUESTS = 1;
const MAX_GUESTS = 8;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const STEP_LABELS: ReadonlyArray<{ id: BookingStep; title: string }> = [
  { id: 'details', title: '1. Time' },
  { id: 'seats', title: '2. 3D Floor' },
  { id: 'order', title: '3. Dishes' },
  { id: 'confirmed', title: '4. Pass' },
];

function buildSeatLabels(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `S${idx + 1}`);
}

export { doIntervalsOverlap, parseSlotMinutes };

/**
 * Returns true if the time slot is still upcoming for the chosen date.
 */
export function isDiningSlotUpcoming(
  slot: DiningTimeSlot,
  targetDateId: string,
  now: Date = new Date(),
): boolean {
  const todayStr = toDateKey(now);
  const isTargetToday =
    targetDateId === DINING_DATES[0].id || targetDateId === `custom-${todayStr}`;
  if (!isTargetToday) {
    return true;
  }
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return parseSlotMinutes(slot.label) > currentMinutes;
}

function formatCustomDateLabel(dateKey: string): string {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const parsed = new Date(
    Number(yearStr),
    Number(monthStr) - 1,
    Number(dayStr),
  );
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return `${WEEKDAYS[parsed.getDay()]}, ${MONTHS[parsed.getMonth()].slice(
    0,
    3,
  )} ${parsed.getDate()}`;
}

function getTierRecommendation(guests: number): string {
  if (guests <= 2) {
    return 'Ideal for Intimate Window Alcove or Duo Bays';
  }
  if (guests <= 4) {
    return 'Ideal for Royal Center Chandelier Tables';
  }
  if (guests <= 6) {
    return 'Ideal for Garden Deck & VIP Velvet Booths';
  }
  return 'Ideal for the Grand 8-Seat Maharaja Table';
}

/**
 * Redesigned Royal Concierge Book a Table flow:
 * 1. Date (Today / Tomorrow / Custom Calendar), guest count, and dining time
 * 2. Interactive 3D architectural floor plan + real table photo preview & seat map
 * 3. Optional dish pre-order menu
 * 4. VIP Dining Pass confirmation with Firestore persistence
 */
export function BookTableScreen({
  onBack,
  onOpenMenu,
  onBookingConfirmed,
  activeBookings = [],
  royalPoints,
  userProfile,
  userEmail,
}: BookTableScreenProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const [currentNow, setCurrentNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const syncClock = () => setCurrentNow(new Date());
    const timer = setInterval(syncClock, 10000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        syncClock();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const today = useMemo(
    () =>
      new Date(
        currentNow.getFullYear(),
        currentNow.getMonth(),
        currentNow.getDate(),
      ),
    [currentNow],
  );
  const tomorrow = useMemo(
    () =>
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + 1,
      ),
    [today],
  );
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [step, setStep] = useState<BookingStep>('details');
  const [guests, setGuests] = useState<number>(2);
  const [dateId, setDateId] = useState<string>(() => {
    const initialNow = new Date();
    const initialSlots = getTimeSlotsForPartySize(2).slots;
    const hasTodaySlots = initialSlots.some(slot =>
      isDiningSlotUpcoming(slot, DINING_DATES[0].id, initialNow),
    );
    return hasTodaySlots ? DINING_DATES[0].id : DINING_DATES[1].id;
  });
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [timeSlotId, setTimeSlotId] = useState<string>(() => {
    const initialNow = new Date();
    const initialSlots = getTimeSlotsForPartySize(2).slots;
    const hasTodaySlots = initialSlots.some(slot =>
      isDiningSlotUpcoming(slot, DINING_DATES[0].id, initialNow),
    );
    const initialDateId = hasTodaySlots
      ? DINING_DATES[0].id
      : DINING_DATES[1].id;
    const upcoming = initialSlots.filter(slot =>
      isDiningSlotUpcoming(slot, initialDateId, initialNow),
    );
    return upcoming[0]?.id ?? initialSlots[0].id;
  });
  const [occasion, setOccasion] = useState<string>(DINING_OCCASIONS[0]);
  const [customOccasion, setCustomOccasion] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [preOrderQuantities, setPreOrderQuantities] = useState<
    Record<string, number>
  >({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    'pay_at_restaurant',
  );
  const [useRoyalPoints, setUseRoyalPoints] = useState<boolean>(false);
  const [requestedRedeemPoints, setRequestedRedeemPoints] = useState<
    number | null
  >(null);
  const [remoteReservations, setRemoteReservations] = useState<
    ActiveTableReservation[]
  >([]);
  const [reservationAvailabilityStatus, setReservationAvailabilityStatus] =
    useState<'loading' | 'ready' | 'error'>('loading');
  const [reservationAvailabilityError, setReservationAvailabilityError] =
    useState<string | null>(null);
  const [availabilityRetryKey, setAvailabilityRetryKey] = useState(0);
  const [localReservations, setLocalReservations] = useState<
    ActiveTableReservation[]
  >([]);
  const [isConfirming, setIsConfirming] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmation, setConfirmation] =
    useState<TableBookingConfirmation | null>(null);

  useEffect(() => {
    let mounted = true;
    setReservationAvailabilityStatus('loading');
    setReservationAvailabilityError(null);
    fetchActiveReservations()
      .then(items => {
        if (!mounted) {
          return;
        }
        setRemoteReservations(items);
        setReservationAvailabilityStatus('ready');
      })
      .catch(() => {
        if (!mounted) {
          return;
        }
        setReservationAvailabilityStatus('error');
        setReservationAvailabilityError(
          'Could not verify table availability. Check your connection and retry.',
        );
      });
    return () => {
      mounted = false;
    };
  }, [availabilityRetryKey, todayKey]);

  const isCustomDate = dateId.startsWith('custom-');
  const customDateKey = isCustomDate ? dateId.slice('custom-'.length) : null;
  const activeDateKey = useMemo(
    () => resolveDateKey(dateId, currentNow),
    [currentNow, dateId],
  );

  const selectedDateLabel = useMemo(() => {
    if (customDateKey) {
      return formatCustomDateLabel(customDateKey);
    }
    return (
      DINING_DATES.find(item => item.id === dateId)?.label ??
      DINING_DATES[0].label
    );
  }, [customDateKey, dateId]);

  const mergedReservations = useMemo(
    () =>
      buildMergedActiveReservations(
        activeBookings,
        [...remoteReservations, ...localReservations],
        currentNow,
      ),
    [activeBookings, currentNow, localReservations, remoteReservations],
  );

  const getBlockedTableSet = useMemo(() => {
    return (
      slot: DiningTimeSlot,
      targetDateKey: string,
      reservations: readonly ActiveTableReservation[] = mergedReservations,
    ): Set<string> => {
      const blocked = new Set<string>(slot.reservedTableIds);
      const slotStart = parseSlotMinutes(slot.label);
      for (const table of DINING_TABLES) {
        const slotEnd =
          slotStart + getTableHoldDurationMinutes(table.capacity);
        const hasOverlap = reservations.some(
          res =>
            res.dateKey === targetDateKey &&
            res.tableId === table.id &&
            doIntervalsOverlap(
              slotStart,
              slotEnd,
              res.startMinutes,
              res.endMinutes,
            ),
        );
        if (hasOverlap) {
          blocked.add(table.id);
        }
      }
      return blocked;
    };
  }, [mergedReservations]);

  const slotTier = useMemo(() => getTimeSlotsForPartySize(guests), [guests]);

  const availableSlotsForDate = useMemo(
    () =>
      slotTier.slots.filter(slot =>
        isDiningSlotUpcoming(slot, dateId, currentNow),
      ),
    [currentNow, dateId, slotTier.slots],
  );

  const openSlotsForDate = useMemo(
    () =>
      availableSlotsForDate.filter(slot => {
        const blocked = getBlockedTableSet(slot, activeDateKey);
        return DINING_TABLES.some(
          table => !blocked.has(table.id) && table.capacity >= guests,
        );
      }),
    [activeDateKey, availableSlotsForDate, getBlockedTableSet, guests],
  );

  useEffect(() => {
    if (customDateKey && customDateKey < todayKey) {
      setDateId(DINING_DATES[0].id);
      return;
    }
    const candidateSlots =
      openSlotsForDate.length > 0 ? openSlotsForDate : availableSlotsForDate;
    if (
      candidateSlots.length > 0 &&
      !candidateSlots.some(slot => slot.id === timeSlotId)
    ) {
      setTimeSlotId(candidateSlots[0].id);
    }
  }, [
    availableSlotsForDate,
    customDateKey,
    openSlotsForDate,
    timeSlotId,
    todayKey,
  ]);

  const handleSelectDate = (nextDateId: string) => {
    const freshNow = new Date();
    setCurrentNow(freshNow);
    setDateId(nextDateId);
    setShowCalendar(false);
    const nextDateKey = resolveDateKey(nextDateId, freshNow);
    const nextUpcoming = slotTier.slots.filter(slot =>
      isDiningSlotUpcoming(slot, nextDateId, freshNow),
    );
    const nextOpen = nextUpcoming.filter(slot => {
      const blocked = getBlockedTableSet(slot, nextDateKey);
      return DINING_TABLES.some(
        table => !blocked.has(table.id) && table.capacity >= guests,
      );
    });
    const candidateSlots = nextOpen.length > 0 ? nextOpen : nextUpcoming;
    if (
      candidateSlots.length > 0 &&
      !candidateSlots.some(slot => slot.id === timeSlotId)
    ) {
      setTimeSlotId(candidateSlots[0].id);
    }
  };

  const selectedSlot =
    availableSlotsForDate.find(item => item.id === timeSlotId) ??
    openSlotsForDate[0] ??
    availableSlotsForDate[0] ??
    slotTier.slots.find(item => item.id === timeSlotId) ??
    slotTier.slots[0];

  const reservedSetForSlot = useMemo(
    () => getBlockedTableSet(selectedSlot, activeDateKey),
    [activeDateKey, getBlockedTableSet, selectedSlot],
  );

  const matchingTables = useMemo(
    () =>
      DINING_TABLES.filter(
        table => !reservedSetForSlot.has(table.id) && table.capacity >= guests,
      ),
    [guests, reservedSetForSlot],
  );

  const selectedTable = useMemo(() => {
    if (!selectedTableId) {
      return matchingTables[0] ?? null;
    }
    return (
      matchingTables.find(item => item.id === selectedTableId) ??
      matchingTables[0] ??
      null
    );
  }, [matchingTables, selectedTableId]);

  const lunchSlots = useMemo(
    () => availableSlotsForDate.filter(slot => slot.period === 'Lunch'),
    [availableSlotsForDate],
  );
  const dinnerSlots = useMemo(
    () => availableSlotsForDate.filter(slot => slot.period !== 'Lunch'),
    [availableSlotsForDate],
  );

  const preOrderItems = useMemo<TablePreOrderItem[]>(() => {
    return SIGNATURE_DISHES.flatMap(dish => {
      const qty = preOrderQuantities[dish.id] ?? 0;
      if (qty <= 0) {
        return [];
      }
      return [
        {
          dishId: dish.id,
          name: dish.name,
          quantity: qty,
          unitPrice: dish.price,
        },
      ];
    });
  }, [preOrderQuantities]);

  const preOrderTotalCount = useMemo(
    () => preOrderItems.reduce((sum, item) => sum + item.quantity, 0),
    [preOrderItems],
  );

  const selectedTableCapacity = selectedTable?.capacity ?? 0;

  const availableRoyalPoints =
    typeof userProfile?.royalPoints === 'number'
      ? userProfile.royalPoints
      : typeof royalPoints === 'number'
      ? royalPoints
      : INITIAL_ROYAL_POINTS;

  const grossPreOrderBill = useMemo(
    () => calculateOrderBill(preOrderItems, selectedTableCapacity, 0),
    [preOrderItems, selectedTableCapacity],
  );

  const maxRedeemablePoints = Math.min(
    availableRoyalPoints,
    Math.floor(Math.round(grossPreOrderBill.grossTotal / ROYAL_POINT_VALUE_INR)),
  );

  const activeRedeemedPoints = useRoyalPoints
    ? Math.min(
        requestedRedeemPoints ?? maxRedeemablePoints,
        maxRedeemablePoints,
      )
    : 0;

  const preOrderBill = useMemo(
    () =>
      calculateOrderBill(
        preOrderItems,
        selectedTableCapacity,
        activeRedeemedPoints,
      ),
    [activeRedeemedPoints, preOrderItems, selectedTableCapacity],
  );

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{
      key: string;
      day: number | null;
      dateKey: string | null;
      disabled: boolean;
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({
        key: `pad-${i}`,
        day: null,
        dateKey: null,
        disabled: true,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(year, month, day);
      const cellKey = toDateKey(cellDate);
      cells.push({
        key: cellKey,
        day,
        dateKey: cellKey,
        disabled: cellKey < todayKey,
      });
    }

    return cells;
  }, [calendarMonth, todayKey]);

  const isPrevMonthDisabled =
    calendarMonth.getFullYear() <= today.getFullYear() &&
    calendarMonth.getMonth() <= today.getMonth();

  const countSlotAvailability = (slot: DiningTimeSlot) => {
    const combined = getBlockedTableSet(slot, activeDateKey);
    return DINING_TABLES.filter(
      t => !combined.has(t.id) && t.capacity >= guests,
    ).length;
  };

  const handleOpenSeatMap = () => {
    if (reservationAvailabilityStatus !== 'ready') {
      return;
    }
    const freshNow = new Date();
    setCurrentNow(freshNow);
    const freshDateKey = resolveDateKey(dateId, freshNow);
    const freshAvailable = slotTier.slots.filter(slot =>
      isDiningSlotUpcoming(slot, dateId, freshNow),
    );
    if (freshAvailable.length === 0) {
      setBookingError(
        `No dining slots left for ${selectedDateLabel} (${formatClockTime(
          freshNow,
        )}). Select Tomorrow or a custom date.`,
      );
      return;
    }
    const targetSlot =
      freshAvailable.find(slot => slot.id === timeSlotId) ?? freshAvailable[0];
    if (targetSlot.id !== timeSlotId) {
      setTimeSlotId(targetSlot.id);
    }
    const freshBlocked = getBlockedTableSet(targetSlot, freshDateKey);
    const freshMatching = DINING_TABLES.filter(
      table => !freshBlocked.has(table.id) && table.capacity >= guests,
    );
    if (freshMatching.length === 0) {
      setBookingError(
        `All tables for ${guests} ${
          guests === 1 ? 'guest' : 'guests'
        } at ${targetSlot.label} are occupied under active hold windows. Pick another slot.`,
      );
      return;
    }
    setBookingError(null);
    setSelectedTableId(freshMatching[0].id);
    setStep('seats');
  };

  const handleSelectTable = (table: DiningTableSpec) => {
    setSelectedTableId(table.id);
  };

  const handleChangePreOrderQuantity = (dishId: string, delta: 1 | -1) => {
    setBookingError(null);
    setPreOrderQuantities(prev => {
      const next = Math.max(0, (prev[dishId] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[dishId];
        return copy;
      }
      return { ...prev, [dishId]: next };
    });
  };

  const handleConfirmBooking = async (includePreOrder: boolean) => {
    if (!selectedTable || isConfirming) {
      return;
    }
    if (reservationAvailabilityStatus !== 'ready') {
      setBookingError(
        'Could not verify table availability. Retry the availability check before booking.',
      );
      return;
    }
    const freshNow = new Date();
    setCurrentNow(freshNow);
    const liveDateKey = resolveDateKey(dateId, freshNow);
    if (!isDiningSlotUpcoming(selectedSlot, dateId, freshNow)) {
      setBookingError(
        `The ${selectedSlot.label} slot has just passed (${formatClockTime(
          freshNow,
        )}). Please choose an upcoming time slot.`,
      );
      setStep('details');
      return;
    }
    const latestBlocked = getBlockedTableSet(selectedSlot, liveDateKey);
    if (latestBlocked.has(selectedTable.id)) {
      setBookingError(
        `Table ${selectedTable.code} is already reserved for ${selectedSlot.label}. Please choose another available table or time slot.`,
      );
      setStep('seats');
      return;
    }

    setIsConfirming(true);
    setBookingError(null);

    const startMinutes = parseSlotMinutes(selectedSlot.label);
    const durationMinutes = getTableHoldDurationMinutes(selectedTable.capacity);
    const endMinutes = startMinutes + durationMinutes;
    const resolvedOccasion =
      occasion === 'Custom'
        ? customOccasion.trim() || 'Custom Occasion'
        : occasion;

    const chosenItems = includePreOrder ? preOrderItems : [];
    const hasPreOrder = chosenItems.length > 0;
    const billBreakdown = calculateOrderBill(
      chosenItems,
      selectedTable.capacity,
      activeRedeemedPoints,
    );
    const earnedPointsResult = hasPreOrder
      ? generateRandomPointsForItems(chosenItems)
      : { totalPoints: 0, breakdown: [] };
    const royalPointsEarned = earnedPointsResult.totalPoints;
    const activePaymentMethod: PaymentMethod = paymentMethod;
    let paymentId: string | undefined;
    let paidAtLabel: string | undefined;
    const billedGuestName = userProfile?.fullName?.trim() || 'ABQ Guest';
    const billedGuestEmail = userEmail ?? userProfile?.email ?? '';
    const billedGuestPhone = userProfile?.phone?.trim() || '';

    try {
      let latestRemoteReservations: ActiveTableReservation[];
      try {
        latestRemoteReservations = await fetchActiveReservations();
      } catch {
        setReservationAvailabilityStatus('error');
        setReservationAvailabilityError(
          'Could not verify table availability. Check your connection and retry.',
        );
        throw new Error(
          'Could not verify table availability. Please retry before booking.',
        );
      }
      setRemoteReservations(latestRemoteReservations);
      const latestMergedReservations = buildMergedActiveReservations(
        activeBookings,
        [...latestRemoteReservations, ...localReservations],
        freshNow,
      );
      const freshlyBlockedTables = getBlockedTableSet(
        selectedSlot,
        liveDateKey,
        latestMergedReservations,
      );
      if (freshlyBlockedTables.has(selectedTable.id)) {
        setBookingError(
          `Table ${selectedTable.code} is no longer available for ${selectedSlot.label}. Please choose another table or time slot.`,
        );
        setStep('seats');
        return;
      }

      const bookingCode = generateBookingCode(
        selectedTable.code,
        liveDateKey,
        selectedSlot.label,
      );
      const generatedRef = generateOrderReference(bookingCode);
      let orderId = generatedRef.orderId;
      let invoiceNumber = generatedRef.invoiceNumber;

      if (billBreakdown.total > 0 && activePaymentMethod === 'razorpay_upi') {
        const paymentResult = await openRazorpayUpiPayment({
          amountInr: billBreakdown.total,
          bookingCode,
          orderId,
          invoiceNumber,
          description: hasPreOrder
            ? `Order ${orderId} • Table ${selectedTable.code} • ${chosenItems.length} Dishes + ₹${billBreakdown.preBookingCharge} Pre-Booking`
            : `Order ${orderId} • Table ${selectedTable.code} (${selectedTable.capacity}-Seater) Pre-Booking`,
          customerName: billedGuestName,
          customerEmail: billedGuestEmail,
          customerPhone: billedGuestPhone,
        });
        paymentId = paymentResult.razorpay_payment_id;
        orderId = paymentResult.orderId || orderId;
        invoiceNumber = paymentResult.invoiceNumber || invoiceNumber;
        paidAtLabel = `Paid via Razorpay UPI • ${formatBillingTimestamp()}`;
      } else if (billBreakdown.total === 0 && billBreakdown.redeemedPoints > 0) {
        paidAtLabel = `Paid via ${billBreakdown.redeemedPoints} Royal Points • ${formatBillingTimestamp()}`;
      } else if (hasPreOrder) {
        paidAtLabel = `Pay at Restaurant • Ordered ${formatBillingTimestamp()}`;
      } else {
        paidAtLabel = `Pay at Restaurant • Pre-booking ₹${billBreakdown.preBookingCharge} • ${formatBillingTimestamp()}`;
      }

      const confirmedDateLabel = formatCalendarDateFromKey(liveDateKey);

      const nextConfirmation: TableBookingConfirmation = {
        bookingCode,
        orderId,
        invoiceNumber,
        dateKey: liveDateKey,
        dateLabel: confirmedDateLabel,
        timeLabel: selectedSlot.label,
        startMinutes,
        durationMinutes,
        endMinutes,
        originalDateKey: liveDateKey,
        originalTimeLabel: selectedSlot.label,
        originalStartMinutes: startMinutes,
        guests,
        table: selectedTable,
        assignedSeats: buildSeatLabels(guests),
        occasion: resolvedOccasion,
        preOrderItems: chosenItems,
        subtotalInr: billBreakdown.subtotal,
        preBookingChargeInr: billBreakdown.preBookingCharge,
        cgstInr: billBreakdown.cgst,
        sgstInr: billBreakdown.sgst,
        taxInr: billBreakdown.tax,
        royalPointsRedeemed: billBreakdown.redeemedPoints,
        pointsDiscountInr: billBreakdown.pointsDiscount,
        royalPointsEarned,
        paymentMethod: activePaymentMethod,
        paymentStatus:
          paymentId ||
          (billBreakdown.total === 0 && billBreakdown.redeemedPoints > 0)
            ? 'paid'
            : 'pay-at-restaurant',
        paymentId,
        totalAmountInr: billBreakdown.total,
        paidAtLabel,
        guestName: billedGuestName,
        guestEmail: billedGuestEmail,
        guestPhone: billedGuestPhone,
      };

      await saveTableReservation({
        confirmation: nextConfirmation,
        dateId,
        timeSlotId,
        uid: userProfile?.uid ?? null,
        guestName: billedGuestName,
        guestEmail: billedGuestEmail,
      });
      setLocalReservations(prev => [
        ...prev.filter(item => item.bookingCode !== bookingCode),
        {
          bookingCode,
          dateKey: liveDateKey,
          tableId: selectedTable.id,
          tableCapacity: selectedTable.capacity,
          startMinutes,
          durationMinutes,
          endMinutes,
        },
      ]);
      onBookingConfirmed?.(nextConfirmation);
      setConfirmation(nextConfirmation);
      setStep('confirmed');
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Could not complete reservation or payment right now. Please try again.';
      setBookingError(message);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleHeaderBack = () => {
    setBookingError(null);
    if (step === 'order') {
      setStep('seats');
      return;
    }
    if (step === 'seats') {
      setStep('details');
      return;
    }
    onBack();
  };

  const backBtnStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const stepBadgeStyle: ViewStyle = {
    backgroundColor:
      step === 'confirmed' ? colors.emeraldSoft : colors.goldSoft,
    borderRadius: radius.full,
  };

  const progressPillActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const progressPillDoneStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emerald,
    borderRadius: radius.full,
  };

  const progressPillIdleStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const heroCardStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
  };

  const heroStatPillStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(245, 196, 81, 0.28)',
    borderRadius: radius.full,
  };

  const cardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  };

  const paymentDockStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
  };

  const pillIdleStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.md,
  };

  const customOccasionInputStyle: TextStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.textPrimary,
  };

  const pillActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.md,
  };

  const pillDisabledStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    opacity: 0.45,
  };

  const stepperBtnStyle: ViewStyle = {
    backgroundColor: colors.heroStops[1],
    borderColor: colors.heroBorder,
    borderRadius: radius.full,
  };

  const dotOpenStyle: ViewStyle = { backgroundColor: colors.emerald };
  const dotFullStyle: ViewStyle = { backgroundColor: colors.ruby };

  const primaryCtaStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
  };

  const disabledCtaStyle: ViewStyle = {
    backgroundColor: colors.border,
    borderRadius: radius.full,
  };

  const secondaryCtaStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const summaryHeroStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  };

  const seatChipStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const errorBannerStyle: ViewStyle = {
    backgroundColor: colors.rubySoft,
    borderColor: colors.ruby,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  };

  const passNotchStyle: ViewStyle = {
    backgroundColor: colors.background,
    borderColor: colors.heroBorder,
  };

  const passDividerStyle: ViewStyle = {
    borderColor: colors.heroBorder,
  };

  const passMetaBoxStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(245, 196, 81, 0.24)',
    borderRadius: radius.md,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textMutedStyle: TextStyle = { color: colors.textMuted };
  const textGoldStyle: TextStyle = { color: colors.gold };
  const textEmeraldStyle: TextStyle = { color: colors.emerald };
  const textRubyStyle: TextStyle = { color: colors.ruby };
  const textPrimaryBtnStyle: TextStyle = { color: colors.primaryText };
  const heroTitleStyle: TextStyle = { color: colors.heroText };
  const heroSubStyle: TextStyle = { color: colors.heroSubtext };
  const heroGoldStyle: TextStyle = { color: colors.heroOrbGold };

  const stepOrder = STEP_LABELS.findIndex(item => item.id === step);
  const stepBadgeLabel =
    step === 'details'
      ? 'STEP 1 OF 3'
      : step === 'seats'
      ? 'STEP 2 OF 3'
      : step === 'order'
      ? 'STEP 3 OF 3'
      : 'CONFIRMED';

  const backLabel =
    step === 'seats'
      ? 'Time & Guests'
      : step === 'order'
      ? '3D Floor'
      : 'Back';

  const renderSlotButton = (slot: DiningTimeSlot) => {
    const availableCount = countSlotAvailability(slot);
    const isActive = slot.id === selectedSlot.id;
    const isFull = availableCount === 0;

    return (
      <Pressable
        key={slot.id}
        testID={`book-time-${slot.id}`}
        accessibilityRole="button"
        disabled={isFull}
        onPress={() => setTimeSlotId(slot.id)}
        style={[
          styles.timeCard,
          isFull
            ? pillDisabledStyle
            : isActive
            ? pillActiveStyle
            : pillIdleStyle,
        ]}>
        <View style={styles.timeTopRow}>
          <Text
            style={[
              typography.cardTitle,
              isActive ? textGoldStyle : textPrimaryStyle,
            ]}>
            {slot.label}
          </Text>
          <View
            style={[styles.slotDot, isFull ? dotFullStyle : dotOpenStyle]}
          />
        </View>
        <Text style={[typography.caption, textSecondaryStyle]}>
          {slot.period} • {isFull ? 'Full' : `${availableCount} open`}
        </Text>
      </Pressable>
    );
  };

  const isOrderStep = step === 'order';

  return (
    <ScreenContainer scrollable={!isOrderStep}>
      <View
        testID="book-table-screen"
        style={isOrderStep ? styles.flexContainer : styles.container}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable
              testID="book-back-button"
              accessibilityRole="button"
              onPress={handleHeaderBack}
              style={({ pressed }) => [
                styles.backButton,
                backBtnStyle,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textPrimaryStyle]}>
                ← {backLabel}
              </Text>
            </Pressable>
          </View>

          <Text style={[typography.title, styles.topTitle, textPrimaryStyle]}>
            Book a Table
          </Text>

          <View style={styles.topRight}>
            <View style={[styles.stepPill, stepBadgeStyle]}>
              <Text
                style={[
                  typography.caption,
                  step === 'confirmed' ? textEmeraldStyle : textGoldStyle,
                ]}>
                {stepBadgeLabel}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.progressBarRow}>
          {STEP_LABELS.map((item, idx) => {
            const isCurrent = item.id === step;
            const isDone = idx < stepOrder || step === 'confirmed';
            return (
              <View
                key={item.id}
                style={[
                  styles.progressChip,
                  isCurrent
                    ? progressPillActiveStyle
                    : isDone
                    ? progressPillDoneStyle
                    : progressPillIdleStyle,
                ]}>
                <Text
                  style={[
                    typography.caption,
                    isCurrent
                      ? textGoldStyle
                      : isDone
                      ? textEmeraldStyle
                      : textMutedStyle,
                  ]}>
                  {item.title}
                </Text>
              </View>
            );
          })}
        </View>

        {bookingError ? (
          <View
            testID={
              step === 'details'
                ? 'booking-details-error'
                : step === 'order'
                ? 'booking-error'
                : 'booking-seats-error'
            }
            style={[styles.errorBanner, errorBannerStyle]}>
            <Text style={[typography.body, textRubyStyle]}>{bookingError}</Text>
          </View>
        ) : null}
        {reservationAvailabilityError ? (
          <View
            testID="booking-availability-error"
            style={[styles.errorBanner, errorBannerStyle]}>
            <Text style={[typography.body, textRubyStyle]}>
              {reservationAvailabilityError}
            </Text>
            <Pressable
              testID="booking-availability-retry"
              accessibilityRole="button"
              onPress={() => setAvailabilityRetryKey(value => value + 1)}
              style={styles.availabilityRetryButton}>
              <Text style={[typography.caption, textGoldStyle]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {step === 'details' ? (
          <View testID="book-step-details">
            <GradientSurface
              stops={colors.heroStops}
              style={[styles.heroCard, heroCardStyle]}>
              <Text style={[typography.caption, heroGoldStyle]}>
                ♛ ABQ CONCIERGE RESERVATION
              </Text>
              <Text style={[typography.title, heroTitleStyle]}>
                {selectedDateLabel} • {selectedSlot.label} • {guests}{' '}
                {guests === 1 ? 'Guest' : 'Guests'}
              </Text>
              <Text style={[typography.body, heroSubStyle]}>
                {getTierRecommendation(guests)}
              </Text>
              <View style={styles.heroStatsRow}>
                <View style={[styles.heroStatPill, heroStatPillStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    {matchingTables.length} TABLES READY FOR {guests}P
                  </Text>
                </View>
                <View style={[styles.heroStatPill, heroStatPillStyle]}>
                  <Text style={[typography.caption, heroTitleStyle]}>
                    {selectedSlot.period.toUpperCase()}
                  </Text>
                </View>
                <View
                  testID="book-live-clock"
                  style={[styles.heroStatPill, heroStatPillStyle]}>
                  <Text style={[typography.caption, textEmeraldStyle]}>
                    LIVE • {formatClockTime(currentNow)}
                  </Text>
                </View>
              </View>
            </GradientSurface>

            <View style={[styles.sectionCard, cardStyle]}>
              <Text style={[typography.caption, textGoldStyle]}>
                1. SELECT DINING DAY
              </Text>
              <View style={styles.dateRow}>
                {DINING_DATES.map(item => {
                  const isActive = item.id === dateId;
                  const subText =
                    item.id === 'today'
                      ? formatDisplayDate(today)
                      : formatDisplayDate(tomorrow);
                  return (
                    <Pressable
                      key={item.id}
                      testID={`book-date-${item.id}`}
                      accessibilityRole="button"
                      onPress={() => handleSelectDate(item.id)}
                      style={[
                        styles.datePill,
                        isActive ? pillActiveStyle : pillIdleStyle,
                      ]}>
                      <Text
                        style={[
                          typography.cardTitle,
                          isActive ? textGoldStyle : textPrimaryStyle,
                        ]}>
                        {item.label}
                      </Text>
                      <Text style={[typography.caption, textMutedStyle]}>
                        {subText}
                      </Text>
                    </Pressable>
                  );
                })}

                <Pressable
                  testID="book-custom-date-button"
                  accessibilityRole="button"
                  onPress={() => setShowCalendar(prev => !prev)}
                  style={[
                    styles.datePill,
                    isCustomDate || showCalendar
                      ? pillActiveStyle
                      : pillIdleStyle,
                  ]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      typography.cardTitle,
                      isCustomDate || showCalendar
                        ? textGoldStyle
                        : textPrimaryStyle,
                    ]}>
                    Custom date
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[typography.caption, textMutedStyle]}>
                    {customDateKey ? formatCustomDateLabel(customDateKey) : 'Pick day'}
                  </Text>
                </Pressable>
              </View>

              {showCalendar ? (
                <View style={[styles.calendarWrap, pillIdleStyle]}>
                  <View style={styles.calendarHeader}>
                    <Pressable
                      testID="book-calendar-previous-month"
                      accessibilityRole="button"
                      disabled={isPrevMonthDisabled}
                      onPress={() =>
                        setCalendarMonth(
                          prev =>
                            new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                        )
                      }
                      style={[
                        styles.monthNavBtn,
                        isPrevMonthDisabled && styles.disabledBtn,
                      ]}>
                      <Text style={[typography.cardTitle, textGoldStyle]}>‹</Text>
                    </Pressable>
                    <Text style={[typography.cardTitle, textPrimaryStyle]}>
                      {MONTHS[calendarMonth.getMonth()]}{' '}
                      {calendarMonth.getFullYear()}
                    </Text>
                    <Pressable
                      testID="book-calendar-next-month"
                      accessibilityRole="button"
                      onPress={() =>
                        setCalendarMonth(
                          prev =>
                            new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                        )
                      }
                      style={styles.monthNavBtn}>
                      <Text style={[typography.cardTitle, textGoldStyle]}>›</Text>
                    </Pressable>
                  </View>

                  <View style={styles.weekdaysRow}>
                    {WEEKDAYS.map(day => (
                      <Text
                        key={day}
                        style={[styles.weekdayCell, typography.caption, textMutedStyle]}>
                        {day}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.calendarGrid}>
                    {calendarCells.map(cell => {
                      if (!cell.day || !cell.dateKey) {
                        return (
                          <View key={cell.key} style={styles.calendarCell} />
                        );
                      }
                      const isPicked = customDateKey === cell.dateKey;
                      return (
                        <Pressable
                          key={cell.key}
                          testID={`book-calendar-day-${cell.dateKey}`}
                          accessibilityRole="button"
                          disabled={cell.disabled}
                          onPress={() =>
                            handleSelectDate(`custom-${cell.dateKey}`)
                          }
                          style={[
                            styles.calendarCell,
                            isPicked && pillActiveStyle,
                            cell.disabled && styles.disabledBtn,
                          ]}>
                          <Text
                            style={[
                              typography.caption,
                              isPicked
                                ? textGoldStyle
                                : cell.disabled
                                ? textMutedStyle
                                : textPrimaryStyle,
                            ]}>
                            {cell.day}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={[styles.sectionCard, cardStyle]}>
              <Text style={[typography.caption, textGoldStyle]}>
                2. NUMBER OF PEOPLE DINING
              </Text>
              <View style={styles.guestStepperRow}>
                <View style={styles.guestCopy}>
                  <Text
                    testID="book-guests-count"
                    style={[typography.display, textPrimaryStyle]}>
                    {guests} {guests === 1 ? 'Guest' : 'Guests'}
                  </Text>
                  <Text style={[typography.body, textSecondaryStyle]}>
                    {getTierRecommendation(guests)}
                  </Text>
                </View>

                <View style={styles.stepperControls}>
                  <Pressable
                    testID="book-guests-minus"
                    accessibilityRole="button"
                    accessibilityLabel="Decrease number of guests"
                    disabled={guests <= MIN_GUESTS}
                    onPress={() => setGuests(g => Math.max(MIN_GUESTS, g - 1))}
                    style={({ pressed }) => [
                      styles.stepperButton,
                      stepperBtnStyle,
                      guests <= MIN_GUESTS && styles.disabledBtn,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.title, heroGoldStyle]}>−</Text>
                  </Pressable>

                  <Pressable
                    testID="book-guests-plus"
                    accessibilityRole="button"
                    accessibilityLabel="Increase number of guests"
                    disabled={guests >= MAX_GUESTS}
                    onPress={() => setGuests(g => Math.min(MAX_GUESTS, g + 1))}
                    style={({ pressed }) => [
                      styles.stepperButton,
                      stepperBtnStyle,
                      guests >= MAX_GUESTS && styles.disabledBtn,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.title, heroGoldStyle]}>+</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.quickCountRow}>
                {DINING_PARTY_QUICK_COUNTS.map(count => {
                  const isActive = guests === count;
                  return (
                    <Pressable
                      key={count}
                      testID={`book-guests-quick-${count}`}
                      accessibilityRole="button"
                      onPress={() => setGuests(count)}
                      style={[
                        styles.quickCountPill,
                        isActive ? pillActiveStyle : pillIdleStyle,
                      ]}>
                      <Text
                        style={[
                          typography.caption,
                          isActive ? textGoldStyle : textSecondaryStyle,
                        ]}>
                        {count} People
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.sectionCard, cardStyle]}>
              <View style={styles.sectionHeaderInline}>
                <Text style={[typography.caption, textGoldStyle]}>
                  3. PREFERRED DINING TIME
                </Text>
                <View
                  testID="book-slot-tier-badge"
                  style={[styles.slotTierPill, pillActiveStyle]}>
                  <Text style={[typography.caption, textGoldStyle]}>
                    {slotTier.tierLabel}
                  </Text>
                </View>
              </View>

              <Text style={[typography.caption, textMutedStyle]}>
                AFTERNOON LUNCH
              </Text>
              {lunchSlots.length > 0 ? (
                <View style={styles.timeGrid}>
                  {lunchSlots.map(renderSlotButton)}
                </View>
              ) : (
                <View
                  testID="book-lunch-closed-notice"
                  style={[styles.closedSlotNote, pillDisabledStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>
                    Lunch slots closed for today — pick Tomorrow or a custom
                    date for lunch.
                  </Text>
                </View>
              )}

              <Text style={[typography.caption, styles.eveningHeading, textMutedStyle]}>
                ROYAL EVENING &amp; DINNER
              </Text>
              {dinnerSlots.length > 0 ? (
                <View style={styles.timeGrid}>
                  {dinnerSlots.map(renderSlotButton)}
                </View>
              ) : (
                <View
                  testID="book-dinner-closed-notice"
                  style={[styles.closedSlotNote, pillDisabledStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>
                    Evening dinner slots ended for today — select Tomorrow or a
                    future date.
                  </Text>
                </View>
              )}
            </View>

            <Pressable
              testID="book-view-seats-button"
              accessibilityRole="button"
              disabled={
                availableSlotsForDate.length === 0 ||
                reservationAvailabilityStatus === 'loading'
              }
              onPress={() => {
                if (reservationAvailabilityStatus === 'error') {
                  setAvailabilityRetryKey(value => value + 1);
                  return;
                }
                handleOpenSeatMap();
              }}
              style={({ pressed }) => [
                styles.primaryCta,
                primaryCtaStyle,
                (availableSlotsForDate.length === 0 ||
                  reservationAvailabilityStatus === 'loading') &&
                  styles.disabledBtn,
                pressed &&
                  availableSlotsForDate.length > 0 &&
                  reservationAvailabilityStatus !== 'loading' &&
                  styles.pressed,
              ]}>
              <Text style={[typography.cardTitle, textPrimaryBtnStyle]}>
                {reservationAvailabilityStatus === 'loading'
                  ? 'Checking table availability…'
                  : reservationAvailabilityError
                  ? 'Retry availability check →'
                  : availableSlotsForDate.length === 0
                  ? 'Select Tomorrow or Custom Date →'
                  : 'View 3D Seat Arrangement →'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 'seats' ? (
          <View testID="book-step-seats">
            <GradientSurface
              stops={colors.heroStops}
              style={[styles.summaryStrip, summaryHeroStyle]}>
              <View style={styles.summaryInfo}>
                <Text style={[typography.caption, heroGoldStyle]}>
                  3D FLOOR AVAILABILITY • {matchingTables.length} MATCHING
                </Text>
                <Text style={[typography.cardTitle, heroTitleStyle]}>
                  {selectedDateLabel} • {selectedSlot.label} • {guests}{' '}
                  {guests === 1 ? 'Person' : 'People'}
                </Text>
              </View>
              <Pressable
                testID="book-edit-details-button"
                accessibilityRole="button"
                onPress={() => setStep('details')}
                style={({ pressed }) => [
                  styles.editButton,
                  heroStatPillStyle,
                  pressed && styles.pressed,
                ]}>
                <Text style={[typography.caption, heroGoldStyle]}>Edit</Text>
              </Pressable>
            </GradientSurface>

            <DiningFloor3D
              tables={DINING_TABLES}
              partySize={guests}
              reservedTableIds={reservedSetForSlot}
              selectedTableId={selectedTable?.id ?? null}
              onSelectTable={handleSelectTable}
            />

            {matchingTables.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tableDeckRow}>
                {matchingTables.map(item => {
                  const isPicked = selectedTable?.id === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`book-table-card-${item.id}`}
                      accessibilityRole="button"
                      onPress={() => handleSelectTable(item)}
                      style={[
                        styles.tableDeckCard,
                        isPicked ? pillActiveStyle : pillIdleStyle,
                      ]}>
                      <View style={styles.tableDeckTop}>
                        <Text
                          style={[
                            typography.cardTitle,
                            isPicked ? textGoldStyle : textPrimaryStyle,
                          ]}>
                          {item.code}
                        </Text>
                        <Text style={[typography.caption, textEmeraldStyle]}>
                          {item.capacity} SEATS • ₹
                          {getTablePreBookingCharge(item.capacity)}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[typography.caption, textSecondaryStyle]}>
                        {item.zone}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {selectedTable ? (
              <>
                <TablePhotoPreview table={selectedTable} guestCount={guests} />

                <View
                  testID="book-selected-table-card"
                  style={[styles.sectionCard, cardStyle]}>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    ASSIGNED 3D SEATS ({guests}{' '}
                    {guests === 1 ? 'GUEST' : 'GUESTS'}):
                  </Text>
                  <View style={styles.seatChipsRow}>
                    {buildSeatLabels(guests).map(seat => (
                      <View key={seat} style={[styles.seatChip, seatChipStyle]}>
                        <Text style={[typography.caption, textGoldStyle]}>
                          Seat {seat}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <Text style={[typography.caption, textSecondaryStyle]}>
                    DINING OCCASION:
                  </Text>
                  <View style={styles.occasionRow}>
                    {DINING_OCCASIONS.map(item => {
                      const isPicked = item === occasion;
                      return (
                        <Pressable
                          key={item}
                          testID={`book-occasion-${item
                            .toLowerCase()
                            .replace(/\s+/g, '-')}`}
                          accessibilityRole="button"
                          onPress={() => setOccasion(item)}
                          style={[
                            styles.occasionPill,
                            isPicked ? pillActiveStyle : pillIdleStyle,
                          ]}>
                          <Text
                            style={[
                              typography.caption,
                              isPicked ? textGoldStyle : textSecondaryStyle,
                            ]}>
                            {item}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {occasion === 'Custom' ? (
                    <TextInput
                      testID="book-custom-occasion-input"
                      value={customOccasion}
                      onChangeText={setCustomOccasion}
                      placeholder="Enter your occasion / purpose (e.g., Team Dinner, Proposal)"
                      placeholderTextColor={colors.textMuted}
                      maxLength={60}
                      returnKeyType="done"
                      style={[
                        typography.body,
                        styles.customOccasionInput,
                        customOccasionInputStyle,
                      ]}
                    />
                  ) : null}
                </View>

                <View style={styles.seatActionStack}>
                  <Pressable
                    testID="book-preorder-button"
                    accessibilityRole="button"
                    onPress={() => {
                      setBookingError(null);
                      setStep('order');
                    }}
                    style={({ pressed }) => [
                      styles.primaryCta,
                      primaryCtaStyle,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.cardTitle, textPrimaryBtnStyle]}>
                      Pre-order Dishes or Confirm →
                    </Text>
                  </Pressable>

                  <Pressable
                    testID="book-confirm-button"
                    accessibilityRole="button"
                    disabled={
                      isConfirming ||
                      reservationAvailabilityStatus !== 'ready'
                    }
                    onPress={() => handleConfirmBooking(false)}
                    style={({ pressed }) => [
                      styles.secondaryCta,
                      secondaryCtaStyle,
                      pressed && styles.pressed,
                    ]}>
                    {isConfirming ? (
                      <ActivityIndicator size="small" color={colors.gold} />
                    ) : (
                      <Text style={[typography.cardTitle, textPrimaryStyle]}>
                        Instant Book Table {selectedTable.code} ({guests}{' '}
                        {guests === 1 ? 'Seat' : 'Seats'})
                      </Text>
                    )}
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={[styles.sectionCard, cardStyle]}>
                <Text style={[typography.cardTitle, textRubyStyle]}>
                  No matching tables left at {selectedSlot.label}
                </Text>
                <Text style={[typography.body, textSecondaryStyle]}>
                  All tables for {guests} guests are already reserved for this
                  time slot. Tap Edit to pick another time.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        {step === 'order' && selectedTable ? (
          <View testID="book-step-order" style={styles.flexContainer}>
            <GradientSurface
              stops={colors.heroStops}
              style={[styles.summaryStrip, summaryHeroStyle]}>
              <View style={styles.summaryInfo}>
                <Text style={[typography.caption, heroGoldStyle]}>
                  PRE-ORDER FOR TABLE {selectedTable.code} •{' '}
                  {selectedTable.zone.toUpperCase()}
                </Text>
                <Text style={[typography.cardTitle, heroTitleStyle]}>
                  {selectedDateLabel} • {selectedSlot.label} • {guests} Guests
                </Text>
              </View>
            </GradientSurface>

            <View style={styles.preOrderWrap}>
              <PreOrderMenu
                quantities={preOrderQuantities}
                onChangeQuantity={handleChangePreOrderQuantity}
              />
            </View>

            <View
              testID="order-payment-section"
              style={[styles.paymentDock, paymentDockStyle]}>
              <View style={styles.billSummaryRow}>
                <Text style={[typography.caption, textGoldStyle]}>
                  PAYMENT OPTION
                </Text>
                <Text style={[typography.caption, textPrimaryStyle]}>
                  {preOrderTotalCount > 0
                    ? `${preOrderTotalCount} ${
                        preOrderTotalCount === 1 ? 'item' : 'items'
                      } + ₹${preOrderBill.preBookingCharge} (${
                        selectedTable.capacity
                      }P) • Total ₹${formatInrValue(preOrderBill.total)}`
                    : `Pre-Booking (${selectedTable.capacity}-Seater) • Total ₹${formatInrValue(
                        preOrderBill.total,
                      )}`}
                </Text>
              </View>

              {maxRedeemablePoints > 0 ? (
                <View
                  testID="royal-points-discount-card"
                  style={[
                    styles.pointsDiscountBox,
                    useRoyalPoints ? pillActiveStyle : pillIdleStyle,
                  ]}>
                  <View style={styles.pointsInfoCol}>
                    <Text style={[typography.caption, textGoldStyle]}>
                      ★ ROYAL POINTS ({availableRoyalPoints} PTS • 1 Pt = ₹0.1)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      {useRoyalPoints
                        ? `Applied ${preOrderBill.redeemedPoints} Pts (-₹${formatInrValue(
                            preOrderBill.pointsDiscount,
                          )})`
                        : `Use up to ${maxRedeemablePoints} Pts for -₹${formatInrValue(
                            maxRedeemablePoints * ROYAL_POINT_VALUE_INR,
                          )} off`}
                    </Text>
                  </View>
                  <Pressable
                    testID="royal-points-toggle"
                    accessibilityRole="button"
                    onPress={() => {
                      setBookingError(null);
                      setUseRoyalPoints(prev => {
                        const next = !prev;
                        if (next && requestedRedeemPoints === null) {
                          setRequestedRedeemPoints(maxRedeemablePoints);
                        }
                        return next;
                      });
                    }}
                    style={[
                      styles.pointsToggleBtn,
                      useRoyalPoints ? primaryCtaStyle : secondaryCtaStyle,
                    ]}>
                    <Text
                      style={[
                        typography.caption,
                        useRoyalPoints ? textPrimaryBtnStyle : textGoldStyle,
                      ]}>
                      {useRoyalPoints ? 'Applied ✓' : 'Apply Pts'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.paymentMethodRow}>
                <Pressable
                  testID="payment-method-pay_at_restaurant"
                  accessibilityRole="button"
                  onPress={() => {
                    setBookingError(null);
                    setPaymentMethod('pay_at_restaurant');
                  }}
                  style={[
                    styles.paymentMethodCard,
                    paymentMethod === 'pay_at_restaurant'
                      ? pillActiveStyle
                      : pillIdleStyle,
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      paymentMethod === 'pay_at_restaurant'
                        ? textGoldStyle
                        : textPrimaryStyle,
                    ]}>
                    Pay at Restaurant
                  </Text>
                  <Text style={[typography.caption, textMutedStyle]}>
                    Settle bill at table
                  </Text>
                </Pressable>

                <Pressable
                  testID="payment-method-razorpay_upi"
                  accessibilityRole="button"
                  onPress={() => {
                    setBookingError(null);
                    setPaymentMethod('razorpay_upi');
                  }}
                  style={[
                    styles.paymentMethodCard,
                    paymentMethod === 'razorpay_upi'
                      ? pillActiveStyle
                      : pillIdleStyle,
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      paymentMethod === 'razorpay_upi'
                        ? textGoldStyle
                        : textPrimaryStyle,
                    ]}>
                    Razorpay / UPI Apps
                  </Text>
                  <Text style={[typography.caption, textMutedStyle]}>
                    GPay • PhonePe • Paytm
                  </Text>
                </Pressable>
              </View>

              {paymentMethod === 'razorpay_upi' && !isRazorpayConfigured() ? (
                <Text style={[typography.caption, textMutedStyle]}>
                  Add your Razorpay Key ID in src/constants/payment.ts to open
                  live UPI apps.
                </Text>
              ) : null}
            </View>

            <Pressable
              testID="book-order-confirm-button"
              accessibilityRole="button"
              disabled={
                isConfirming ||
                reservationAvailabilityStatus !== 'ready'
              }
              onPress={() => handleConfirmBooking(preOrderTotalCount > 0)}
              style={({ pressed }) => [
                styles.primaryCta,
                styles.orderCta,
                primaryCtaStyle,
                (isConfirming ||
                  reservationAvailabilityStatus !== 'ready') &&
                  disabledCtaStyle,
                pressed && styles.pressed,
              ]}>
              {isConfirming ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={[typography.cardTitle, textPrimaryBtnStyle]}>
                  {preOrderBill.total === 0 && preOrderBill.redeemedPoints > 0
                    ? `Confirm with Royal Points (${preOrderBill.redeemedPoints} Pts)`
                    : paymentMethod === 'razorpay_upi'
                    ? `Pay ₹${formatInrValue(preOrderBill.total)} via Razorpay / UPI`
                    : preOrderTotalCount === 0
                    ? `Confirm Table Only (₹${formatInrValue(preOrderBill.total)} Fee)`
                    : `Confirm Table & Pre-order (${preOrderTotalCount})`}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {step === 'confirmed' && confirmation ? (
          <View testID="book-confirmation-card">
            <GradientSurface
              stops={colors.heroStops}
              style={[styles.confirmCard, heroCardStyle]}>
              <View style={styles.passHeader}>
                <View>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    ♛ ABQ VIP DINING PASS
                  </Text>
                  <Text style={[typography.display, heroTitleStyle]}>
                    {confirmation.bookingCode}
                  </Text>
                </View>
                <View style={[styles.heroStatPill, heroStatPillStyle]}>
                  <Text style={[typography.caption, textEmeraldStyle]}>
                    ✓ CONFIRMED
                  </Text>
                </View>
              </View>

              <Text style={[typography.body, heroSubStyle]}>
                Prepared for {userProfile?.fullName || 'Valued Guest'} •{' '}
                {confirmation.occasion}
              </Text>

              <View style={styles.passDividerRow}>
                <View style={[styles.passNotchLeft, passNotchStyle]} />
                <View style={[styles.passDashedLine, passDividerStyle]} />
                <View style={[styles.passNotchRight, passNotchStyle]} />
              </View>

              <View style={styles.passMetaGrid}>
                <View style={[styles.passMetaBox, passMetaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    DATE &amp; HOLD WINDOW
                  </Text>
                  <Text style={[typography.cardTitle, heroTitleStyle]}>
                    {confirmation.dateLabel} • {confirmation.timeLabel}
                  </Text>
                  {typeof confirmation.startMinutes === 'number' &&
                  typeof confirmation.endMinutes === 'number' ? (
                    <Text style={[typography.caption, heroSubStyle]}>
                      Reserved {formatMinutesTo12Hour(confirmation.startMinutes)} –{' '}
                      {formatMinutesTo12Hour(confirmation.endMinutes)} (
                      {Math.round((confirmation.durationMinutes ?? 60) / 60)} hr hold)
                    </Text>
                  ) : null}
                </View>
                <View style={[styles.passMetaBox, passMetaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    TABLE &amp; ZONE
                  </Text>
                  <Text style={[typography.cardTitle, heroTitleStyle]}>
                    Table {confirmation.table.code} • {confirmation.table.zone}
                  </Text>
                </View>
              </View>

              <View style={styles.passMetaGrid}>
                <View style={[styles.passMetaBox, passMetaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    ORDER ID
                  </Text>
                  <Text style={[typography.cardTitle, heroTitleStyle]}>
                    {confirmation.orderId || `ORD-${confirmation.bookingCode}`}
                  </Text>
                </View>
                <View style={[styles.passMetaBox, passMetaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    INVOICE NO
                  </Text>
                  <Text style={[typography.cardTitle, heroTitleStyle]}>
                    {confirmation.invoiceNumber || `INV-${confirmation.bookingCode}`}
                  </Text>
                </View>
              </View>

              <View style={[styles.passMetaBox, passMetaBoxStyle]}>
                <Text style={[typography.caption, heroGoldStyle]}>
                  ASSIGNED 3D SEATS ({confirmation.guests}{' '}
                  {confirmation.guests === 1 ? 'GUEST' : 'GUESTS'})
                </Text>
                <Text style={[typography.cardTitle, heroTitleStyle]}>
                  Seats Reserved: {confirmation.assignedSeats.join(', ')}
                </Text>
                <Text style={[typography.body, heroSubStyle]}>
                  {confirmation.table.perks}
                </Text>
              </View>
            </GradientSurface>

            <TablePhotoPreview
              table={confirmation.table}
              guestCount={confirmation.guests}
              confirmed
            />

              {confirmation.preOrderItems.length > 0 ? (
                <View
                  testID="confirmed-preorder"
                  style={[styles.sectionCard, cardStyle]}>
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textGoldStyle]}>
                      ORDER BILLING RECEIPT
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        confirmation.paymentStatus === 'paid'
                          ? textEmeraldStyle
                          : textSecondaryStyle,
                      ]}>
                      {confirmation.paymentStatus === 'paid'
                        ? `PAID VIA RAZORPAY${
                            confirmation.paymentId
                              ? ` • ${confirmation.paymentId}`
                              : ''
                          }`
                        : 'PAY AT RESTAURANT'}
                    </Text>
                  </View>

                  <View style={styles.billMetaBlock}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Order ID: {confirmation.orderId || `ORD-${confirmation.bookingCode}`}
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Invoice No: {confirmation.invoiceNumber || `INV-${confirmation.bookingCode}`}
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Billed To: {confirmation.guestName || userProfile?.fullName || 'ABQ Guest'}
                      {confirmation.guestEmail ? ` • ${confirmation.guestEmail}` : ''}
                      {confirmation.guestPhone ? ` • ${confirmation.guestPhone}` : ''}
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Payment Method:{' '}
                      {confirmation.paymentMethod === 'razorpay_upi'
                        ? 'Razorpay / UPI'
                        : 'Pay at Restaurant'}
                      {confirmation.paymentId ? ` • ID: ${confirmation.paymentId}` : ''}
                    </Text>
                    {confirmation.paidAtLabel ? (
                      <Text style={[typography.caption, textSecondaryStyle]}>
                        Status: {confirmation.paidAtLabel}
                      </Text>
                    ) : null}
                  </View>

                  {confirmation.preOrderItems.map(item => {
                    const lineTotal =
                      parseInrAmount(item.unitPrice) * item.quantity;
                    return (
                      <View key={item.dishId} style={styles.confirmedDishRow}>
                        <Text style={[typography.body, textPrimaryStyle]}>
                          {item.quantity} × {item.name} ({item.unitPrice})
                        </Text>
                        <Text style={[typography.caption, textGoldStyle]}>
                          ₹{lineTotal}
                        </Text>
                      </View>
                    );
                  })}

                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Items Subtotal
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹
                      {confirmation.subtotalInr ??
                        calculateOrderBill(
                          confirmation.preOrderItems,
                          confirmation.table.capacity,
                        ).subtotal}
                    </Text>
                  </View>
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Pre-Booking Charge ({confirmation.table.capacity}-Seater)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹
                      {confirmation.preBookingChargeInr ??
                        calculateOrderBill(
                          confirmation.preOrderItems,
                          confirmation.table.capacity,
                        ).preBookingCharge}
                    </Text>
                  </View>
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      CGST (2.5%)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹
                      {confirmation.cgstInr ??
                        calculateOrderBill(
                          confirmation.preOrderItems,
                          confirmation.table.capacity,
                        ).cgst}
                    </Text>
                  </View>
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      SGST (2.5%)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹
                      {confirmation.sgstInr ??
                        calculateOrderBill(
                          confirmation.preOrderItems,
                          confirmation.table.capacity,
                        ).sgst}
                    </Text>
                  </View>

                  {(confirmation.pointsDiscountInr ?? 0) > 0 ? (
                    <View style={styles.billSummaryRow}>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        Royal Points Discount (
                        {confirmation.royalPointsRedeemed ?? 0} Pts @ ₹0.1)
                      </Text>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        -₹{formatInrValue(confirmation.pointsDiscountInr ?? 0)}
                      </Text>
                    </View>
                  ) : null}

                  {typeof confirmation.totalAmountInr === 'number' ? (
                    <View style={styles.billSummaryRow}>
                      <Text style={[typography.cardTitle, textPrimaryStyle]}>
                        Total Bill (incl. GST &amp; Booking Fee)
                      </Text>
                      <Text style={[typography.cardTitle, textGoldStyle]}>
                        ₹{formatInrValue(confirmation.totalAmountInr)}
                      </Text>
                    </View>
                  ) : null}

                  {(confirmation.royalPointsEarned ?? 0) > 0 ? (
                    <View
                      testID="confirmed-points-earned"
                      style={[styles.pointsEarnedBanner, pillActiveStyle]}>
                      <Text style={[typography.caption, textGoldStyle]}>
                        ★ +{confirmation.royalPointsEarned} Royal Points Earned
                        from your food items!
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View
                  testID="confirmed-order-summary"
                  style={[styles.sectionCard, cardStyle]}>
                  <Text style={[typography.caption, textGoldStyle]}>
                    RESERVATION &amp; BILLING SUMMARY
                  </Text>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    Order ID: {confirmation.orderId || `ORD-${confirmation.bookingCode}`}
                  </Text>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    Invoice No: {confirmation.invoiceNumber || `INV-${confirmation.bookingCode}`}
                  </Text>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    Billed To: {confirmation.guestName || userProfile?.fullName || 'ABQ Guest'}
                    {confirmation.guestEmail ? ` • ${confirmation.guestEmail}` : ''}
                  </Text>
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Pre-Booking Charge ({confirmation.table.capacity}-Seater)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹
                      {confirmation.preBookingChargeInr ??
                        getTablePreBookingCharge(confirmation.table.capacity)}
                    </Text>
                  </View>
                  {(confirmation.pointsDiscountInr ?? 0) > 0 ? (
                    <View style={styles.billSummaryRow}>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        Royal Points Discount (
                        {confirmation.royalPointsRedeemed ?? 0} Pts @ ₹0.1)
                      </Text>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        -₹{formatInrValue(confirmation.pointsDiscountInr ?? 0)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.billSummaryRow}>
                    <Text style={[typography.cardTitle, textPrimaryStyle]}>
                      Total Payable
                    </Text>
                    <Text style={[typography.cardTitle, textGoldStyle]}>
                      ₹
                      {formatInrValue(
                        confirmation.totalAmountInr ??
                          getTablePreBookingCharge(confirmation.table.capacity),
                      )}
                    </Text>
                  </View>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    Payment:{' '}
                    {confirmation.paymentStatus === 'paid'
                      ? `Paid Online${
                          confirmation.paymentId ? ` • ${confirmation.paymentId}` : ''
                        }`
                      : 'Pay at Restaurant (Dishes ordered on arrival)'}
                  </Text>
                </View>
              )}

            <View style={styles.confirmActions}>
              {onOpenMenu ? (
                <Pressable
                  testID="book-done-explore-menu"
                  accessibilityRole="button"
                  onPress={onOpenMenu}
                  style={({ pressed }) => [
                    styles.primaryCta,
                    primaryCtaStyle,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[typography.cardTitle, textPrimaryBtnStyle]}>
                    Explore Royal Menu
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                testID="book-done-home"
                accessibilityRole="button"
                onPress={onBack}
                style={({ pressed }) => [
                  styles.secondaryCta,
                  secondaryCtaStyle,
                  pressed && styles.pressed,
                ]}>
                <Text style={[typography.cardTitle, textPrimaryStyle]}>
                  Back to Home
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 28,
  },
  flexContainer: {
    flex: 1,
    paddingBottom: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  topLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topTitle: {
    textAlign: 'center',
  },
  topRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  backButton: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  progressChip: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 6,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  heroCard: {
    borderWidth: 1,
    gap: 6,
  },
  heroStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  heroStatPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sectionCard: {
    borderWidth: 1,
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  datePill: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  calendarWrap: {
    borderWidth: 1,
    padding: 10,
    marginTop: 6,
    gap: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  weekdaysRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    width: '14.28%',
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.28%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  guestStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  guestCopy: {
    flex: 1,
    gap: 2,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCountRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  quickCountPill: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  eveningHeading: {
    marginTop: 6,
  },
  sectionHeaderInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  slotTierPill: {
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  closedSlotNote: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  timeCard: {
    width: '48%',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  timeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  primaryCta: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  secondaryCta: {
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  seatActionStack: {
    gap: 10,
  },
  summaryStrip: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryInfo: {
    flex: 1,
    gap: 2,
  },
  editButton: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  tableDeckRow: {
    gap: 10,
    paddingBottom: 10,
  },
  tableDeckCard: {
    width: 146,
    borderWidth: 1.2,
    padding: 12,
    gap: 4,
    marginBottom: 0,
  },
  tableDeckTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seatChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  seatChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  occasionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  occasionPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  customOccasionInput: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  preOrderWrap: {
    flex: 1,
    minHeight: 180,
    marginBottom: 8,
  },
  paymentDock: {
    borderWidth: 1,
    padding: 10,
    gap: 6,
    marginBottom: 6,
    flexShrink: 0,
  },
  orderCta: {
    flexShrink: 0,
  },
  billSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  billMetaBlock: {
    gap: 2,
    paddingBottom: 6,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentMethodCard: {
    flex: 1,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  pointsDiscountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  pointsInfoCol: {
    flex: 1,
    gap: 1,
  },
  pointsToggleBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pointsEarnedBanner: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
  },
  errorBanner: {
    borderWidth: 1,
  },
  availabilityRetryButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  confirmCard: {
    borderWidth: 1.5,
    gap: 10,
    marginTop: 6,
  },
  passHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  passDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
    marginHorizontal: -24,
  },
  passNotchLeft: {
    width: 14,
    height: 24,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 0,
  },
  passDashedLine: {
    flex: 1,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  passNotchRight: {
    width: 14,
    height: 24,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1,
    borderRightWidth: 0,
  },
  passMetaGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  passMetaBox: {
    flex: 1,
    borderWidth: 1,
    padding: 10,
    gap: 3,
  },
  confirmedDishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  confirmActions: {
    gap: 10,
    marginTop: 8,
  },
});
