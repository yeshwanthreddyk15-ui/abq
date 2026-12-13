const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates an email address and returns an error message or undefined if valid.
 */
export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return undefined;
}

/**
 * Validates a password against Firebase's minimum 6-character requirement.
 */
export function validatePassword(password: string): string | undefined {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return undefined;
}

/**
 * Validates a user's display name for registration.
 */
export function validateFullName(fullName: string): string | undefined {
  const trimmed = fullName.trim();
  if (!trimmed) {
    return 'Full name is required.';
  }
  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters.';
  }
  return undefined;
}

/**
 * Validates an optional phone number field.
 */
export function validateOptionalPhone(phone: string): string | undefined {
  const trimmed = phone.trim();
  if (!trimmed) {
    return undefined;
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid phone number or leave blank.';
  }
  return undefined;
}

/**
 * Validates a 6-digit OTP verification code.
 */
export function validateOtpCode(otp: string): string | undefined {
  const cleaned = otp.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    return 'Enter the 6-digit verification code.';
  }
  return undefined;
}
