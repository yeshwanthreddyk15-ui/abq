import { useCallback, useState } from 'react';
import {
  confirmOtpVerification,
  requestOtpVerification,
  type OtpChannel,
} from '../services';

export interface ChannelOtpState {
  otpSent: boolean;
  otpInput: string;
  isVerified: boolean;
  sandboxCode: string | null;
  verificationId: string | undefined;
  isSending: boolean;
  isVerifying: boolean;
  error: string | undefined;
  sendOtp: (target: string) => Promise<void>;
  verifyOtp: (target: string) => Promise<boolean>;
  setOtpInput: (code: string) => void;
  reset: (initiallyVerified?: boolean) => void;
}

/**
 * Manages send/verify/reset lifecycle for Gmail or Phone 6-digit OTP verification.
 */
export function useChannelOtp(
  channel: OtpChannel,
  initiallyVerified: boolean = false,
): ChannelOtpState {
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInputState] = useState('');
  const [isVerified, setIsVerified] = useState(initiallyVerified);
  const [sandboxCode, setSandboxCode] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState<string | undefined>();
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const reset = useCallback((verifiedState: boolean = false) => {
    setOtpSent(false);
    setOtpInputState('');
    setIsVerified(verifiedState);
    setSandboxCode(null);
    setVerificationId(undefined);
    setError(undefined);
  }, []);

  const setOtpInput = useCallback((code: string) => {
    setOtpInputState(code.replace(/[^\d]/g, '').slice(0, 6));
    setError(undefined);
  }, []);

  const sendOtp = useCallback(
    async (target: string) => {
      if (isSending) {
        return;
      }
      setIsSending(true);
      setError(undefined);
      try {
        const res = await requestOtpVerification(channel, target);
        setOtpSent(true);
        setOtpInputState('');
        setIsVerified(false);
        setSandboxCode(res.sandboxCode ?? null);
        setVerificationId(res.verificationId);
      } catch (err) {
        setError(
          err instanceof Error && err.message.trim()
            ? err.message
            : 'Unable to send OTP right now.',
        );
      } finally {
        setIsSending(false);
      }
    },
    [channel, isSending],
  );

  const verifyOtp = useCallback(
    async (target: string): Promise<boolean> => {
      if (isVerifying) {
        return false;
      }
      setIsVerifying(true);
      setError(undefined);
      try {
        await confirmOtpVerification(channel, target, otpInput, verificationId);
        setIsVerified(true);
        setSandboxCode(null);
        return true;
      } catch (err) {
        setError(
          err instanceof Error && err.message.trim()
            ? err.message
            : 'OTP verification failed.',
        );
        return false;
      } finally {
        setIsVerifying(false);
      }
    },
    [channel, isVerifying, otpInput, verificationId],
  );

  return {
    otpSent,
    otpInput,
    isVerified,
    sandboxCode,
    verificationId,
    isSending,
    isVerifying,
    error,
    sendOtp,
    verifyOtp,
    setOtpInput,
    reset,
  };
}
