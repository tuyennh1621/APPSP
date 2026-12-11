import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = Omit<PressableProps, 'children'> & {
  title: string;
  loading?: boolean;
  variant?: 'primary' | 'outline';
};

export function Button({ title, loading, variant = 'primary', disabled, style, ...rest }: Props) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={(state) => [
        styles.base,
        primary
          ? { backgroundColor: theme.primary }
          : { borderWidth: 1, borderColor: theme.border, backgroundColor: 'transparent' },
        (state.pressed || isDisabled) && { opacity: 0.7 },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={primary ? theme.primaryText : theme.text} />
      ) : (
        <Text style={[styles.label, { color: primary ? theme.primaryText : theme.text }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  label: { fontSize: 16, fontWeight: 600 },
});
