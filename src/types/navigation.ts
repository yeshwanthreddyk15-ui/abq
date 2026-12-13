import type { ImageSourcePropType } from 'react-native';

export type RootRouteName =
  | 'Splash'
  | 'Login'
  | 'Register'
  | 'Home'
  | 'Menu'
  | 'BookTable'
  | 'AccountMenu';

export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  Register: undefined;
  Home: undefined;
  Menu: undefined;
  BookTable: undefined;
  AccountMenu: undefined;
};

export type AccentTone = 'gold' | 'ruby' | 'emerald' | 'sapphire';

export type DietaryCategory = 'veg' | 'non-veg';

export type MenuCourseCategory =
  | 'starters'
  | 'snacks'
  | 'main-course'
  | 'fruit-salads'
  | 'milkshakes'
  | 'desserts';

export interface QuickActionItem {
  id: string;
  title: string;
  description: string;
  badge: string;
  tag: string;
  accentTone: AccentTone;
}

export interface DishHighlight {
  id: string;
  name: string;
  course: string;
  category: DietaryCategory;
  courseCategory: MenuCourseCategory;
  price: string;
  rating: string;
  prepTime: string;
  accentTone: AccentTone;
  image: ImageSourcePropType;
}

export type DiningTableShape = 'round' | 'rect';

export type DiningZone =
  | 'Window Alcove'
  | 'Royal Center'
  | 'VIP Lounge'
  | 'Garden Deck';

export interface DiningTimeSlot {
  id: string;
  label: string;
  period: string;
  reservedTableIds: readonly string[];
}

export interface DiningTableSpec {
  id: string;
  code: string;
  zone: DiningZone;
  capacity: number;
  shape: DiningTableShape;
  leftPct: number;
  topPct: number;
  perks: string;
}

export type PaymentStatus = 'unpaid' | 'paid' | 'pay-at-restaurant';

export type PaymentMethod = 'razorpay_upi' | 'pay_at_restaurant';

export interface TableBookingConfirmation {
  bookingCode: string;
  orderId?: string;
  invoiceNumber?: string;
  dateKey?: string;
  dateLabel: string;
  timeLabel: string;
  startMinutes?: number;
  durationMinutes?: number;
  endMinutes?: number;
  originalDateKey?: string;
  originalTimeLabel?: string;
  originalStartMinutes?: number;
  guests: number;
  table: DiningTableSpec;
  assignedSeats: string[];
  occasion: string;
  preOrderItems: TablePreOrderItem[];
  subtotalInr?: number;
  preBookingChargeInr?: number;
  cgstInr?: number;
  sgstInr?: number;
  taxInr?: number;
  royalPointsRedeemed?: number;
  pointsDiscountInr?: number;
  royalPointsEarned?: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentId?: string;
  totalAmountInr?: number;
  paidAtLabel?: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
}

export interface TablePreOrderItem {
  dishId: string;
  name: string;
  quantity: number;
  unitPrice: string;
}

export type BookingStatus = 'booked' | 'done' | 'cancelled';

export interface DiningBookingRecord extends TableBookingConfirmation {
  status: BookingStatus;
  createdLabel: string;
  cancellationFeeInr?: number;
  cancellationRefundInr?: number;
  cancellationRefundPoints?: number;
  isDemo?: boolean;
}
