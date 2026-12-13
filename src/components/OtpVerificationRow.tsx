import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../hooks';
import type { OtpChannel } from '../services';

interface OtpVerificationRowProps {
  channel: OtpChannel;
  isVerified: boolean;
  otpSent: boolean;
  otpInput: string;
  sandboxCode: string | null;
  isSending: boolean;
  isVerifying: boolean;
  error?: string;
  disabled?: boolean;
  darkSurface?: boolean;
  testIDPrefix: string;
  onSendOtp: () => void;
  onChangeOtp: (value: string) => void;
  onVerifyOtp: () => void;
}

/**
 * Shared inline OTP verification strip for validating Gmail addresses and phone numbers.
 */
export function OtpVerificationRow({
  channel,
  isVerified,
  otpSent,
  otpInput,
  sandboxCode,
  isSending,
  isVerifying,
  error,
  disabled = false,
  darkSurface = false,
  testIDPrefix,
  onSendOtp,
  onChangeOtp,
  onVerifyOtp,
}: OtpVerificationRowProps) {
  const { colors, radius, typography } = useAppTheme();

  const channelLabel = channel === 'email' ? 'Gmail OTP' : 'Phone OTP';

  const containerStyle: ViewStyle = {
    backgroundColor: darkSurface
      ? 'rgba(255, 255, 255, 0.06)'
      : colors.surface,
    borderColor: isVerified
      ? colors.emerald
      : error
      ? colors.ruby
      : darkSurface
      ? 'rgba(245, 196, 81, 0.28)'
      : colors.border,
    borderRadius: radius.md,
  };

  const sendPillStyle: ViewStyle = {
    backgroundColor: darkSurface
      ? 'rgba(245, 196, 81, 0.16)'
      : colors.goldSoft,
    borderColor: darkSurface ? colors.heroOrbGold : colors.gold,
    borderRadius: radius.full,
  };

  const verifyBtnStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.md,
  };

  const verifiedPillStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emerald,
    borderRadius: radius.full,
  };

  const inputStyle: ViewStyle = {
    backgroundColor: darkSurface
      ? 'rgba(255, 255, 255, 0.09)'
      : colors.surfaceElevated,
    borderColor: darkSurface ? 'rgba(245, 196, 81, 0.35)' : colors.border,
    borderRadius: radius.md,
  };

  const inputTextStyle: TextStyle = {
    color: darkSurface ? colors.heroText : colors.textPrimary,
  };
  const labelStyle: TextStyle = {
    color: darkSurface ? colors.heroOrbGold : colors.gold,
  };
  const mutedStyle: TextStyle = {
    color: darkSurface ? colors.heroSubtext : colors.textSecondary,
  };
  const emeraldStyle: TextStyle = { color: colors.emerald };
  const rubyStyle: TextStyle = { color: colors.ruby };
  const btnTextStyle: TextStyle = { color: colors.primaryText };

  return (
    <View style={[styles.wrap, containerStyle]}>
      <View style={styles.headerRow}>
        <Text style={[typography.caption, labelStyle]}>
          {channelLabel.toUpperCase()} VERIFICATION
        </Text>

        {isVerified ? (
          <View
            testID={`${testIDPrefix}-verified-badge`}
            style={[styles.badgePill, verifiedPillStyle]}>
            <Text style={[typography.caption, emeraldStyle]}>
              ✓ {channel === 'email' ? 'Gmail' : 'Phone'} Verified
            </Text>
          </View>
        ) : (
          <Pressable
            testID={`${testIDPrefix}-send-otp-button`}
            accessibilityRole="button"
            disabled={disabled || isSending}
            onPress={onSendOtp}
            style={({ pressed }) => [
              styles.badgePill,
              sendPillStyle,
              pressed && styles.pressed,
            ]}>
            {isSending ? (
              <ActivityIndicator
                size="small"
                color={darkSurface ? colors.heroOrbGold : colors.gold}
              />
            ) : (
              <Text style={[typography.caption, labelStyle]}>
                {otpSent ? `Resend ${channelLabel}` : `Send ${channelLabel}`}
              </Text>
            )}
          </Pressable>
        )}
      </View>

      {!isVerified && otpSent ? (
        <View style={styles.otpBody}>
          {sandboxCode ? (
            <Text
              testID={`${testIDPrefix}-sandbox-code`}
              style={[typography.caption, mutedStyle]}>
              Test OTP Code: {sandboxCode} (configure backend/Firebase Phone Auth for live SMS/email)
            </Text>
          ) : null}

          <View style={styles.inputRow}>
            <TextInput
              testID={`${testIDPrefix}-otp-input`}
              value={otpInput}
              onChangeText={onChangeOtp}
              keyboardType="number-pad"
              maxLength={6}
              editable={!disabled && !isVerifying}
              placeholder="Enter 6-digit OTP"
              placeholderTextColor={
                darkSurface ? colors.heroSubtext : colors.textMuted
              }
              style={[styles.otpInput, inputStyle, inputTextStyle]}
            />
            <Pressable
              testID={`${testIDPrefix}-verify-otp-button`}
              accessibilityRole="button"
              disabled={disabled || isVerifying}
              onPress={onVerifyOtp}
              style={({ pressed }) => [
                styles.verifyButton,
                verifyBtnStyle,
                pressed && styles.pressed,
              ]}>
              {isVerifying ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={[typography.caption, btnTextStyle]}>Verify</Text>
              )}
            </Pressable>
          </View>
        </View>
      ) : null}

      {error ? (
        <Text
          testID={`${testIDPrefix}-otp-error`}
          style={[typography.caption, rubyStyle]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgePill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pressed: {
    opacity: 0.85,
  },
  otpBody: {
    gap: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  otpInput: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    letterSpacing: 2,
  },
  verifyButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
