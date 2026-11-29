import { StyleSheet } from 'react-native';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';

export const prisma = {
  obsidian: '#19171F',
  violet: '#A98AF8',
  lime: '#DFFF78',
  lavender: '#E4DFEC',
  crystal: '#F9F8FC',
  white: '#FFFFFF',
  artwork: '#000000',
  muted: '#534B62',
  accentInk: '#493278',
  success: '#14573D',
  successSurface: '#E3F5EA',
  error: '#8F263C',
  errorSurface: '#FBE7EC',
};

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
export const disabledOpacity = 0.5;
export const shadow = { shadowColor: prisma.obsidian, shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 };

export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: prisma.crystal },
  title: { color: prisma.obsidian, fontFamily: fonts.heading, fontSize: size.title, lineHeight: 34 },
  body: { color: prisma.obsidian, fontFamily: fonts.body, fontSize: size.body, lineHeight: 24 },
  label: { color: prisma.obsidian, fontFamily: fonts.strong, fontSize: size.label, lineHeight: 23 },
  caption: { color: prisma.muted, fontFamily: fonts.strong, fontSize: size.caption, lineHeight: 19 },
  card: { backgroundColor: prisma.white, padding: space.lg, borderRadius: radius.lg,
    borderWidth: 1, borderColor: prisma.lavender },
  button: { minHeight: 52, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', backgroundColor: prisma.violet },
  secondary: { backgroundColor: prisma.lavender },
  buttonText: { color: prisma.obsidian, fontFamily: fonts.strong, fontSize: size.body },
  disabled: { opacity: disabledOpacity },
  pressed: { opacity: 0.8 },
  input: { minHeight: 50, backgroundColor: prisma.crystal, color: prisma.obsidian, borderWidth: 1,
    borderColor: prisma.lavender, borderRadius: radius.md, paddingHorizontal: space.md,
    paddingVertical: space.sm, fontFamily: fonts.body, fontSize: size.body },
  selected: { borderColor: prisma.accentInk, backgroundColor: prisma.violet },
});
