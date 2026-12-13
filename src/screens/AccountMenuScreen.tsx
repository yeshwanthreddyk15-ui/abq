import React, { useMemo, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import {
  GradientSurface,
  OtpVerificationRow,
  ScreenContainer,
} from '../components';
import { APP_INFO, getTableHoldDurationMinutes } from '../constants';
import { useAppTheme, useChannelOtp } from '../hooks';
import {
  INITIAL_ROYAL_POINTS,
  ROYAL_POINT_VALUE_INR,
  calculateOrderBill,
  calculateRoyalPointsDiscount,
  fetchActiveReservations,
  formatBillingTimestamp,
  formatInrValue,
  generateOrderReference,
  openRazorpayUpiPayment,
  parseInrAmount,
  pickProfilePhoto,
  RESERVATION_CANCELLATION_FEE_RATE,
  roundInr,
  ROYAL_POINTS_PER_RUPEE,
  updateUserAccountDetails,
  type ActiveTableReservation,
} from '../services';
import type { DiningBookingRecord, UserProfile } from '../types';
import {
  formatBookingDateLabel,
  formatCalendarDateFromKey,
  formatDateKeyDisplay,
  formatMinutesTo12Hour,
  getEditableDateOptions,
  getEditableSlotOptions,
  parseBookingDateKey,
  parseSlotMinutes,
  validateEmail,
  validateOptionalPhone,
} from '../utils';

type BookingFilterTab = 'all' | 'booked' | 'done' | 'cancelled';

interface AccountMenuScreenProps {
  onBack: () => void;
  onOpenBookTable: () => void;
  onSignOut: () => Promise<void> | void;
  onMarkBookingDone: (bookingCode: string) => void;
  onCancelBooking: (bookingCode: string) => Promise<void>;
  onBookingPaid?: (
    bookingCode: string,
    paymentId: string,
    orderId?: string,
    invoiceNumber?: string,
    paidAtLabel?: string,
    discountUpdate?: {
      royalPointsRedeemed: number;
      pointsDiscountInr: number;
      totalAmountInr: number;
    },
  ) => void;
  onBookingRescheduled?: (schedule: {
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
  }) => Promise<void> | void;
  onProfileUpdated?: (profile: UserProfile) => void;
  royalPoints?: number;
  userProfile?: UserProfile | null;
  userEmail?: string | null;
  demoBookingsError?: string | null;
  bookings: readonly DiningBookingRecord[];
}

function getInitials(name?: string, email?: string | null): string {
  const source = (name || email || 'ABQ').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Top-right Account & Dining Hub screen presenting account details,
 * Booked & Done reservations with tap-to-view order & billing details,
 * restaurant contact info, and sign out.
 */
export function AccountMenuScreen({
  onBack,
  onOpenBookTable,
  onSignOut,
  onMarkBookingDone,
  onCancelBooking,
  onBookingPaid,
  onBookingRescheduled,
  onProfileUpdated,
  royalPoints,
  userProfile,
  userEmail,
  demoBookingsError,
  bookings,
}: AccountMenuScreenProps) {
  const { colors, radius, spacing, typography } = useAppTheme();
  const [bookingFilter, setBookingFilter] = useState<BookingFilterTab>('all');
  const [selectedBookingCode, setSelectedBookingCode] = useState<string | null>(
    null,
  );
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [payingCode, setPayingCode] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancellationError, setCancellationError] = useState<string | null>(
    null,
  );
  const [applyDetailPoints, setApplyDetailPoints] = useState(false);
  const [editingBookingCode, setEditingBookingCode] = useState<string | null>(
    null,
  );
  const [editDateKey, setEditDateKey] = useState<string>('');
  const [editSlotId, setEditSlotId] = useState<string>('');
  const [editRemoteReservations, setEditRemoteReservations] = useState<
    ActiveTableReservation[]
  >([]);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [draftEmail, setDraftEmail] = useState('');
  const [draftPhone, setDraftPhone] = useState('');
  const [draftPhotoUri, setDraftPhotoUri] = useState<
    string | null | undefined
  >(undefined);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const emailOtp = useChannelOtp('email');
  const phoneOtp = useChannelOtp('phone');

  const bookedCount = useMemo(
    () => bookings.filter(item => item.status === 'booked').length,
    [bookings],
  );
  const doneCount = useMemo(
    () => bookings.filter(item => item.status === 'done').length,
    [bookings],
  );
  const cancelledCount = useMemo(
    () => bookings.filter(item => item.status === 'cancelled').length,
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') {
      return bookings;
    }
    return bookings.filter(item => item.status === bookingFilter);
  }, [bookingFilter, bookings]);

  const selectedBooking = useMemo(
    () =>
      selectedBookingCode
        ? bookings.find(item => item.bookingCode === selectedBookingCode) ?? null
        : null,
    [bookings, selectedBookingCode],
  );

  const handleSignOutPress = async () => {
    if (isSigningOut) {
      return;
    }
    setIsSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  const confirmBookingCancellation = (bookingCode: string) => {
    if (cancellingCode) {
      return;
    }
    setCancellingCode(bookingCode);
    setCancellationError(null);
    onCancelBooking(bookingCode)
      .catch(error => {
        setCancellationError(
          error instanceof Error
            ? error.message
            : "We couldn't cancel this reservation. Please try again.",
        );
      })
      .finally(() => setCancellingCode(null));
  };

  const requestBookingCancellation = (booking: DiningBookingRecord) => {
    const isPaid = booking.paymentStatus === 'paid';
    const pointsDiscount =
      booking.pointsDiscountInr ??
      (booking.royalPointsRedeemed ?? 0) / ROYAL_POINTS_PER_RUPEE;
    const billTotal =
      (booking.totalAmountInr ??
        calculateOrderBill(booking.preOrderItems, booking.table.capacity)
          .total) + pointsDiscount;
    const cancellationFee = isPaid
      ? Math.round(
          billTotal * RESERVATION_CANCELLATION_FEE_RATE * 100,
        ) / 100
      : 0;
    const refundAmount = isPaid ? billTotal - cancellationFee : 0;
    const refundPoints = isPaid
      ? Math.floor(refundAmount * ROYAL_POINTS_PER_RUPEE)
      : booking.royalPointsRedeemed ?? 0;
    Alert.alert(
      'Cancel reservation?',
      isPaid
        ? `Cancel ${booking.bookingCode}? A ${
            RESERVATION_CANCELLATION_FEE_RATE * 100
          }% fee (₹${formatInrValue(
            cancellationFee,
          )}) will be retained. The remaining ₹${formatInrValue(
            refundAmount,
          )} will be credited as ${refundPoints} reward points (${ROYAL_POINTS_PER_RUPEE} points per ₹1).`
        : `Cancel ${booking.bookingCode}? There is no cancellation fee for an unpaid booking. Any points used will be restored.`,
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel reservation',
          style: 'destructive',
          onPress: () => {
            confirmBookingCancellation(booking.bookingCode);
          },
        },
      ],
    );
  };

  const handlePayBookingOnline = async (
    booking: DiningBookingRecord,
    totalInr: number,
    discountUpdate?: {
      royalPointsRedeemed: number;
      pointsDiscountInr: number;
      totalAmountInr: number;
    },
  ) => {
    if (payingCode) {
      return;
    }
    setPayingCode(booking.bookingCode);
    setPaymentError(null);
    try {
      const fallbackRef = generateOrderReference(booking.bookingCode);
      const resolvedOrderId = booking.orderId || fallbackRef.orderId;
      const resolvedInvoiceNo = booking.invoiceNumber || fallbackRef.invoiceNumber;
      let paymentId = '';
      let finalOrderId = resolvedOrderId;
      let finalInvoiceNo = resolvedInvoiceNo;
      let paidAtLabel = '';

      if (totalInr > 0) {
        const result = await openRazorpayUpiPayment({
          amountInr: totalInr,
          bookingCode: booking.bookingCode,
          orderId: resolvedOrderId,
          invoiceNumber: resolvedInvoiceNo,
          description:
            booking.preOrderItems.length > 0
              ? `Order ${resolvedOrderId} • Table ${booking.table.code} • ${booking.preOrderItems.length} Dishes`
              : `Order ${resolvedOrderId} • Table ${booking.table.code} (${booking.table.capacity}-Seater) Pre-Booking`,
          customerName: booking.guestName || userProfile?.fullName,
          customerEmail:
            booking.guestEmail || userEmail || userProfile?.email || '',
          customerPhone: booking.guestPhone || userProfile?.phone,
        });
        paymentId = result.razorpay_payment_id;
        finalOrderId = result.orderId || resolvedOrderId;
        finalInvoiceNo = result.invoiceNumber || resolvedInvoiceNo;
        paidAtLabel = `Paid via Razorpay UPI • ${formatBillingTimestamp()}`;
      } else {
        paymentId = `PTS-${booking.bookingCode}`;
        paidAtLabel = `Paid via ${
          discountUpdate?.royalPointsRedeemed ?? 0
        } Royal Points • ${formatBillingTimestamp()}`;
      }

      onBookingPaid?.(
        booking.bookingCode,
        paymentId,
        finalOrderId,
        finalInvoiceNo,
        paidAtLabel,
        discountUpdate,
      );
      setApplyDetailPoints(false);
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Razorpay UPI payment was cancelled or failed.';
      setPaymentError(message);
    } finally {
      setPayingCode(null);
    }
  };

  const handleOpenEditSchedule = async (booking: DiningBookingRecord) => {
    const now = new Date();
    setScheduleError(null);
    setScheduleNotice(null);
    let remote: ActiveTableReservation[];
    try {
      remote = await fetchActiveReservations();
    } catch {
      setScheduleError(
        'Could not verify table availability. Rescheduling is unavailable; check your connection and retry.',
      );
      setEditingBookingCode(null);
      return;
    }
    setEditRemoteReservations(remote);
    const dateOptions = getEditableDateOptions(booking, now);
    const currentKey =
      parseBookingDateKey(booking, now) ?? dateOptions[0]?.dateKey ?? '';
    const initialDateKey = dateOptions.some(opt => opt.dateKey === currentKey)
      ? currentKey
      : dateOptions[0]?.dateKey ?? '';
    const slotOptions = getEditableSlotOptions(
      booking,
      initialDateKey,
      bookings,
      remote,
      now,
    );
    const initialSlot =
      slotOptions.find(opt => opt.isCurrent && !opt.isOccupied) ??
      slotOptions.find(opt => !opt.isOccupied) ??
      slotOptions[0];
    setEditDateKey(initialDateKey);
    setEditSlotId(initialSlot?.slot.id ?? '');
    setEditingBookingCode(booking.bookingCode);
    setScheduleError(null);
    setScheduleNotice(null);
  };

  const handleSelectEditDate = (
    booking: DiningBookingRecord,
    nextDateKey: string,
  ) => {
    const now = new Date();
    setEditDateKey(nextDateKey);
    setScheduleError(null);
    const slotOptions = getEditableSlotOptions(
      booking,
      nextDateKey,
      bookings,
      editRemoteReservations,
      now,
    );
    const chosenStillValid = slotOptions.find(
      opt => opt.slot.id === editSlotId && !opt.isOccupied,
    );
    if (!chosenStillValid) {
      const nextOpen =
        slotOptions.find(opt => !opt.isOccupied) ?? slotOptions[0];
      setEditSlotId(nextOpen?.slot.id ?? '');
    }
  };

  const handleSaveSchedule = async (booking: DiningBookingRecord) => {
    if (isSavingSchedule) {
      return;
    }
    const now = new Date();
    const dateOptions = getEditableDateOptions(booking, now);
    if (!dateOptions.some(opt => opt.dateKey === editDateKey)) {
      setScheduleError(
        'Date changes are limited to your original booking day or a +1 day extension.',
      );
      return;
    }
    const slotOptions = getEditableSlotOptions(
      booking,
      editDateKey,
      bookings,
      editRemoteReservations,
      now,
    );
    const chosenSlot = slotOptions.find(opt => opt.slot.id === editSlotId);
    if (!chosenSlot) {
      setScheduleError(
        'Selected time must be within ±3 hrs of your original booking and not in the past.',
      );
      return;
    }
    if (chosenSlot.isOccupied) {
      setScheduleError(
        `Table ${booking.table.code} is already reserved at ${chosenSlot.slot.label}. Choose another open slot.`,
      );
      return;
    }

    const durationMinutes =
      booking.durationMinutes ??
      getTableHoldDurationMinutes(booking.table.capacity || booking.guests);
    const originalDateKey =
      booking.originalDateKey ??
      parseBookingDateKey(booking, now) ??
      editDateKey;
    const originalTimeLabel = booking.originalTimeLabel ?? booking.timeLabel;
    const originalStartMinutes =
      booking.originalStartMinutes ??
      booking.startMinutes ??
      parseSlotMinutes(booking.timeLabel);
    const nextDateLabel = formatCalendarDateFromKey(editDateKey);

    setIsSavingSchedule(true);
    setScheduleError(null);
    try {
      await onBookingRescheduled?.({
        bookingCode: booking.bookingCode,
        dateKey: editDateKey,
        dateLabel: nextDateLabel,
        timeSlotId: chosenSlot.slot.id,
        timeLabel: chosenSlot.slot.label,
        startMinutes: chosenSlot.startMinutes,
        durationMinutes,
        endMinutes: chosenSlot.startMinutes + durationMinutes,
        originalDateKey,
        originalTimeLabel,
        originalStartMinutes,
      });
      setEditingBookingCode(null);
      setScheduleNotice(
        `Updated to ${nextDateLabel} at ${chosenSlot.slot.label}.`,
      );
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Could not update booking schedule. Please try again.';
      setScheduleError(message);
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const displayName = userProfile?.fullName?.trim() || 'ABQ Member';
  const displayEmail = userProfile?.email || userEmail || 'guest@example.com';
  const displayPhone = userProfile?.phone?.trim() || 'Not provided';
  const initials = getInitials(displayName, displayEmail);
  const rewardPoints =
    typeof royalPoints === 'number'
      ? royalPoints
      : typeof userProfile?.royalPoints === 'number'
      ? userProfile.royalPoints
      : INITIAL_ROYAL_POINTS;
  const activePhotoUri = isEditingProfile
    ? draftPhotoUri === null
      ? undefined
      : draftPhotoUri ?? userProfile?.photoUri
    : userProfile?.photoUri;
  const currentNormalizedEmail = (userProfile?.email || userEmail || '')
    .trim()
    .toLowerCase();
  const currentTrimmedPhone = (userProfile?.phone || '').trim();
  const isEmailChanged =
    draftEmail.trim().toLowerCase() !== currentNormalizedEmail;
  const isPhoneChanged =
    Boolean(draftPhone.trim()) && draftPhone.trim() !== currentTrimmedPhone;

  const resolveEditableProfile = (): UserProfile =>
    userProfile ?? {
      uid: 'guest',
      fullName: displayName,
      email: displayEmail,
      phone: '',
      role: 'member',
    };

  const handleOpenEditProfile = () => {
    setDraftEmail(userProfile?.email || userEmail || '');
    setDraftPhone(userProfile?.phone || '');
    setDraftPhotoUri(undefined);
    setProfileError(null);
    setProfileNotice(null);
    emailOtp.reset(Boolean(userProfile?.emailVerified));
    phoneOtp.reset(Boolean(userProfile?.phoneVerified));
    setIsEditingProfile(true);
  };

  const handlePickProfilePhoto = async () => {
    if (isSavingProfile) {
      return;
    }
    setProfileError(null);
    try {
      const pickedUri = await pickProfilePhoto();
      if (!pickedUri) {
        return;
      }
      if (isEditingProfile) {
        setDraftPhotoUri(pickedUri);
        return;
      }
      setIsSavingProfile(true);
      const current = resolveEditableProfile();
      const result = await updateUserAccountDetails(current, {
        email: current.email || displayEmail,
        phone: current.phone || '',
        photoUri: pickedUri,
      });
      onProfileUpdated?.(result.profile);
      setProfileNotice('Profile picture updated.');
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Unable to update profile picture right now.';
      setProfileError(message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveProfile = async () => {
    if (isSavingProfile) {
      return;
    }
    const emailErr = validateEmail(draftEmail);
    if (emailErr) {
      setProfileError(emailErr);
      return;
    }
    const phoneErr = validateOptionalPhone(draftPhone);
    if (phoneErr) {
      setProfileError(phoneErr);
      return;
    }
    if (isEmailChanged && !emailOtp.isVerified) {
      setProfileError('Verify your new Gmail address with OTP before saving.');
      return;
    }
    if (isPhoneChanged && !phoneOtp.isVerified) {
      setProfileError('Verify your new phone number with OTP before saving.');
      return;
    }
    setIsSavingProfile(true);
    setProfileError(null);
    setProfileNotice(null);
    try {
      const current = resolveEditableProfile();
      const result = await updateUserAccountDetails(current, {
        email: draftEmail,
        phone: draftPhone,
        photoUri: draftPhotoUri,
        emailVerified: isEmailChanged
          ? emailOtp.isVerified
          : Boolean(userProfile?.emailVerified || emailOtp.isVerified),
        phoneVerified: draftPhone.trim()
          ? isPhoneChanged
            ? phoneOtp.isVerified
            : Boolean(userProfile?.phoneVerified || phoneOtp.isVerified)
          : false,
      });
      onProfileUpdated?.(result.profile);
      setIsEditingProfile(false);
      setDraftPhotoUri(undefined);
      setProfileNotice(result.notice || 'Account details updated.');
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Could not update account details. Please try again.';
      setProfileError(message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const backBtnStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const heroCardStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  };

  const avatarStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
  };

  const heroBadgeStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(245, 196, 81, 0.28)',
    borderRadius: radius.full,
  };

  const editInputStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderColor: 'rgba(245, 196, 81, 0.35)',
    borderRadius: radius.md,
  };

  const cameraBadgeStyle: ViewStyle = {
    backgroundColor: colors.heroStops[0],
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const noticeBoxStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emerald,
    borderRadius: radius.md,
  };

  const metaBoxStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(245, 196, 81, 0.20)',
    borderRadius: radius.md,
  };

  const cardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  };

  const segmentedTrackStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const tabIdleStyle: ViewStyle = {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderRadius: radius.full,
  };

  const tabActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const editPillIdleStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.md,
  };

  const editPillActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.md,
  };

  const editPillDisabledStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    opacity: 0.45,
  };

  const editCancelBtnStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const bookedBadgeStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emerald,
    borderRadius: radius.full,
  };

  const doneBadgeStyle: ViewStyle = {
    backgroundColor: colors.sapphireSoft,
    borderColor: colors.sapphire,
    borderRadius: radius.full,
  };

  const bookingRowStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  };

  const billBoxStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  };

  const dividerStyle: ViewStyle = {
    borderColor: colors.border,
  };

  const primaryCtaStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
  };

  const signOutBtnStyle: ViewStyle = {
    backgroundColor: colors.rubySoft,
    borderColor: colors.ruby,
    borderRadius: radius.full,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textMutedStyle: TextStyle = { color: colors.textMuted };
  const textGoldStyle: TextStyle = { color: colors.gold };
  const textEmeraldStyle: TextStyle = { color: colors.emerald };
  const textSapphireStyle: TextStyle = { color: colors.sapphire };
  const textRubyStyle: TextStyle = { color: colors.ruby };
  const textBtnStyle: TextStyle = { color: colors.primaryText };
  const heroTitleStyle: TextStyle = { color: colors.heroText };
  const heroSubStyle: TextStyle = { color: colors.heroSubtext };
  const heroGoldStyle: TextStyle = { color: colors.heroOrbGold };

  if (selectedBooking) {
    const isBooked = selectedBooking.status === 'booked';
    const isCancelled = selectedBooking.status === 'cancelled';
    const isPaidOnline = selectedBooking.paymentStatus === 'paid';
    const computedBill = calculateOrderBill(
      selectedBooking.preOrderItems,
      selectedBooking.table.capacity,
    );
    const subtotal = selectedBooking.subtotalInr ?? computedBill.subtotal;
    const preBookingCharge =
      selectedBooking.preBookingChargeInr ??
      (selectedBooking.totalAmountInr !== undefined
        ? 0
        : computedBill.preBookingCharge);
    const cgst = selectedBooking.cgstInr ?? computedBill.cgst;
    const sgst = selectedBooking.sgstInr ?? computedBill.sgst;
    const savedTotal = selectedBooking.totalAmountInr ?? computedBill.total;
    const savedPointsRedeemed = selectedBooking.royalPointsRedeemed ?? 0;
    const savedPointsDiscount = selectedBooking.pointsDiscountInr ?? 0;
    const earnedPoints = selectedBooking.royalPointsEarned ?? 0;
    const canApplyDetailPoints =
      isBooked &&
      !isPaidOnline &&
      savedPointsRedeemed === 0 &&
      rewardPoints > 0 &&
      savedTotal > 0;
    const detailMaxPoints = canApplyDetailPoints
      ? Math.min(
          rewardPoints,
          Math.floor(Math.round(savedTotal / ROYAL_POINT_VALUE_INR)),
        )
      : 0;
    const pendingDetailPoints =
      applyDetailPoints && canApplyDetailPoints ? detailMaxPoints : 0;
    const pendingDetailDiscount = calculateRoyalPointsDiscount(
      pendingDetailPoints,
    );
    const total = Math.max(0, roundInr(savedTotal - pendingDetailDiscount));
    const displayRedeemedPoints = savedPointsRedeemed + pendingDetailPoints;
    const displayPointsDiscount = roundInr(
      savedPointsDiscount + pendingDetailDiscount,
    );
    const orderId =
      selectedBooking.orderId || `ORD-${selectedBooking.bookingCode}`;
    const invoiceNumber =
      selectedBooking.invoiceNumber || `INV-${selectedBooking.bookingCode}`;
    const paymentMethodLabel =
      selectedBooking.paymentMethod === 'razorpay_upi'
        ? 'Razorpay / UPI'
        : 'Pay at Restaurant';
    const isPayingThis = payingCode === selectedBooking.bookingCode;
    const billBadgeLabel = isCancelled
      ? 'CANCELLED'
      : isPaidOnline
      ? `PAID ONLINE${
          selectedBooking.paymentId ? ` • ${selectedBooking.paymentId}` : ''
        }`
      : isBooked
      ? 'DUE / PRE-ORDER'
      : 'PAID';

    return (
      <ScreenContainer>
        <View testID="account-menu-screen" style={styles.container}>
          <View testID="order-detail-view" style={styles.container}>
            <View style={styles.topBar}>
              <View style={styles.topLeft}>
                <Pressable
                  testID="order-detail-back-button"
                  accessibilityRole="button"
                  onPress={() => {
                    setPaymentError(null);
                    setCancellationError(null);
                    setApplyDetailPoints(false);
                    setEditingBookingCode(null);
                    setScheduleError(null);
                    setScheduleNotice(null);
                    setSelectedBookingCode(null);
                  }}
                  style={({ pressed }) => [
                    styles.backButton,
                    backBtnStyle,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[typography.caption, textPrimaryStyle]}>
                    ← Orders
                  </Text>
                </Pressable>
              </View>

              <Text style={[typography.title, styles.topTitle, textPrimaryStyle]}>
                Order Details
              </Text>

              <View style={styles.topRight}>
                <View
                  style={[
                    styles.statusPill,
                    isBooked
                      ? bookedBadgeStyle
                      : isCancelled
                      ? signOutBtnStyle
                      : doneBadgeStyle,
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      isBooked
                        ? textEmeraldStyle
                        : isCancelled
                        ? textRubyStyle
                        : textSapphireStyle,
                    ]}>
                    {isBooked
                      ? 'BOOKED'
                      : isCancelled
                      ? 'CANCELLED'
                      : 'DONE'}
                  </Text>
                </View>
              </View>
            </View>

            <GradientSurface
              stops={colors.heroStops}
              style={[styles.heroCard, heroCardStyle, styles.orderHeroCard]}>
              <View style={styles.bookingTopRow}>
                <View style={styles.sectionHeadingCopy}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    ♛ RESERVATION PASS
                  </Text>
                  <Text style={[typography.title, heroTitleStyle]}>
                    {selectedBooking.table.code} •{' '}
                    {selectedBooking.table.zone}
                  </Text>
                </View>
              </View>

              <View style={styles.bookingCodeBlock}>
                <Text style={[typography.caption, heroGoldStyle]}>
                  BOOKING CODE
                </Text>
                <Text
                  selectable
                  numberOfLines={2}
                  style={[typography.body, styles.bookingCodeText, heroTitleStyle]}>
                  {selectedBooking.bookingCode}
                </Text>
              </View>

              <View style={styles.profileDetailsGrid}>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    ORDER ID
                  </Text>
                  <Text
                    selectable
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    style={[typography.caption, styles.referenceValue, heroTitleStyle]}>
                    {orderId}
                  </Text>
                </View>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    INVOICE NO
                  </Text>
                  <Text
                    selectable
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    style={[typography.caption, styles.referenceValue, heroTitleStyle]}>
                    {invoiceNumber}
                  </Text>
                </View>
              </View>
            </GradientSurface>

            <View
              testID="booking-visit-details"
              style={[styles.sectionCard, styles.detailSection, cardStyle]}>
              <Text style={[typography.caption, textGoldStyle]}>
                VISIT DETAILS
              </Text>
              <View style={styles.profileDetailsGrid}>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>DATE</Text>
                  <Text style={[typography.body, textPrimaryStyle]}>
                    {formatBookingDateLabel(selectedBooking)}
                  </Text>
                </View>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>TIME</Text>
                  <Text style={[typography.body, textPrimaryStyle]}>
                    {selectedBooking.timeLabel}
                  </Text>
                </View>
              </View>
              <View style={styles.profileDetailsGrid}>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>TABLE</Text>
                  <Text style={[typography.body, textPrimaryStyle]}>
                    {selectedBooking.table.code} •{' '}
                    {selectedBooking.table.capacity} seats
                  </Text>
                </View>
                <View style={[styles.metaBox, metaBoxStyle]}>
                  <Text style={[typography.caption, textMutedStyle]}>
                    PARTY
                  </Text>
                  <Text style={[typography.body, textPrimaryStyle]}>
                    {selectedBooking.guests}{' '}
                    {selectedBooking.guests === 1 ? 'guest' : 'guests'}
                  </Text>
                  <Text style={[typography.caption, textSecondaryStyle]}>
                    Seats {selectedBooking.assignedSeats.join(', ')}
                  </Text>
                </View>
              </View>
              {typeof selectedBooking.startMinutes === 'number' &&
              typeof selectedBooking.endMinutes === 'number' ? (
                <View style={styles.detailInfoRow}>
                  <Text style={[typography.caption, textMutedStyle]}>
                    HOLD WINDOW
                  </Text>
                  <Text style={[typography.body, textPrimaryStyle]}>
                    {formatMinutesTo12Hour(selectedBooking.startMinutes)} –{' '}
                    {formatMinutesTo12Hour(selectedBooking.endMinutes)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.detailInfoRow}>
                <Text style={[typography.caption, textMutedStyle]}>
                  OCCASION
                </Text>
                <Text style={[typography.body, textPrimaryStyle]}>
                  {selectedBooking.occasion}
                </Text>
              </View>
              <Text style={[typography.caption, textSecondaryStyle]}>
                {selectedBooking.table.perks}
              </Text>
            </View>

            {scheduleNotice ? (
              <View
                testID="booking-schedule-notice"
                style={[styles.profileNoticeBox, noticeBoxStyle]}>
                <Text style={[typography.caption, textEmeraldStyle]}>
                  {scheduleNotice}
                </Text>
              </View>
            ) : null}
            {scheduleError &&
            editingBookingCode !== selectedBooking.bookingCode ? (
              <View
                testID="booking-schedule-error"
                style={[styles.paymentErrorBox, signOutBtnStyle]}>
                <Text style={[typography.caption, textRubyStyle]}>
                  {scheduleError}
                </Text>
              </View>
            ) : null}
            {cancellationError ? (
              <View
                testID="booking-cancellation-error"
                style={[styles.paymentErrorBox, signOutBtnStyle]}>
                <Text style={[typography.caption, textRubyStyle]}>
                  {cancellationError}
                </Text>
              </View>
            ) : null}
            {isCancelled ? (
              <View
                testID="booking-cancellation-summary"
                style={[styles.profileNoticeBox, noticeBoxStyle]}>
                <Text style={[typography.caption, textRubyStyle]}>
                  {selectedBooking.paymentStatus === 'paid'
                    ? `Cancellation fee: ₹${formatInrValue(
                        selectedBooking.cancellationFeeInr ?? 0,
                      )}. ₹${formatInrValue(
                        selectedBooking.cancellationRefundInr ?? 0,
                      )} credited as ${
                        selectedBooking.cancellationRefundPoints ?? 0
                      } reward points.`
                    : `No cancellation fee. ${
                        selectedBooking.cancellationRefundPoints ?? 0
                      } redeemed reward points restored.`}
                </Text>
              </View>
            ) : null}

            {editingBookingCode === selectedBooking.bookingCode
              ? (() => {
                  const editNow = new Date();
                  const dateOptions = getEditableDateOptions(
                    selectedBooking,
                    editNow,
                  );
                  const slotOptions = getEditableSlotOptions(
                    selectedBooking,
                    editDateKey || dateOptions[0]?.dateKey || '',
                    bookings,
                    editRemoteReservations,
                    editNow,
                  );
                  const origTimeDisplay =
                    selectedBooking.originalTimeLabel ??
                    selectedBooking.timeLabel;
                  const origDateDisplay = selectedBooking.originalDateKey
                    ? formatDateKeyDisplay(
                        selectedBooking.originalDateKey,
                        editNow,
                      )
                    : selectedBooking.dateLabel;
                  return (
                    <View
                      testID="booking-edit-panel"
                      style={[styles.sectionCard, cardStyle]}>
                      <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionHeadingCopy}>
                          <Text style={[typography.caption, textGoldStyle]}>
                            RESCHEDULE POLICY (±3 HRS • +1 DAY EXT.)
                          </Text>
                          <Text style={[typography.cardTitle, textPrimaryStyle]}>
                            Edit Date &amp; Time
                          </Text>
                        </View>
                      </View>
                      <Text style={[typography.caption, textSecondaryStyle]}>
                        Anchored to original slot ({origDateDisplay} at{' '}
                        {origTimeDisplay}). Move up to ±3 hrs or extend by 1 day.
                      </Text>

                      <Text style={[typography.caption, textGoldStyle]}>
                        1. SELECT DAY (SAME DAY OR +1 DAY)
                      </Text>
                      <View style={styles.editDateRow}>
                        {dateOptions.map(opt => {
                          const isSelected = opt.dateKey === editDateKey;
                          return (
                            <Pressable
                              key={opt.dateKey}
                              testID={`edit-booking-date-${opt.dateKey}`}
                              accessibilityRole="button"
                              onPress={() =>
                                handleSelectEditDate(
                                  selectedBooking,
                                  opt.dateKey,
                                )
                              }
                              style={[
                                styles.editDatePill,
                                isSelected
                                  ? editPillActiveStyle
                                  : editPillIdleStyle,
                              ]}>
                              <Text
                                style={[
                                  typography.cardTitle,
                                  isSelected
                                    ? textGoldStyle
                                    : textPrimaryStyle,
                                ]}>
                                {opt.label}
                              </Text>
                              <Text
                                style={[
                                  typography.caption,
                                  textSecondaryStyle,
                                ]}>
                                {opt.badge}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Text style={[typography.caption, textGoldStyle]}>
                        2. SELECT TIME SLOT (±3 HRS FROM {origTimeDisplay})
                      </Text>
                      {slotOptions.length === 0 ? (
                        <View
                          testID="edit-booking-no-slots"
                          style={[styles.emptyBox, bookingRowStyle]}>
                          <Text
                            style={[typography.caption, textSecondaryStyle]}>
                            No remaining slots within ±3 hrs on this day. Select
                            +1 Day Extension above.
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.editSlotsGrid}>
                          {slotOptions.map(opt => {
                            const isSelected = opt.slot.id === editSlotId;
                            return (
                              <Pressable
                                key={opt.slot.id}
                                testID={`edit-booking-slot-${opt.slot.id}`}
                                accessibilityRole="button"
                                disabled={opt.isOccupied}
                                onPress={() => {
                                  setScheduleError(null);
                                  setEditSlotId(opt.slot.id);
                                }}
                                style={[
                                  styles.editSlotChip,
                                  opt.isOccupied
                                    ? editPillDisabledStyle
                                    : isSelected
                                    ? editPillActiveStyle
                                    : editPillIdleStyle,
                                ]}>
                                <Text
                                  style={[
                                    typography.caption,
                                    isSelected && !opt.isOccupied
                                      ? textGoldStyle
                                      : textPrimaryStyle,
                                  ]}>
                                  {opt.slot.label}
                                </Text>
                                <Text
                                  style={[
                                    typography.caption,
                                    opt.isOccupied
                                      ? textRubyStyle
                                      : opt.isCurrent
                                      ? textEmeraldStyle
                                      : textMutedStyle,
                                  ]}>
                                  {opt.isOccupied
                                    ? 'Occupied'
                                    : opt.isCurrent
                                    ? 'Current'
                                    : 'Open'}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}

                      {scheduleError ? (
                        <View
                          testID="edit-booking-error"
                          style={[styles.paymentErrorBox, signOutBtnStyle]}>
                          <Text style={[typography.caption, textRubyStyle]}>
                            {scheduleError}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.bookingActionsRow}>
                        <Pressable
                          testID="edit-booking-cancel"
                          accessibilityRole="button"
                          onPress={() => {
                            setEditingBookingCode(null);
                            setScheduleError(null);
                          }}
                          style={({ pressed }) => [
                            styles.markDoneBtn,
                            editCancelBtnStyle,
                            pressed && styles.pressed,
                          ]}>
                          <Text style={[typography.caption, textSecondaryStyle]}>
                            Cancel
                          </Text>
                        </Pressable>

                        <Pressable
                          testID="edit-booking-save"
                          accessibilityRole="button"
                          disabled={
                            isSavingSchedule || slotOptions.length === 0
                          }
                          onPress={() => handleSaveSchedule(selectedBooking)}
                          style={({ pressed }) => [
                            styles.payOnlineBtn,
                            primaryCtaStyle,
                            pressed && styles.pressed,
                          ]}>
                          {isSavingSchedule ? (
                            <ActivityIndicator
                              size="small"
                              color={colors.primaryText}
                            />
                          ) : (
                            <Text style={[typography.caption, textBtnStyle]}>
                              Save Schedule
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    </View>
                  );
                })()
              : null}

            {paymentError ? (
              <View
                testID="booking-payment-error"
                style={[styles.paymentErrorBox, signOutBtnStyle]}>
                <Text style={[typography.body, textRubyStyle]}>
                  {paymentError}
                </Text>
              </View>
            ) : null}
            <View style={styles.detailContent}>
              {selectedBooking.preOrderItems.length > 0 ? (
                <View
                  testID={`booking-bill-${selectedBooking.bookingCode}`}
                  style={[styles.billBox, billBoxStyle]}>
                  <View style={styles.billHeaderRow}>
                    <Text style={[typography.caption, textGoldStyle]}>
                      ORDER BILLING RECEIPT
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        isPaidOnline || isBooked
                          ? textEmeraldStyle
                          : textSapphireStyle,
                      ]}>
                      {billBadgeLabel}
                    </Text>
                  </View>

                  <View style={styles.billMetaGrid}>
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textMutedStyle]}>
                        Order ID
                      </Text>
                      <Text
                        selectable
                        numberOfLines={1}
                        style={[
                          typography.caption,
                          styles.billMetaValue,
                          textSecondaryStyle,
                        ]}>
                        {orderId}
                      </Text>
                    </View>
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textMutedStyle]}>
                        Invoice
                      </Text>
                      <Text
                        selectable
                        numberOfLines={1}
                        style={[
                          typography.caption,
                          styles.billMetaValue,
                          textSecondaryStyle,
                        ]}>
                        {invoiceNumber}
                      </Text>
                    </View>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Payment Method: {paymentMethodLabel}
                      {selectedBooking.paymentId
                        ? ` • Payment ID: ${selectedBooking.paymentId}`
                        : ''}
                    </Text>
                    {selectedBooking.paidAtLabel ? (
                      <Text style={[typography.caption, textSecondaryStyle]}>
                        Billing Status: {selectedBooking.paidAtLabel}
                      </Text>
                    ) : null}
                  </View>

                  <View style={[styles.billDivider, dividerStyle]} />

                  {selectedBooking.preOrderItems.map(item => {
                    const lineTotal =
                      parseInrAmount(item.unitPrice) * item.quantity;
                    return (
                      <View key={item.dishId} style={styles.billLineRow}>
                        <Text
                          style={[
                            typography.body,
                            styles.billItemName,
                            textPrimaryStyle,
                          ]}>
                          {item.quantity} × {item.name} ({item.unitPrice})
                        </Text>
                        <Text style={[typography.caption, textSecondaryStyle]}>
                          ₹{lineTotal}
                        </Text>
                      </View>
                    );
                  })}

                  <View style={[styles.billDivider, dividerStyle]} />

                  <View style={styles.billLineRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Items Subtotal
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹{subtotal}
                    </Text>
                  </View>
                  {preBookingCharge > 0 ? (
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textSecondaryStyle]}>
                        Pre-Booking Charge ({selectedBooking.table.capacity}
                        -Seater)
                      </Text>
                      <Text style={[typography.caption, textSecondaryStyle]}>
                        ₹{preBookingCharge}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.billLineRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      CGST (2.5%)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹{cgst}
                    </Text>
                  </View>
                  <View style={styles.billLineRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      SGST (2.5%)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹{sgst}
                    </Text>
                  </View>
                  {displayPointsDiscount > 0 ? (
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        Royal Points Discount ({displayRedeemedPoints} Pts @
                        ₹0.1)
                      </Text>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        -₹{formatInrValue(displayPointsDiscount)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.billLineRow}>
                    <Text style={[typography.cardTitle, textPrimaryStyle]}>
                      Total Bill
                    </Text>
                    <Text style={[typography.cardTitle, textGoldStyle]}>
                      ₹{formatInrValue(total)}
                    </Text>
                  </View>
                  {earnedPoints > 0 ? (
                    <Text style={[typography.caption, textGoldStyle]}>
                      ★ +{earnedPoints} Royal Points Earned from food items
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View
                  testID={`booking-bill-${selectedBooking.bookingCode}`}
                  style={[styles.billBox, billBoxStyle]}>
                  <Text style={[typography.caption, textGoldStyle]}>
                    ORDER BILLING RECEIPT
                  </Text>
                  <View style={styles.billMetaGrid}>
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textMutedStyle]}>
                        Order ID
                      </Text>
                      <Text
                        selectable
                        numberOfLines={1}
                        style={[
                          typography.caption,
                          styles.billMetaValue,
                          textSecondaryStyle,
                        ]}>
                        {orderId}
                      </Text>
                    </View>
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textMutedStyle]}>
                        Invoice
                      </Text>
                      <Text
                        selectable
                        numberOfLines={1}
                        style={[
                          typography.caption,
                          styles.billMetaValue,
                          textSecondaryStyle,
                        ]}>
                        {invoiceNumber}
                      </Text>
                    </View>
                  </View>
                  <Text style={[typography.caption, textMutedStyle]}>
                    Payment Method: {paymentMethodLabel} • Table{' '}
                    {selectedBooking.table.code} reservation (Dishes ordered on
                    arrival)
                  </Text>
                  <View style={[styles.billDivider, dividerStyle]} />
                  <View style={styles.billLineRow}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Pre-Booking Charge ({selectedBooking.table.capacity}
                      -Seater)
                    </Text>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ₹{preBookingCharge}
                    </Text>
                  </View>
                  {displayPointsDiscount > 0 ? (
                    <View style={styles.billLineRow}>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        Royal Points Discount ({displayRedeemedPoints} Pts @
                        ₹0.1)
                      </Text>
                      <Text style={[typography.caption, textEmeraldStyle]}>
                        -₹{formatInrValue(displayPointsDiscount)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.billLineRow}>
                    <Text style={[typography.cardTitle, textPrimaryStyle]}>
                      Total Bill
                    </Text>
                    <Text style={[typography.cardTitle, textGoldStyle]}>
                      ₹{formatInrValue(total)}
                    </Text>
                  </View>
                </View>
              )}

              {isBooked ? (
                <View style={styles.bookingActionsRow}>
                  {canApplyDetailPoints && detailMaxPoints > 0 ? (
                    <Pressable
                      testID={`booking-detail-points-toggle-${selectedBooking.bookingCode}`}
                      accessibilityRole="button"
                      onPress={() => setApplyDetailPoints(prev => !prev)}
                      style={({ pressed }) => [
                        styles.markDoneBtn,
                        styles.orderActionBtn,
                        applyDetailPoints ? bookedBadgeStyle : tabActiveStyle,
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          typography.caption,
                          applyDetailPoints ? textEmeraldStyle : textGoldStyle,
                        ]}>
                        {applyDetailPoints
                          ? `✓ ${pendingDetailPoints} Pts Applied (-₹${formatInrValue(
                              pendingDetailDiscount,
                            )})`
                          : `Use ${detailMaxPoints} Pts (-₹${formatInrValue(
                              detailMaxPoints * ROYAL_POINT_VALUE_INR,
                            )})`}
                      </Text>
                    </Pressable>
                  ) : null}

                  {(savedTotal > 0 || pendingDetailPoints > 0) && !isPaidOnline ? (
                    <Pressable
                      testID={`booking-pay-online-${selectedBooking.bookingCode}`}
                      accessibilityRole="button"
                      disabled={Boolean(payingCode)}
                      onPress={() =>
                        handlePayBookingOnline(
                          selectedBooking,
                          total,
                          pendingDetailPoints > 0
                            ? {
                                royalPointsRedeemed: pendingDetailPoints,
                                pointsDiscountInr: pendingDetailDiscount,
                                totalAmountInr: total,
                              }
                            : undefined,
                        )
                      }
                      style={({ pressed }) => [
                        styles.payOnlineBtn,
                        styles.orderActionBtn,
                        primaryCtaStyle,
                        pressed && styles.pressed,
                      ]}>
                      {isPayingThis ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.primaryText}
                        />
                      ) : (
                        <Text style={[typography.caption, textBtnStyle]}>
                          {total === 0
                            ? `Settle with ${pendingDetailPoints} Pts`
                            : `Pay ₹${formatInrValue(total)} (UPI / Razorpay)`}
                        </Text>
                      )}
                    </Pressable>
                  ) : null}

                  <Pressable
                    testID={`booking-edit-button-${selectedBooking.bookingCode}`}
                    accessibilityRole="button"
                    onPress={() => handleOpenEditSchedule(selectedBooking)}
                    style={({ pressed }) => [
                      styles.markDoneBtn,
                      styles.orderActionBtn,
                      tabActiveStyle,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.caption, textGoldStyle]}>
                      Edit Date / Time
                    </Text>
                  </Pressable>

                  <Pressable
                    testID={`booking-mark-done-${selectedBooking.bookingCode}`}
                    accessibilityRole="button"
                    onPress={() =>
                      onMarkBookingDone(selectedBooking.bookingCode)
                    }
                    style={({ pressed }) => [
                      styles.markDoneBtn,
                      styles.orderActionBtn,
                      tabIdleStyle,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      Mark Visit Done ✓
                    </Text>
                  </Pressable>

                  <Pressable
                    testID={`booking-cancel-${selectedBooking.bookingCode}`}
                    accessibilityRole="button"
                    disabled={Boolean(cancellingCode)}
                    onPress={() => requestBookingCancellation(selectedBooking)}
                    style={({ pressed }) => [
                      styles.markDoneBtn,
                      styles.orderActionBtn,
                      signOutBtnStyle,
                      pressed && styles.pressed,
                    ]}>
                    {cancellingCode === selectedBooking.bookingCode ? (
                      <ActivityIndicator size="small" color={colors.ruby} />
                    ) : (
                      <Text style={[typography.caption, textRubyStyle]}>
                        Cancel Reservation
                      </Text>
                    )}
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View testID="account-menu-screen" style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable
              testID="account-menu-back-button"
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [
                styles.backButton,
                backBtnStyle,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textPrimaryStyle]}>← Home</Text>
            </Pressable>
          </View>

          <Text style={[typography.title, styles.topTitle, textPrimaryStyle]}>
            Account
          </Text>

          <View style={styles.topRight} />
        </View>

        <View testID="account-section-profile">
          <GradientSurface
            stops={colors.heroStops}
            style={[styles.heroCard, heroCardStyle]}>
            <View style={styles.profileTopRow}>
              <Pressable
                testID="account-avatar-button"
                accessibilityRole="button"
                accessibilityLabel="Add or change profile picture"
                disabled={isSavingProfile}
                onPress={handlePickProfilePhoto}
                style={({ pressed }) => [
                  styles.avatarWrap,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.avatarCircle, avatarStyle]}>
                  {activePhotoUri ? (
                    <Image
                      testID="account-avatar-image"
                      source={{ uri: activePhotoUri }}
                      resizeMode="cover"
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={[typography.title, textBtnStyle]}>
                      {initials}
                    </Text>
                  )}
                </View>
                <View style={[styles.avatarCameraBadge, cameraBadgeStyle]}>
                  <Text style={[styles.cameraBadgeText, heroGoldStyle]}>✎</Text>
                </View>
              </Pressable>

              <View style={styles.profileHeading}>
                <Text style={[typography.caption, heroGoldStyle]}>
                  ♛ ACCOUNT DETAILS
                </Text>
                <Text
                  numberOfLines={1}
                  style={[typography.title, heroTitleStyle]}>
                  {displayName}
                </Text>
                <Text style={[typography.caption, heroSubStyle]}>
                  ★ {rewardPoints} Pts (₹
                  {formatInrValue(calculateRoyalPointsDiscount(rewardPoints))})
                  • {bookedCount} Booked • {doneCount} Done
                </Text>
              </View>

              {!isEditingProfile ? (
                <Pressable
                  testID="account-edit-profile-button"
                  accessibilityRole="button"
                  onPress={handleOpenEditProfile}
                  style={({ pressed }) => [
                    styles.editProfilePill,
                    heroBadgeStyle,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    ✎ Edit
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {isEditingProfile ? (
              <View testID="account-edit-form" style={styles.editFormWrap}>
                <View style={styles.photoEditRow}>
                  <Pressable
                    testID="account-pick-photo-button"
                    accessibilityRole="button"
                    disabled={isSavingProfile}
                    onPress={handlePickProfilePhoto}
                    style={({ pressed }) => [
                      styles.photoActionPill,
                      heroBadgeStyle,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.caption, heroGoldStyle]}>
                      {activePhotoUri ? 'Change Photo' : '+ Add Profile Photo'}
                    </Text>
                  </Pressable>
                  {activePhotoUri ? (
                    <Pressable
                      testID="account-remove-photo-button"
                      accessibilityRole="button"
                      disabled={isSavingProfile}
                      onPress={() => setDraftPhotoUri(null)}
                      style={({ pressed }) => [
                        styles.photoActionPill,
                        signOutBtnStyle,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[typography.caption, textRubyStyle]}>
                        Remove
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.editFieldGroup}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    GMAIL / EMAIL
                  </Text>
                  <TextInput
                    testID="account-edit-email-input"
                    value={draftEmail}
                    onChangeText={text => {
                      setDraftEmail(text);
                      setProfileError(null);
                      const matchesOriginal =
                        text.trim().toLowerCase() === currentNormalizedEmail;
                      emailOtp.reset(
                        matchesOriginal && Boolean(userProfile?.emailVerified),
                      );
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.heroSubtext}
                    style={[styles.editInput, editInputStyle, heroTitleStyle]}
                  />
                </View>

                {isEmailChanged || !userProfile?.emailVerified ? (
                  <OtpVerificationRow
                    channel="email"
                    testIDPrefix="account-email"
                    darkSurface
                    isVerified={emailOtp.isVerified}
                    otpSent={emailOtp.otpSent}
                    otpInput={emailOtp.otpInput}
                    sandboxCode={emailOtp.sandboxCode}
                    isSending={emailOtp.isSending}
                    isVerifying={emailOtp.isVerifying}
                    error={emailOtp.error}
                    disabled={isSavingProfile}
                    onSendOtp={() => emailOtp.sendOtp(draftEmail)}
                    onChangeOtp={emailOtp.setOtpInput}
                    onVerifyOtp={() => emailOtp.verifyOtp(draftEmail)}
                  />
                ) : null}

                <View style={styles.editFieldGroup}>
                  <Text style={[typography.caption, heroGoldStyle]}>
                    CONTACT PHONE NUMBER
                  </Text>
                  <TextInput
                    testID="account-edit-phone-input"
                    value={draftPhone}
                    onChangeText={text => {
                      setDraftPhone(text);
                      setProfileError(null);
                      const matchesOriginal =
                        Boolean(text.trim()) &&
                        text.trim() === currentTrimmedPhone;
                      phoneOtp.reset(
                        matchesOriginal && Boolean(userProfile?.phoneVerified),
                      );
                    }}
                    keyboardType="phone-pad"
                    placeholder="+1 202 555 0100"
                    placeholderTextColor={colors.heroSubtext}
                    style={[styles.editInput, editInputStyle, heroTitleStyle]}
                  />
                </View>

                {draftPhone.trim() &&
                (isPhoneChanged || !userProfile?.phoneVerified) ? (
                  <OtpVerificationRow
                    channel="phone"
                    testIDPrefix="account-phone"
                    darkSurface
                    isVerified={phoneOtp.isVerified}
                    otpSent={phoneOtp.otpSent}
                    otpInput={phoneOtp.otpInput}
                    sandboxCode={phoneOtp.sandboxCode}
                    isSending={phoneOtp.isSending}
                    isVerifying={phoneOtp.isVerifying}
                    error={phoneOtp.error}
                    disabled={isSavingProfile}
                    onSendOtp={() => phoneOtp.sendOtp(draftPhone)}
                    onChangeOtp={phoneOtp.setOtpInput}
                    onVerifyOtp={() => phoneOtp.verifyOtp(draftPhone)}
                  />
                ) : null}

                {profileError ? (
                  <Text
                    testID="account-edit-error"
                    style={[typography.caption, textRubyStyle]}>
                    {profileError}
                  </Text>
                ) : null}

                <View style={styles.editActionsRow}>
                  <Pressable
                    testID="account-edit-cancel-button"
                    accessibilityRole="button"
                    disabled={isSavingProfile}
                    onPress={() => {
                      setIsEditingProfile(false);
                      setDraftPhotoUri(undefined);
                      setProfileError(null);
                    }}
                    style={({ pressed }) => [
                      styles.editActionBtn,
                      heroBadgeStyle,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[typography.caption, heroSubStyle]}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="account-edit-save-button"
                    accessibilityRole="button"
                    disabled={isSavingProfile}
                    onPress={handleSaveProfile}
                    style={({ pressed }) => [
                      styles.editActionBtn,
                      primaryCtaStyle,
                      pressed && styles.pressed,
                    ]}>
                    {isSavingProfile ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.primaryText}
                      />
                    ) : (
                      <Text style={[typography.caption, textBtnStyle]}>
                        Save Changes
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={[styles.contactInfoGroup, metaBoxStyle]}>
                <View style={styles.contactFieldRow}>
                  <View style={styles.contactFieldHeader}>
                    <Text style={[typography.caption, heroGoldStyle]}>
                      EMAIL
                      {userProfile?.emailVerified ? ' • VERIFIED ✓' : ''}
                    </Text>
                  </View>
                  <Text selectable style={[typography.body, heroTitleStyle]}>
                    {displayEmail}
                  </Text>
                </View>

                <View style={[styles.heroHairline, dividerStyle]} />

                <View style={styles.contactFieldRow}>
                  <View style={styles.contactFieldHeader}>
                    <Text style={[typography.caption, heroGoldStyle]}>
                      PHONE
                      {userProfile?.phoneVerified &&
                      displayPhone !== 'Not provided'
                        ? ' • VERIFIED ✓'
                        : ''}
                    </Text>
                  </View>
                  <Text selectable style={[typography.body, heroTitleStyle]}>
                    {displayPhone}
                  </Text>
                </View>
              </View>
            )}

            {!isEditingProfile && profileError ? (
              <Text
                testID="account-edit-error"
                style={[typography.caption, textRubyStyle]}>
                {profileError}
              </Text>
            ) : null}

            {profileNotice ? (
              <View
                testID="account-profile-notice"
                style={[styles.profileNoticeBox, noticeBoxStyle]}>
                <Text style={[typography.caption, textEmeraldStyle]}>
                  {profileNotice}
                </Text>
              </View>
            ) : null}
          </GradientSurface>
        </View>

        <View testID="account-section-bookings" style={styles.openSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeadingCopy}>
              <Text style={[typography.caption, textGoldStyle]}>
                RESERVATIONS &amp; BILLING
              </Text>
              <Text style={[typography.title, textPrimaryStyle]}>
                Table Bookings
              </Text>
            </View>
            <Pressable
              testID="account-book-table-button"
              accessibilityRole="button"
              onPress={onOpenBookTable}
              style={({ pressed }) => [
                styles.smallCtaBtn,
                primaryCtaStyle,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textBtnStyle]}>+ Book</Text>
            </Pressable>
          </View>

          <View style={[styles.tabsTrack, segmentedTrackStyle]}>
            {(
              [
                ['all', `All (${bookings.length})`],
                ['booked', `Booked (${bookedCount})`],
                ['done', `Done (${doneCount})`],
                ['cancelled', `Cancelled (${cancelledCount})`],
              ] as const
            ).map(([key, label]) => {
              const isActive = bookingFilter === key;
              return (
                <Pressable
                  key={key}
                  testID={`bookings-tab-${key}`}
                  accessibilityRole="button"
                  onPress={() => setBookingFilter(key)}
                  style={[
                    styles.filterTab,
                    isActive ? tabActiveStyle : tabIdleStyle,
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      isActive ? textGoldStyle : textSecondaryStyle,
                    ]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {paymentError ? (
            <View
              testID="booking-payment-error"
              style={[styles.paymentErrorBox, signOutBtnStyle]}>
              <Text style={[typography.body, textRubyStyle]}>
                {paymentError}
              </Text>
            </View>
          ) : null}
          {demoBookingsError ? (
            <View
              testID="demo-bookings-error"
              style={[styles.paymentErrorBox, signOutBtnStyle]}>
              <Text style={[typography.caption, textRubyStyle]}>
                {demoBookingsError}
              </Text>
            </View>
          ) : null}

          {filteredBookings.length === 0 ? (
            <View style={[styles.emptyBox, bookingRowStyle]}>
              <Text style={[typography.body, textSecondaryStyle]}>
                No {bookingFilter === 'booked' ? 'upcoming ' : ''}reservations in
                this view yet.
              </Text>
            </View>
          ) : (
            <View style={styles.listGap}>
              {filteredBookings.map(booking => {
                const isBooked = booking.status === 'booked';
                const isCancelled = booking.status === 'cancelled';
                const isPaidOnline =
                  booking.paymentStatus === 'paid' &&
                  booking.paymentMethod === 'razorpay_upi';
                const computedBill = calculateOrderBill(
                  booking.preOrderItems,
                  booking.table.capacity,
                );
                const total = booking.totalAmountInr ?? computedBill.total;
                const orderId =
                  booking.orderId || `ORD-${booking.bookingCode}`;
                const itemCount = booking.preOrderItems.reduce(
                  (sum, item) => sum + item.quantity,
                  0,
                );
                const paymentSummary = isCancelled
                  ? 'Cancelled'
                  : isPaidOnline
                  ? 'Paid Online'
                  : booking.paymentStatus === 'paid'
                  ? 'Settled at Table'
                  : booking.preOrderItems.length > 0 && isBooked
                  ? 'Payment Due'
                  : isBooked
                  ? 'Pay at Table'
                  : 'Settled';
                return (
                  <Pressable
                    key={booking.bookingCode}
                    testID={`booking-card-${booking.bookingCode}`}
                    accessibilityRole="button"
                    onPress={() => {
                      setPaymentError(null);
                      setCancellationError(null);
                      setApplyDetailPoints(false);
                      setEditingBookingCode(null);
                      setScheduleError(null);
                      setScheduleNotice(null);
                      setSelectedBookingCode(booking.bookingCode);
                    }}
                    style={({ pressed }) => [
                      styles.bookingCard,
                      bookingRowStyle,
                      pressed && styles.pressed,
                    ]}>
                    <View style={styles.bookingTopRow}>
                      <View style={styles.sectionHeadingCopy}>
                        <Text style={[typography.cardTitle, textPrimaryStyle]}>
                          {booking.bookingCode}
                        </Text>
                        <Text style={[typography.caption, textGoldStyle]}>
                          Order ID: {orderId}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          isBooked
                            ? bookedBadgeStyle
                            : isCancelled
                            ? signOutBtnStyle
                            : doneBadgeStyle,
                        ]}>
                        <Text
                          style={[
                            typography.caption,
                            isBooked
                              ? textEmeraldStyle
                              : isCancelled
                              ? textRubyStyle
                              : textSapphireStyle,
                          ]}>
                          {isBooked
                            ? 'BOOKED'
                            : isCancelled
                            ? 'CANCELLED'
                            : 'DONE'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.orderMetaLines}>
                      <Text style={[typography.body, textSecondaryStyle]}>
                        Table No: {booking.table.code} • {booking.guests}{' '}
                        {booking.guests === 1 ? 'Guest' : 'Guests'}
                      </Text>
                      <Text style={[typography.caption, textMutedStyle]}>
                        {formatBookingDateLabel(booking)} • {booking.timeLabel}
                      </Text>
                    </View>

                    <View style={[styles.orderSummaryStrip, dividerStyle]}>
                      <Text style={[typography.caption, textPrimaryStyle]}>
                        {itemCount > 0
                          ? `₹${total} • ${itemCount} ${
                              itemCount === 1 ? 'Dish' : 'Dishes'
                            } • ${paymentSummary}`
                          : `₹${total} • Table Fee • ${paymentSummary}`}
                      </Text>
                      <Text style={[typography.caption, textGoldStyle]}>
                        View Bill &amp; Order ›
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View testID="account-section-extras" style={styles.openSection}>
          <View style={styles.sectionHeadingCopy}>
            <Text style={[typography.caption, textGoldStyle]}>
              RESTAURANT CONTACT
            </Text>
            <Text style={[typography.title, textPrimaryStyle]}>
              ABQ Concierge &amp; Support
            </Text>
          </View>

          <View
            testID="account-restaurant-contact"
            style={[styles.contactCard, cardStyle]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                Linking.openURL(`mailto:${APP_INFO.email}`).catch(() => {});
              }}
              style={({ pressed }) => [
                styles.supportRow,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textGoldStyle]}>GMAIL</Text>
              <Text
                numberOfLines={1}
                style={[typography.body, styles.supportValue, textPrimaryStyle]}>
                {APP_INFO.email}
              </Text>
            </Pressable>

            <View style={[styles.billDivider, dividerStyle]} />

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                Linking.openURL(
                  `tel:${APP_INFO.phone.replace(/\s+/g, '')}`,
                ).catch(() => {});
              }}
              style={({ pressed }) => [
                styles.supportRow,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textGoldStyle]}>PHONE</Text>
              <Text
                numberOfLines={1}
                style={[typography.body, styles.supportValue, textPrimaryStyle]}>
                {APP_INFO.phone}
              </Text>
            </Pressable>
          </View>

          <Pressable
            testID="account-menu-signout-button"
            accessibilityRole="button"
            disabled={isSigningOut}
            onPress={handleSignOutPress}
            style={({ pressed }) => [
              styles.actionBtn,
              signOutBtnStyle,
              pressed && styles.pressed,
            ]}>
            {isSigningOut ? (
              <ActivityIndicator size="small" color={colors.ruby} />
            ) : (
              <Text style={[typography.cardTitle, textRubyStyle]}>
                Sign Out
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 28,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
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
  pressed: {
    opacity: 0.85,
  },
  heroCard: {
    borderWidth: 1,
    gap: 14,
  },
  orderHeroCard: {
    marginBottom: 4,
  },
  bookingCodeBlock: {
    gap: 4,
  },
  bookingCodeText: {
    lineHeight: 21,
  },
  referenceValue: {
    flexShrink: 1,
  },
  detailSection: {
    gap: 12,
  },
  detailInfoRow: {
    gap: 3,
  },
  detailContent: {
    gap: 12,
    marginBottom: 12,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarCircle: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarCameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  editProfilePill: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editFormWrap: {
    gap: 10,
  },
  photoEditRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoActionPill: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editFieldGroup: {
    gap: 4,
  },
  editInput: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  editActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  editActionBtn: {
    flex: 1,
    borderWidth: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  profileNoticeBox: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  profileHeading: {
    flex: 1,
    gap: 2,
  },
  profileDetailsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  metaBox: {
    flex: 1,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  heroBadge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sectionCard: {
    borderWidth: 1,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeadingCopy: {
    flex: 1,
    gap: 2,
  },
  smallCtaBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  contactInfoGroup: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  contactFieldRow: {
    gap: 2,
  },
  contactFieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroHairline: {
    borderTopWidth: 1,
    opacity: 0.35,
  },
  openSection: {
    gap: 12,
    marginBottom: 20,
  },
  tabsTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  orderMetaLines: {
    gap: 2,
  },
  contactCard: {
    borderWidth: 1,
    gap: 8,
    marginBottom: 4,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  supportValue: {
    flex: 1,
    textAlign: 'right',
  },
  listGap: {
    gap: 12,
  },
  emptyBox: {
    borderWidth: 1,
    alignItems: 'center',
  },
  bookingCard: {
    borderWidth: 1,
    gap: 8,
  },
  orderSummaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 8,
  },
  bookingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  billBox: {
    borderWidth: 1,
    gap: 10,
  },
  billHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  billMetaGrid: {
    gap: 6,
  },
  billMetaValue: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'right',
  },
  billLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  billItemName: {
    flex: 1,
  },
  billDivider: {
    borderTopWidth: 1,
    marginVertical: 3,
  },
  bookingActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderActionBtn: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 44,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  payOnlineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  paymentErrorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  markDoneBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editDateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editDatePill: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  editSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  editSlotChip: {
    width: '31%',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  actionBtn: {
    borderWidth: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
