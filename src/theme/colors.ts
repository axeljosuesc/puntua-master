export type ThemeMode = 'light' | 'dark';

export const prismaPalette = {
  obsidian: '#19171F', violet: '#A98AF8', lime: '#DFFF78',
  lavender: '#E4DFEC', crystal: '#F9F8FC',
} as const;

const shared = {
  institutional: '#0EA5E9', deepBlue: '#0369A1', accent: '#BAE6FD',
  cream: '#FFF3E6', plumage: '#A26845', gold: '#F4C95D', rewardIcon: '#1F2A37',
  correct: '#16803D', incorrect: '#C62828', correctionText: '#FFFFFF',
  brandBackdrop: '#192532',
  itemBackgrounds: {
    fifty_fifty: '#E4DFEC', skip_question: '#F6DCCF', streak_protection: '#D8E4F4',
    xp_boost_2: '#E6D9F7', xp_boost_3: '#F8E7B5',
  },
} as const;

export type ThemeColors = typeof shared & {
  background: string; surface: string; surfaceElevated: string; surfaceSecondary: string;
  primary: string; primaryPressed: string; primaryText: string; accentText: string; focus: string;
  textPrimary: string; textSecondary: string; textMuted: string;
  border: string; divider: string; controlBorder: string;
  navigationBackground: string; navigationActive: string; navigationActiveText: string; navigationInactive: string;
  success: string; successSurface: string; error: string; errorSurface: string; warning: string;
  reward: string; streak: string; overlay: string; disabled: string; disabledText: string;
  options: readonly [string, string, string, string];
};

export const oceanBlue: Readonly<Record<ThemeMode, ThemeColors>> = {
  dark: {
    ...shared, background: prismaPalette.obsidian, surface: '#24212D', surfaceElevated: '#302C3B', surfaceSecondary: '#322B40',
    primary: prismaPalette.lime, primaryPressed: '#CDE965', primaryText: prismaPalette.obsidian,
    accentText: '#D7C6FF', focus: prismaPalette.violet,
    textPrimary: prismaPalette.crystal, textSecondary: prismaPalette.lavender, textMuted: '#C2B8CD',
    border: '#474052', divider: '#474052', controlBorder: '#8C8199',
    navigationBackground: '#24212D', navigationActive: prismaPalette.lime, navigationActiveText: prismaPalette.obsidian,
    navigationInactive: prismaPalette.lavender,
    success: '#A3E9BB', successSurface: '#233D32', error: '#FFB1BA', errorSurface: '#482B36',
    warning: '#F4C95D', reward: '#F4C95D', streak: '#FDBA74', overlay: '#100E16CC',
    disabled: '#474052', disabledText: '#DDD4E7', options: ['#453A58', '#304B3D', '#503C34', '#30475E'],
  },
  light: {
    ...shared, background: prismaPalette.crystal, surface: '#FFFFFF', surfaceElevated: '#FFFFFF',
    surfaceSecondary: prismaPalette.lavender, primary: prismaPalette.lime, primaryPressed: '#CDE965',
    primaryText: prismaPalette.obsidian, accentText: '#503489', focus: '#6544A3',
    textPrimary: prismaPalette.obsidian, textSecondary: '#4E4559', textMuted: '#594F65',
    border: '#DAD2E2', divider: prismaPalette.lavender, controlBorder: '#796D87',
    navigationBackground: '#FFFFFF', navigationActive: prismaPalette.lime, navigationActiveText: prismaPalette.obsidian,
    navigationInactive: '#594F65',
    success: '#14532D', successSurface: '#E3F5EA', error: '#941A2A', errorSurface: '#FBE7EC',
    warning: '#694500', reward: '#694500', streak: '#832C13', overlay: '#19171F99',
    disabled: prismaPalette.lavender, disabledText: '#594F65', options: ['#E6D9F7', '#DCEAD9', '#F6DCCF', '#D8E4F4'],
  },
};
