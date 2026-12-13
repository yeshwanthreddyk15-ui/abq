/**
 * Razorpay & UPI payment gateway configuration for ABQ Royal Kitchen.
 *
 * Replace `keyId` with your Razorpay Key ID (starts with `rzp_test_` or `rzp_live_`)
 * from Razorpay Dashboard -> Account & Settings -> API Keys.
 * For production, set `createOrderEndpoint` to your backend endpoint that calls
 * Razorpay Orders API (`POST /v1/orders`) with your `key_secret`.
 */
export const RAZORPAY_CONFIG = {
  keyId: 'rzp_test_UAmQSnx6EGFzjB',
  createOrderEndpoint: '',
  merchantName: 'ABQ Royal Kitchen & Dining',
  currency: 'INR',
  themeColor: '#D4AF37',
} as const;
