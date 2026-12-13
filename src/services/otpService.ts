import {
  PhoneAuthProvider,
  updatePhoneNumber,
  verifyPhoneNumber,
} from '@react-native-firebase/auth';
import { OTP_CONFIG } from '../constants';
import { validateEmail, validateOptionalPhone, validateOtpCode } from '../utils';
import { getFirebaseAuth } from './firebase';

export type OtpChannel = 'email' | 'phone';
export type OtpDeliveryMode = 'backend' | 'firebase_phone' | 'sandbox';

export interface SendOtpResult {
  channel: OtpChannel;
  target: string;
  verificationId: string;
  mode: OtpDeliveryMode;
  sandboxCode?: string;
  message: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  channel: OtpChannel;
  target: string;
  mode: OtpDeliveryMode;
}

interface PendingOtpEntry {
  target: string;
  code: string;
  verificationId: string;
  mode: OtpDeliveryMode;
  expiresAt: number;
}

const pendingOtps = new Map<string, PendingOtpEntry>();
let otpCounter = 1;

function normalizeEmailTarget(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Formats a phone number to E.164 format (defaulting 10-digit local numbers to +91).
 */
export function normalizePhoneToE164(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith('+')) {
    return `+${trimmed.slice(1).replace(/[^\d]/g, '')}`;
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return digits ? `+${digits}` : '';
}

function buildKey(channel: OtpChannel, target: string): string {
  return `${channel}:${target}`;
}

function normalizeTarget(channel: OtpChannel, rawTarget: string): string {
  return channel === 'email'
    ? normalizeEmailTarget(rawTarget)
    : normalizePhoneToE164(rawTarget);
}

function validateChannelTarget(channel: OtpChannel, rawTarget: string): string {
  if (channel === 'email') {
    const emailErr = validateEmail(rawTarget);
    if (emailErr) {
      throw new Error(emailErr);
    }
    return normalizeTarget('email', rawTarget);
  }

  const trimmed = rawTarget.trim();
  if (!trimmed) {
    throw new Error('Enter a phone number to send OTP.');
  }
  const phoneErr = validateOptionalPhone(trimmed);
  if (phoneErr) {
    throw new Error(phoneErr);
  }
  return normalizeTarget('phone', trimmed);
}

/**
 * Sends (or generates in sandbox mode) a 6-digit OTP to validate a Gmail or phone number.
 */
export async function requestOtpVerification(
  channel: OtpChannel,
  rawTarget: string,
): Promise<SendOtpResult> {
  const target = validateChannelTarget(channel, rawTarget);
  const endpoint =
    channel === 'email'
      ? OTP_CONFIG.sendEmailOtpEndpoint.trim()
      : OTP_CONFIG.sendPhoneOtpEndpoint.trim();

  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, target }),
    });
    if (!response.ok) {
      throw new Error(
        `Unable to send ${channel === 'email' ? 'Gmail' : 'Phone'} OTP (${response.status}).`,
      );
    }
    const payload = (await response.json()) as {
      verificationId?: string;
      message?: string;
    };
    const verificationId =
      payload.verificationId || `${channel}-srv-${otpCounter++}`;
    return {
      channel,
      target,
      verificationId,
      mode: 'backend',
      message:
        payload.message ||
        `OTP sent to ${target}. Enter the 6-digit code below.`,
    };
  }

  if (channel === 'phone' && OTP_CONFIG.useFirebasePhoneAuth) {
    const auth = getFirebaseAuth();
    const snapshot = await verifyPhoneNumber(auth, target);
    const verificationId = snapshot.verificationId;
    if (!verificationId) {
      throw new Error(
        'Firebase Phone Auth did not return a verification ID. Check SHA-1 and Phone provider settings.',
      );
    }
    pendingOtps.set(buildKey(channel, target), {
      target,
      code: '',
      verificationId,
      mode: 'firebase_phone',
      expiresAt: Date.now() + OTP_CONFIG.otpExpiryMs,
    });
    return {
      channel,
      target,
      verificationId,
      mode: 'firebase_phone',
      message: `SMS verification code sent to ${target}.`,
    };
  }

  if (!__DEV__) {
    throw new Error(
      'Live OTP verification is not configured. Set up an OTP backend or Firebase Phone Auth before release.',
    );
  }

  const sandboxCode = String(Math.floor(100000 + Math.random() * 900000));
  const verificationId = `${channel}-sandbox-${otpCounter++}`;
  pendingOtps.set(buildKey(channel, target), {
    target,
    code: sandboxCode,
    verificationId,
    mode: 'sandbox',
    expiresAt: Date.now() + OTP_CONFIG.otpExpiryMs,
  });

  return {
    channel,
    target,
    verificationId,
    mode: 'sandbox',
    sandboxCode,
    message: `Test OTP ready for ${target}. Enter code ${sandboxCode} to verify.`,
  };
}

/**
 * Verifies a 6-digit OTP code for Gmail or Phone validation.
 */
export async function confirmOtpVerification(
  channel: OtpChannel,
  rawTarget: string,
  otpCode: string,
  providedVerificationId?: string,
): Promise<VerifyOtpResult> {
  const target = validateChannelTarget(channel, rawTarget);
  const otpErr = validateOtpCode(otpCode);
  if (otpErr) {
    throw new Error(otpErr);
  }
  const cleanedCode = otpCode.trim();

  const endpoint =
    channel === 'email'
      ? OTP_CONFIG.verifyEmailOtpEndpoint.trim()
      : OTP_CONFIG.verifyPhoneOtpEndpoint.trim();

  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel,
        target,
        code: cleanedCode,
        verificationId: providedVerificationId,
      }),
    });
    if (!response.ok) {
      throw new Error('OTP verification failed. Please check the code.');
    }
    const result = (await response.json()) as { verified?: boolean };
    if (result.verified !== true) {
      throw new Error('OTP verification failed. Please check the code.');
    }
    return {
      verified: true,
      channel,
      target,
      mode: 'backend',
    };
  }

  const entry = pendingOtps.get(buildKey(channel, target));
  if (!entry) {
    throw new Error('Request an OTP code first before verifying.');
  }

  if (Date.now() > entry.expiresAt) {
    pendingOtps.delete(buildKey(channel, target));
    throw new Error('OTP code expired. Please request a new code.');
  }

  if (entry.mode === 'firebase_phone') {
    const verId = providedVerificationId || entry.verificationId;
    const credential = PhoneAuthProvider.credential(verId, cleanedCode);
    const currentUser = getFirebaseAuth().currentUser;
    if (currentUser && typeof updatePhoneNumber === 'function') {
      await updatePhoneNumber(currentUser, credential);
    }
    pendingOtps.delete(buildKey(channel, target));
    return {
      verified: true,
      channel,
      target,
      mode: 'firebase_phone',
    };
  }

  if (entry.code !== cleanedCode) {
    throw new Error('Incorrect OTP code. Please check the 6-digit code.');
  }

  pendingOtps.delete(buildKey(channel, target));
  return {
    verified: true,
    channel,
    target,
    mode: 'sandbox',
  };
}
