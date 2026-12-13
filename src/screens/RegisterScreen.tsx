import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import {
  AuthHeaderCard,
  AuthTextField,
  OtpVerificationRow,
  ScreenContainer,
} from '../components';
import { useAppTheme, useChannelOtp } from '../hooks';
import { mapFirebaseError, registerWithEmail } from '../services';
import type { UserProfile } from '../types';
import {
  validateEmail,
  validateFullName,
  validateOptionalPhone,
  validatePassword,
} from '../utils';

interface RegisterScreenProps {
  onRegisterSuccess: (profile: UserProfile) => void;
  onNavigateToLogin: () => void;
}

/**
 * Firebase Email/Password Registration screen that creates an Auth account
 * and persists the new member profile document in Cloud Firestore.
 */
export function RegisterScreen({
  onRegisterSuccess,
  onNavigateToLogin,
}: RegisterScreenProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailOtp = useChannelOtp('email');
  const phoneOtp = useChannelOtp('phone');

  const formCardStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.xl,
  };

  const primaryButtonStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
    shadowColor: colors.gold,
  };

  const errorBannerStyle: ViewStyle = {
    backgroundColor: colors.rubySoft,
    borderColor: colors.ruby,
    borderRadius: radius.md,
    padding: spacing.md,
  };

  const switchCardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textGoldStyle: TextStyle = { color: colors.primary };
  const errorTextStyle: TextStyle = { color: colors.ruby };

  const handleRegister = async () => {
    setFormError(undefined);

    const nextNameError = validateFullName(fullName);
    const nextEmailError = validateEmail(email);
    const nextPhoneError = validateOptionalPhone(phone);
    const nextPasswordError = validatePassword(password);
    const nextConfirmError = !confirmPassword
      ? 'Please confirm your password.'
      : confirmPassword !== password
        ? 'Passwords do not match.'
        : undefined;

    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setPhoneError(nextPhoneError);
    setPasswordError(nextPasswordError);
    setConfirmError(nextConfirmError);

    if (
      nextNameError ||
      nextEmailError ||
      nextPhoneError ||
      nextPasswordError ||
      nextConfirmError
    ) {
      return;
    }

    if (!emailOtp.isVerified) {
      setEmailError('Verify your Gmail address with OTP before creating account.');
      return;
    }

    if (phone.trim() && !phoneOtp.isVerified) {
      setPhoneError('Verify your phone number with OTP or leave it blank.');
      return;
    }

    setIsSubmitting(true);
    try {
      const profile = await registerWithEmail({
        fullName,
        email,
        phone,
        password,
        emailVerified: true,
        phoneVerified: Boolean(phone.trim() && phoneOtp.isVerified),
      });
      onRegisterSuccess(profile);
    } catch (error) {
      setFormError(mapFirebaseError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <AuthHeaderCard
          badge="NEW MEMBER"
          title="Join ABQ"
          subtitle="Create your account to save your profile and dining preferences in Cloud Firestore."
        />

        <View style={[styles.formCard, formCardStyle]}>
          <Text style={[typography.title, styles.formTitle, textPrimaryStyle]}>
            Create Account
          </Text>
          <Text
            style={[typography.body, styles.formSubtitle, textSecondaryStyle]}>
            Your profile will be stored in Firestore under your member ID
          </Text>

          {formError ? (
            <View
              testID="register-error-banner"
              style={[styles.banner, errorBannerStyle]}>
              <Text style={[typography.body, errorTextStyle]}>{formError}</Text>
            </View>
          ) : null}

          <AuthTextField
            testID="register-name-input"
            label="FULL NAME"
            placeholder="Aarav Sharma"
            value={fullName}
            onChangeText={value => {
              setFullName(value);
              if (nameError) {
                setNameError(undefined);
              }
            }}
            autoCapitalize="words"
            textContentType="name"
            returnKeyType="next"
            editable={!isSubmitting}
            error={nameError}
          />

          <AuthTextField
            testID="register-email-input"
            label="EMAIL ADDRESS"
            placeholder="guest@example.com"
            value={email}
            onChangeText={value => {
              setEmail(value);
              if (emailError) {
                setEmailError(undefined);
              }
              if (emailOtp.otpSent || emailOtp.isVerified || emailOtp.error) {
                emailOtp.reset(false);
              }
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            returnKeyType="next"
            editable={!isSubmitting}
            error={emailError}
          />

          {email.trim().length > 0 ? (
            <OtpVerificationRow
              channel="email"
              testIDPrefix="register-email"
              isVerified={emailOtp.isVerified}
              otpSent={emailOtp.otpSent}
              otpInput={emailOtp.otpInput}
              sandboxCode={emailOtp.sandboxCode}
              isSending={emailOtp.isSending}
              isVerifying={emailOtp.isVerifying}
              error={emailOtp.error}
              disabled={isSubmitting}
              onSendOtp={() => {
                setEmailError(undefined);
                emailOtp.sendOtp(email);
              }}
              onChangeOtp={emailOtp.setOtpInput}
              onVerifyOtp={async () => {
                const ok = await emailOtp.verifyOtp(email);
                if (ok) {
                  setEmailError(undefined);
                }
              }}
            />
          ) : null}

          <AuthTextField
            testID="register-phone-input"
            label="PHONE NUMBER (OPTIONAL)"
            placeholder="+1 202 555 0100"
            value={phone}
            onChangeText={value => {
              setPhone(value);
              if (phoneError) {
                setPhoneError(undefined);
              }
              if (phoneOtp.otpSent || phoneOtp.isVerified || phoneOtp.error) {
                phoneOtp.reset(false);
              }
            }}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            returnKeyType="next"
            editable={!isSubmitting}
            error={phoneError}
          />

          {phone.trim().length > 0 ? (
            <OtpVerificationRow
              channel="phone"
              testIDPrefix="register-phone"
              isVerified={phoneOtp.isVerified}
              otpSent={phoneOtp.otpSent}
              otpInput={phoneOtp.otpInput}
              sandboxCode={phoneOtp.sandboxCode}
              isSending={phoneOtp.isSending}
              isVerifying={phoneOtp.isVerifying}
              error={phoneOtp.error}
              disabled={isSubmitting}
              onSendOtp={() => {
                setPhoneError(undefined);
                phoneOtp.sendOtp(phone);
              }}
              onChangeOtp={phoneOtp.setOtpInput}
              onVerifyOtp={async () => {
                const ok = await phoneOtp.verifyOtp(phone);
                if (ok) {
                  setPhoneError(undefined);
                }
              }}
            />
          ) : null}

          <AuthTextField
            testID="register-password-input"
            label="PASSWORD"
            placeholder="At least 6 characters"
            value={password}
            onChangeText={value => {
              setPassword(value);
              if (passwordError) {
                setPasswordError(undefined);
              }
            }}
            secureTextEntry
            showPasswordToggle
            autoCapitalize="none"
            textContentType="newPassword"
            returnKeyType="next"
            editable={!isSubmitting}
            error={passwordError}
          />

          <AuthTextField
            testID="register-confirm-password-input"
            label="CONFIRM PASSWORD"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChangeText={value => {
              setConfirmPassword(value);
              if (confirmError) {
                setConfirmError(undefined);
              }
            }}
            secureTextEntry
            showPasswordToggle
            autoCapitalize="none"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleRegister}
            editable={!isSubmitting}
            error={confirmError}
          />

          <Pressable
            testID="register-submit-button"
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={handleRegister}
            style={({ pressed }) => [
              styles.primaryButton,
              primaryButtonStyle,
              isSubmitting && styles.disabledButton,
              pressed && !isSubmitting && styles.pressed,
            ]}>
            {isSubmitting ? (
              <ActivityIndicator color="#1A1205" />
            ) : (
              <Text style={styles.primaryButtonText}>Create Account</Text>
            )}
          </Pressable>
        </View>

        <View style={[styles.switchCard, switchCardStyle]}>
          <Text style={[typography.body, textSecondaryStyle]}>
            Already have an account?
          </Text>
          <Pressable
            testID="go-to-login-button"
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={onNavigateToLogin}
            style={({ pressed }) => [
              styles.switchAction,
              pressed && styles.pressed,
            ]}>
            <Text style={[typography.cardTitle, textGoldStyle]}>
              Sign In →
            </Text>
          </Pressable>
        </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  formCard: {
    borderWidth: 1,
    marginBottom: 16,
  },
  formTitle: {
    marginBottom: 4,
  },
  formSubtitle: {
    marginBottom: 18,
  },
  banner: {
    borderWidth: 1,
    marginBottom: 16,
  },
  primaryButton: {
    minHeight: 50,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  primaryButtonText: {
    color: '#1A1205',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  disabledButton: {
    opacity: 0.72,
  },
  pressed: {
    opacity: 0.85,
  },
  switchCard: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchAction: {
    paddingVertical: 4,
    paddingLeft: 8,
  },
});
