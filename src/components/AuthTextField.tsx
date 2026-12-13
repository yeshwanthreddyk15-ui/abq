import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../hooks';

interface AuthTextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  showPasswordToggle?: boolean;
}

/**
 * Themed form input field for ABQ authentication screens with optional password reveal toggle.
 */
export function AuthTextField({
  label,
  error,
  showPasswordToggle = false,
  secureTextEntry,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: AuthTextFieldProps) {
  const { colors, radius, spacing, typography } = useAppTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordHidden, setIsPasswordHidden] = useState(
    Boolean(secureTextEntry),
  );

  const borderColor = error
    ? colors.ruby
    : isFocused
      ? colors.gold
      : colors.border;

  const inputWrapStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  };

  const labelStyle: TextStyle = {
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  };

  const inputStyle: TextStyle = {
    color: colors.textPrimary,
  };
  const maskedInputStyle: TextStyle | undefined =
    secureTextEntry && (!showPasswordToggle || isPasswordHidden)
      ? styles.maskedInput
      : undefined;

  const toggleTextStyle: TextStyle = {
    color: colors.primary,
  };

  const errorTextStyle: TextStyle = {
    color: colors.ruby,
    marginTop: spacing.xs,
  };

  return (
    <View style={styles.container}>
      <Text style={[typography.caption, labelStyle]}>{label}</Text>
      <View style={[styles.inputWrap, inputWrapStyle]}>
        <TextInput
          {...rest}
          editable={editable}
          secureTextEntry={showPasswordToggle ? isPasswordHidden : secureTextEntry}
          placeholderTextColor={colors.textMuted}
          cursorColor={colors.gold}
          selectionColor={colors.gold}
          onFocus={event => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, inputStyle, maskedInputStyle]}
        />
        {showPasswordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isPasswordHidden ? `Show ${label}` : `Hide ${label}`
            }
            hitSlop={8}
            onPress={() => setIsPasswordHidden(prev => !prev)}
            style={styles.toggleButton}>
            <Text style={[typography.caption, toggleTextStyle]}>
              {isPasswordHidden ? 'SHOW' : 'HIDE'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[typography.caption, errorTextStyle]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 48,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '400',
    height: 46,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  maskedInput: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 3,
  },
  toggleButton: {
    paddingLeft: 10,
    paddingVertical: 6,
  },
});
