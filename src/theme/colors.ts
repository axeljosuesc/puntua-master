export type ThemeMode = 'light' | 'dark';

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
    ...shared, background: '#1F2A37', surface: '#293E4D', surfaceElevated: '#344B5C', surfaceSecondary: '#344B5C',
    primary: '#0EA5E9', primaryPressed: '#38BDF8', primaryText: '#1F2A37', accentText: '#BAE6FD', focus: '#38BDF8',
    textPrimary: '#F0F9FF', textSecondary: '#BAE6FD', textMuted: '#A8C2D3',
    border: '#40596B', divider: '#40596B', controlBorder: '#7C9BAD',
    navigationBackground: '#192532', navigationActive: '#0EA5E9', navigationActiveText: '#1F2A37', navigationInactive: '#A8C2D3',
    success: '#86EFAC', successSurface: '#214332', error: '#FCA5A5', errorSurface: '#4B3038',
    warning: '#F4C95D', reward: '#F4C95D', streak: '#FDBA74', overlay: '#101C27CC',
    disabled: '#40596B', disabledText: '#D6EAF5', options: ['#453A58', '#304B3D', '#503C34', '#30475E'],
  },
  light: {
    ...shared, background: '#F0F9FF', surface: '#FFFFFF', surfaceElevated: '#FFFFFF', surfaceSecondary: '#E0F2FE',
    primary: '#0369A1', primaryPressed: '#075985', primaryText: '#FFFFFF', accentText: '#0369A1', focus: '#0369A1',
    textPrimary: '#1F2A37', textSecondary: '#47677D', textMuted: '#52697A',
    border: '#D6EAF5', divider: '#D6EAF5', controlBorder: '#728A9B',
    navigationBackground: '#FFFFFF', navigationActive: '#0369A1', navigationActiveText: '#FFFFFF', navigationInactive: '#47677D',
    success: '#166534', successSurface: '#E3F5EA', error: '#B91C1C', errorSurface: '#FBE7EC',
    warning: '#946200', reward: '#946200', streak: '#9A3412', overlay: '#1F2A3799',
    disabled: '#D6EAF5', disabledText: '#47677D', options: ['#E6D9F7', '#DCEAD9', '#F6DCCF', '#D8E4F4'],
  },
};
