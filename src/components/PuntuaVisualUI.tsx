import { useAuth } from '../auth/AuthProvider';
import { SessionExitContext, SettingsOptions } from './AppearanceSelector';
import { logo } from './PrismaArtwork';
import { missionRewardLabel, type MissionReward } from '../data/missions';
import { chestArtwork, indicators, settingsArtwork, tabArtwork } from './GameArtwork';
import { useMissions } from '../context/MissionProvider';
import { type ThemeColors } from '../theme/colors';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';
import { useContext, useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { fonts } from '../prisma';
import { useEconomy } from '../context/EconomyProvider';
import { formatSucres } from '../data/shopCatalog';
import type { VisualRoutes } from '../navigation/PuntuaVisualNavigator';

export const createVisualStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  title: { color: colors.textPrimary, fontFamily: fonts.heading, fontSize: 30, lineHeight: 38, letterSpacing: -0.8 },
  heading: { color: colors.accentText, fontFamily: fonts.heading, fontSize: 19, lineHeight: 26 },
  body: { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  small: { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  strong: { color: colors.textPrimary, fontFamily: fonts.strong, fontSize: 15, lineHeight: 21 },
  panel: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 14, gap: 8 },
  button: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.primary },
  buttonText: { color: colors.primaryText, fontFamily: fonts.strong, fontSize: 14, lineHeight: 20, textAlign: 'center' },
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
      style={{ height: 7, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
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
  const { session } = useAuth();
  const exit = useContext(SessionExitContext);
  const [settings, setSettings] = useState<'menu' | 'exit'>();
  const { width, fontScale } = useWindowDimensions();
  const balance = state ? formatSucres(state.balance) : '—';
  const days = missions?.streak.current;
  const compact = width / fontScale < 370 || balance.length + String(days ?? '—').length > 8;
  const size = compact ? 28 : 32;
  const number = { fontFamily: fonts.heading, fontSize: compact ? 18 : 20, lineHeight: 26 };
  const close = () => setSettings(undefined);
  const confirming = settings === 'exit';
  return (
    <View style={[S.row, { paddingLeft: compact ? 8 : 12, paddingRight: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: colors.border, gap: compact ? 5 : 10, flexWrap: 'wrap' }]}>
      <Image source={logo} resizeMode="contain" accessible accessibilityLabel={title ? 'Puntúa, ' + title : 'Puntúa'}
        style={{ flexBasis: 58, flexGrow: 1, maxWidth: 108, height: 36, marginRight: 'auto', borderRadius: 6 }} />
      <View accessible accessibilityLabel={state ? `${balance} sucres` : failed ? 'Saldo no disponible' : 'Cargando saldo'}
        style={[S.row, { gap: 4 }]}>
        <Image source={indicators.sucre} resizeMode="contain" accessible={false} style={{ width: size, height: size }} />
        <Text style={[number, { color: colors.reward }]}>{balance}</Text>
      </View>
      <View accessible accessibilityLabel={days == null ? 'Racha no disponible' : `Racha de ${days} días`}
        style={[S.row, { gap: 4 }]}>
        <Image source={indicators.streak} resizeMode="contain" accessible={false} style={{ width: size, height: size }} />
        <Text style={[number, { color: colors.streak }]}>{days ?? '—'}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Configuración"
        onPress={() => { void haptic('selection'); setSettings('menu'); }}
        style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
          borderRadius: 22, overflow: 'hidden', backgroundColor: pressed ? colors.surfaceSecondary : 'transparent' })}>
        {/* El engranaje ocupa aproximadamente un tercio del ancho del PNG. */}
        <Image source={settingsArtwork} resizeMode="contain" accessible={false} pointerEvents="none"
          style={{ width: size * 3, height: size * 2 }} />
      </Pressable>
      {settings && exit && <VisualModal visible sheet
        title={confirming ? (session ? '¿Cerrar sesión?' : '¿Salir del modo invitado?') : 'Configuración'}
        onClose={confirming ? () => setSettings('menu') : close}
        actions={confirming ? <View style={S.row}>
          <Action secondary expand label="Cancelar" onPress={() => setSettings('menu')} />
          <Action expand label={session ? 'Cerrar sesión' : 'Salir'} onPress={() => { close(); exit(); }} />
        </View> : undefined}>
        {confirming ? <Text style={S.body}>Volverás a la pantalla de acceso.</Text>
          : <SettingsOptions email={session ? session.user.email || 'Cuenta de estudiante' : undefined}
              onConfirmExit={() => setSettings('exit')} />}
      </VisualModal>}
    </View>
  );
}

const tabs = [
  ['Libro', 'Libros'], ['Misiones', 'Misiones'], ['Tienda', 'Tienda'], ['Perfil', 'Perfil'],// NAVEGADORES
] as const satisfies readonly (readonly [keyof VisualRoutes, string])[];

export function BottomNav({ active, onSelect }: { active: string; onSelect: (name: keyof VisualRoutes) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderColor: colors.border,
      paddingHorizontal: 8, paddingVertical: 4, gap: 4, backgroundColor: colors.navigationBackground }}>
      {tabs.map(([name, label]) => {
        const selected = active === name;
        return (
          <Pressable key={name} accessibilityRole="tab" accessibilityLabel={label} aria-selected={selected} accessibilityState={{ selected }}
            onPress={() => { if (!selected) { void haptic('tap', undefined, 'navigation'); onSelect(name); } }}
            style={({ pressed }) => ({ flex: 1, minWidth: 48, minHeight: 54, paddingVertical: 3, borderRadius: 14,
              backgroundColor: selected ? colors.navigationActive : pressed ? colors.surfaceSecondary : 'transparent',
              justifyContent: 'center', alignItems: 'center' })}>
            <Image source={tabArtwork[name]} resizeMode="contain" accessible={false}
              style={{ width: 44, height: 34, tintColor: selected ? colors.navigationActiveText : colors.navigationInactive }} />
            <Text style={{ fontFamily: fonts.strong, fontSize: 11, textAlign: 'center',
              color: selected ? colors.navigationActiveText : colors.navigationInactive }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function VisualPage({ children, title, centered = false, showTabs = true, showHeader = true }: {
  children: ReactNode; title: string; centered?: boolean; showTabs?: boolean; showHeader?: boolean;
}) {
  const S = useVisualStyles();
  const { mode } = useTheme();
  const { height } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  const [content, setContent] = useState(0);
  return (
    <SafeAreaView style={S.safe} edges={showTabs ? ['top','left','right'] : undefined}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {showHeader && <PuntuaHeader title={title} />}
      <ScrollView style={S.flex} scrollEnabled={content > available + 1}
        onLayout={event => setAvailable(event.nativeEvent.layout.height)}
        onContentSizeChange={(_, height) => setContent(height)}
        contentContainerStyle={[S.content, height < 780 && { gap: 10, paddingTop: 10, paddingBottom: 12 }, centered && { flexGrow: 1, justifyContent: 'center' }]}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function VisualModal({ sheet, title, visible, onClose, children, actions }: {
  sheet?: boolean; title: string; visible: boolean; onClose: () => void; children: ReactNode; actions?: ReactNode;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, justifyContent: sheet ? 'flex-end' : 'center', alignItems: 'center', padding: 16, backgroundColor: colors.overlay }}>
        {sheet && <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />}
        <View accessibilityViewIsModal style={[S.panel, { width: '100%', maxWidth: 440, padding: 14, borderRadius: sheet ? 20 : 10, backgroundColor: colors.surfaceElevated,
          maxHeight: Math.max(100, height - insets.top - insets.bottom - 32), gap: 10 }]}>
          <Text accessibilityRole="header" style={S.title}>{title}</Text>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>{children}</ScrollView>
          {actions ?? <Action label="Cerrar" onPress={onClose} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
