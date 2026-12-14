import { missionRewardLabel, type MissionReward } from '../data/missions';
import { chestArtwork, indicators, tabArtwork } from './GameArtwork';
import { useMissions } from '../context/MissionProvider';
import type { ThemeColors } from '../theme/colors';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { haptic } from '../utils/haptics';
import { useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { fonts } from '../prisma';
import { useEconomy } from '../context/EconomyProvider';
import { formatSucres } from '../data/shopCatalog';
import type { VisualRoutes } from '../navigation/PuntuaVisualNavigator';

export const createVisualStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  title: { color: colors.textPrimary, fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  heading: { color: colors.accentText, fontFamily: fonts.heading, fontSize: 14, lineHeight: 19 },
  body: { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  small: { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  strong: { color: colors.textPrimary, fontFamily: fonts.strong, fontSize: 13, lineHeight: 17 },
  panel: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 8, gap: 4 },
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4, backgroundColor: colors.primary },
  buttonText: { color: colors.primaryText, fontFamily: fonts.strong, fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
export const useVisualStyles = themedStyles(createVisualStyles);

export function Action({ label, coin, accessibilityLabel, onPress, disabled = false, secondary = false, expand = false, selected, tactile = true }: {
  label: string; coin?: boolean; accessibilityLabel?: string; onPress?: () => void; disabled?: boolean; secondary?: boolean; expand?: boolean; selected?: boolean; tactile?: boolean;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={() => { if (disabled || !onPress) return; if (tactile) void haptic(); onPress(); }}
      style={({ pressed }) => [S.button, coin && S.row, expand && S.flex, selected === false && { backgroundColor: colors.surfaceSecondary },
        secondary && { backgroundColor: colors.surfaceSecondary },
        pressed && !disabled && { backgroundColor: secondary || selected === false ? colors.surfaceElevated : colors.primaryPressed },
        disabled && { backgroundColor: colors.disabled }]}>
      {coin && <SucreIcon />}
      <Text style={[S.buttonText, (secondary || selected === false) && { color: colors.textPrimary }, disabled && { color: colors.disabledText }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title }: { title: string }) {
  const S = useVisualStyles();
  return <Text accessibilityRole="header" style={S.heading}>{title}</Text>;
}

export function Progress({ value, color }: { value?: number; color?: string }) {
  const { colors } = useTheme();
  const progress = value === undefined ? 0 : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View accessibilityRole={value === undefined ? undefined : 'progressbar'}
      aria-valuenow={value === undefined ? undefined : progress}
      accessibilityValue={value === undefined ? undefined : { min: 0, max: 100, now: progress }}
      style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ height: '100%', backgroundColor: color ?? colors.primary, width: `${progress}%` }} />
    </View>
  );
}

export function SucreIcon() {
  return <Image accessible={false} source={indicators.sucre} resizeMode="contain" style={{ width: 20, height: 20 }} />;
}

export function RewardLabel({ reward, claimed, card = false }: {
  reward: MissionReward; claimed?: boolean; card?: boolean;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  return (
    <View style={S.row}>
      {reward.type === 'sucres' && <SucreIcon />}
      {card && reward.type === 'chest' && reward.item !== 'legend' &&
        <Image source={chestArtwork[reward.item].closed} resizeMode="contain" style={{ width: 22, height: 24 }} />}
      <Text style={[card ? S.small : S.body, S.flex, card && { color: claimed ? colors.success : colors.reward }]}>
        {claimed ? '✓ Reclamada · ' : ''}{missionRewardLabel(reward)}
      </Text>
    </View>
  );
}

export function PuntuaHeader({ title }: { title?: string }) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const { state, failed } = useEconomy();
  const { state: missions } = useMissions();
  const balance = state ? formatSucres(state.balance) : '—';
  const days = missions?.streak.current;
  return (
    <View style={[S.row, { paddingHorizontal: 12, paddingVertical: 4, flexWrap: 'wrap' }]}>
      <View accessible accessibilityLabel={state ? `${balance} sucres` : failed ? 'Saldo no disponible' : 'Cargando saldo'}
        style={[S.row, { gap: 4 }]}>
        <SucreIcon />
        <Text style={[S.strong, { color: colors.reward }]}>{balance}</Text>
      </View>
      <View accessible accessibilityLabel={days == null ? 'Racha no disponible' : `Racha de ${days} días`}
        style={[S.row, { gap: 4 }]}>
        <Image source={indicators.streak} resizeMode="contain" style={{ width: 20, height: 20 }} />
        <Text style={[S.strong, { color: colors.streak }]}>{days ?? '—'}</Text>
      </View>
      {title && <Text accessibilityRole="header" style={[S.heading, { marginLeft: 'auto', flexShrink: 1 }]}>{title}</Text>}
    </View>
  );
}

const tabs = [
  ['Libro', 'LIBRO'], ['Misiones', 'MISIONES'], ['Tienda', 'TIENDA'], ['Perfil', 'PERFIL'],
] as const satisfies readonly (readonly [keyof VisualRoutes, string])[];

export function BottomNav({ active, onSelect }: { active: string; onSelect: (name: keyof VisualRoutes) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderColor: colors.border,
      padding: 4, backgroundColor: colors.navigationBackground }}>
      {tabs.map(([name, label]) => {
        const selected = active === name;
        return (
          <Pressable key={name} accessibilityRole="tab" accessibilityLabel={label} aria-selected={selected} accessibilityState={{ selected }}
            onPress={() => { if (!selected) { void haptic(); onSelect(name); } }}
            style={{ flex: 1, minHeight: 48, borderTopWidth: 2, borderTopColor: selected ? colors.navigationActive : 'transparent', justifyContent: 'center', alignItems: 'center' }}>
            <Image source={tabArtwork[name]} resizeMode="contain" accessible={false}
              style={{ width: 60, height: 44, tintColor: selected ? colors.navigationActive : colors.navigationInactive }} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function VisualPage({ children, title, centered = false, showTabs = true }: {
  children: ReactNode; title: string; centered?: boolean; showTabs?: boolean;
}) {
  const S = useVisualStyles();
  const { mode } = useTheme();
  const [available, setAvailable] = useState(0);
  const [content, setContent] = useState(0);
  return (
    <SafeAreaView style={S.safe} edges={showTabs ? ['top','left','right'] : undefined}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <PuntuaHeader title={title} />
      <ScrollView style={S.flex} scrollEnabled={content > available + 1}
        onLayout={event => setAvailable(event.nativeEvent.layout.height)}
        onContentSizeChange={(_, height) => setContent(height)}
        contentContainerStyle={[S.content, centered && { flexGrow: 1, justifyContent: 'center' }]}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function VisualModal({ title, visible, onClose, children, actions }: {
  title: string; visible: boolean; onClose: () => void; children: ReactNode; actions?: ReactNode;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: colors.overlay }}>
        <View accessibilityViewIsModal style={[S.panel, { width: '100%', maxWidth: 440, padding: 14, backgroundColor: colors.surfaceElevated,
          maxHeight: Math.max(100, height - insets.top - insets.bottom - 32), gap: 10 }]}>
          <Text accessibilityRole="header" style={S.title}>{title}</Text>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>{children}</ScrollView>
          {actions ?? <Action label="Cerrar" onPress={onClose} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
