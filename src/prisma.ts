import type { ThemeColors } from './theme/colors';
import { themedStyles } from './theme/ThemeProvider';
import { StyleSheet } from 'react-native';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';

export const academicColors = {
  math: '#E34D59',
  language: '#2878D0',
  social: '#E5AE24',
  science: '#269B62',
  abstract: '#E87932',
};

export const fontAssets = { Sora_800ExtraBold, Inter_400Regular, Inter_700Bold };
export const fonts = { heading: 'Sora_800ExtraBold', body: 'Inter_400Regular', strong: 'Inter_700Bold' };
export const size = { caption: 13, small: 14, body: 16, label: 17, title: 27, display: 42 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, section: 32 };
export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 };
export const shadow = { shadowColor: '#101C27', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 };

export const createUI = (colors: ThemeColors) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  title: { color: colors.textPrimary, fontFamily: fonts.heading, fontSize: size.title, lineHeight: 34 },
  body: { color: colors.textPrimary, fontFamily: fonts.body, fontSize: size.body, lineHeight: 24 },
  label: { color: colors.textPrimary, fontFamily: fonts.strong, fontSize: size.label, lineHeight: 23 },
  caption: { color: colors.textMuted, fontFamily: fonts.strong, fontSize: size.caption, lineHeight: 19 },
  card: { backgroundColor: colors.surface, padding: space.lg, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border },
  button: { minHeight: 52, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surfaceSecondary },
  buttonText: { color: colors.primaryText, fontFamily: fonts.strong, fontSize: size.body },
  disabled: { backgroundColor: colors.disabled },
  pressed: { backgroundColor: colors.primaryPressed },
  input: { minHeight: 50, backgroundColor: colors.background, color: colors.textPrimary, borderWidth: 1,
    borderColor: colors.controlBorder, borderRadius: radius.md, paddingHorizontal: space.md,
    paddingVertical: space.sm, fontFamily: fonts.body, fontSize: size.body },
  selected: { borderColor: colors.focus },
});

export const useUI = themedStyles(createUI);
