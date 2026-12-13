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
  AuthTextField,
  ScreenContainer,
} from '../components';
import { useAppTheme } from '../hooks';
import {
  loginWithEmail,
  mapFirebaseError,
  sendPasswordReset,
} from '../services';
import type { UserProfile } from '../types';
import { validateEmail, validatePassword } from '../utils';

interface LoginScreenProps {
  onLoginSuccess: (profile: UserProfile) => void;
  onNavigateToRegister: () => void;
}

/**
 * Firebase Email/Password Login screen that syncs and loads the member profile from Firestore.
 */
export function LoginScreen({
  onLoginSuccess,
  onNavigateToRegister,
}: LoginScreenProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [infoMessage, setInfoMessage] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formCardStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.heroBorder,
    borderRadius: radius.xl,
    padding: spacing.xl,
    shadowColor: colors.heroOrbGold,
  };

  const topAccentStyle: ViewStyle = {
    backgroundColor: colors.gold,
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

  const infoBannerStyle: ViewStyle = {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderRadius: radius.md,
    padding: spacing.md,
  };

  const switchCardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.heroBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textGoldStyle: TextStyle = { color: colors.primary };
  const errorTextStyle: TextStyle = { color: colors.ruby };
  const successTextStyle: TextStyle = { color: colors.success };

  const handleLogin = async () => {
    setFormError(undefined);
    setInfoMessage(undefined);

    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    try {
      const profile = await loginWithEmail({ email, password });
      onLoginSuccess(profile);
    } catch (error) {
      setFormError(mapFirebaseError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setFormError(undefined);
    setInfoMessage(undefined);

    const nextEmailError = validateEmail(email);
    setEmailError(nextEmailError);
    if (nextEmailError) {
      return;
    }

    setIsSubmitting(true);
    try {
      await sendPasswordReset(email);
      setInfoMessage(
        'Password reset link sent. Check your inbox to reset your password.',
      );
    } catch (error) {
      setFormError(mapFirebaseError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer centered variant="royal">
      <View style={[styles.formCard, formCardStyle]}>
        <View style={[styles.cardAccentBar, topAccentStyle]} />
          <Text style={[typography.title, styles.formTitle, textPrimaryStyle]}>
            Sign In
          </Text>

          {formError ? (
            <View
              testID="login-error-banner"
              style={[styles.banner, errorBannerStyle]}>
              <Text style={[typography.body, errorTextStyle]}>{formError}</Text>
            </View>
          ) : null}

          {infoMessage ? (
            <View
              testID="login-info-banner"
              style={[styles.banner, infoBannerStyle]}>
              <Text style={[typography.body, successTextStyle]}>
                {infoMessage}
              </Text>
            </View>
          ) : null}

          <AuthTextField
            testID="login-email-input"
            label="EMAIL ADDRESS"
            placeholder="guest@example.com"
            value={email}
            onChangeText={value => {
              setEmail(value);
              if (emailError) {
                setEmailError(undefined);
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

          <AuthTextField
            testID="login-password-input"
            label="PASSWORD"
            placeholder="Enter your password"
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
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleLogin}
            editable={!isSubmitting}
            error={passwordError}
          />

          <View style={styles.forgotRow}>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleForgotPassword}
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={[typography.caption, textGoldStyle]}>
                Forgot password?
              </Text>
            </Pressable>
          </View>

          <Pressable
            testID="login-submit-button"
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.primaryButton,
              primaryButtonStyle,
              isSubmitting && styles.disabledButton,
              pressed && !isSubmitting && styles.pressed,
            ]}>
            {isSubmitting ? (
              <ActivityIndicator color="#1A1205" />
            ) : (
              <Text style={styles.primaryButtonText}>Sign In</Text>
            )}
          </Pressable>
        </View>

        <View style={[styles.switchCard, switchCardStyle]}>
          <Text style={[typography.body, textSecondaryStyle]}>
            New to ABQ Dining?
          </Text>
          <Pressable
            testID="go-to-register-button"
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={onNavigateToRegister}
            style={({ pressed }) => [
              styles.switchAction,
              pressed && styles.pressed,
            ]}>
            <Text style={[typography.cardTitle, textGoldStyle]}>
              Create Account →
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
    overflow: 'hidden',
    elevation: 8,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  formTitle: {
    marginBottom: 4,
  },
  banner: {
    borderWidth: 1,
    marginBottom: 16,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -4,
    marginBottom: 18,
  },
  primaryButton: {
    minHeight: 50,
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
