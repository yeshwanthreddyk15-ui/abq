/**
 * OTP Verification configuration.
 * Out of the box, sandbox/test OTP mode validates 6-digit codes locally so users
 * can verify Gmail and phone flows cleanly without an external server.
 * To enable live Gmail email OTPs and SMS OTPs:
 * 1. Deploy HTTP endpoints (e.g., Firebase Cloud Functions with Nodemailer/Resend/Twilio)
 *    and paste their URLs below, OR
 * 2. Set `useFirebasePhoneAuth: true` after enabling Phone Auth + SHA-1 in Firebase Console.
 */
export const OTP_CONFIG = {
  useFirebasePhoneAuth: false,
  sendEmailOtpEndpoint: '',
  verifyEmailOtpEndpoint: '',
  sendPhoneOtpEndpoint: '',
  verifyPhoneOtpEndpoint: '',
  otpExpiryMs: 5 * 60 * 1000,
} as const;
