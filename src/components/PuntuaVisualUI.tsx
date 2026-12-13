import { haptic } from '../utils/haptics';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { fonts, prisma } from '../prisma';
import { useEconomy } from '../context/EconomyProvider';
import { formatSucres } from '../data/shopCatalog';
import type { VisualRoutes } from '../navigation/PuntuaVisualNavigator';

export const C = { ...prisma, panel: '#272333', line: '#51445F', deep: '#21192E' };
export const S = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.obsidian },
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  title: { color: C.crystal, fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  heading: { color: C.violet, fontFamily: fonts.heading, fontSize: 14, lineHeight: 19 },
  body: { color: C.lavender, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  small: { color: C.lavender, fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  strong: { color: C.crystal, fontFamily: fonts.strong, fontSize: 13, lineHeight: 17 },
  panel: { backgroundColor: C.panel, borderRadius: 10, padding: 8, gap: 4 },
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4, backgroundColor: C.violet },
  buttonText: { color: C.obsidian, fontFamily: fonts.strong, fontSize: 12, lineHeight: 16, textAlign: 'center' },
});

export function Action({ label, accessibilityLabel, onPress, disabled = false, secondary = false, expand = false, accent, tactile = true }: {
  label: string; accessibilityLabel?: string; onPress?: () => void; disabled?: boolean; secondary?: boolean; expand?: boolean; accent?: string; tactile?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={() => { if (disabled || !onPress) return; if (tactile) void haptic(); onPress(); }}
      style={({ pressed }) => [S.button, expand && S.flex, accent && { backgroundColor: accent },
        (secondary || disabled) && { backgroundColor: disabled ? C.line : C.deep },
        pressed && { opacity: 0.8 }]}>
      <Text style={[S.buttonText, (secondary || disabled) && { color: C.lavender }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title }: { title: string }) {
  return <Text accessibilityRole="header" style={S.heading}>{title}</Text>;
}

export function Progress({ value, color = C.violet }: { value?: number; color?: string }) {
  const progress = value === undefined ? 0 : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View accessibilityRole={value === undefined ? undefined : 'progressbar'}
      aria-valuenow={value === undefined ? undefined : progress}
      accessibilityValue={value === undefined ? undefined : { min: 0, max: 100, now: progress }}
      style={{ height: 4, borderRadius: 2, backgroundColor: C.line, overflow: 'hidden' }}>
      <View style={{ height: '100%', backgroundColor: color, width: `${progress}%` }} />
    </View>
  );
}

function PuntuaHeader({ title }: { title: string }) {
  const { state, failed } = useEconomy();
  const balance = state ? formatSucres(state.balance) : '—';
  return (
    <View style={[S.row, { paddingHorizontal: 12, paddingVertical: 6, flexWrap: 'wrap' }]}>
      <View accessible accessibilityLabel={state ? `${balance} sucres` : failed ? 'Saldo no disponible' : 'Cargando saldo'}
        style={[S.row, { gap: 5, backgroundColor: C.panel, borderRadius: 10, padding: 5 }]}>
        <View style={{ backgroundColor: C.lime, borderRadius: 10, width: 20, height: 20,
          alignItems: 'center', justifyContent: 'center' }}><Text style={S.buttonText}>S</Text></View>
        <Text style={[S.strong, { color: C.lime }]}>{balance} Sucres</Text>

      </View>
      <Text accessibilityRole="header" style={[S.heading, { marginLeft: 'auto', flexShrink: 1 }]}>{title}</Text>
    </View>
  );
}

const tabs = [
  ['Libro', 'Libros'], ['Misiones', 'Misiones'], ['Tienda', 'Tienda'], ['Perfil', 'Perfil'],
] as const satisfies readonly (readonly [keyof VisualRoutes, string])[];

export function BottomNav({ active, onSelect }: { active: string; onSelect: (name: keyof VisualRoutes) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const wraps = width / fontScale < 270;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderColor: C.line,
      padding: 4, backgroundColor: C.deep }}>
      {tabs.map(([name, label]) => {
        const selected = active === name;
        return (
          <Pressable key={name} accessibilityRole="tab" aria-selected={selected} accessibilityState={{ selected }}
            onPress={() => { if (!selected) { void haptic(); onSelect(name); } }}
            style={{ width: wraps ? '50%' : '25%', minHeight: 44, justifyContent: 'center',
              paddingVertical: 4, paddingHorizontal: 2, borderRadius: 8, backgroundColor: selected ? C.violet : C.deep }}>
            <Text style={[S.buttonText, { color: selected ? C.obsidian : C.lavender }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function VisualPage({ children, title, centered = false, showTabs = true }: {
  children: ReactNode; title: string; centered?: boolean; showTabs?: boolean;
}) {
  const [available, setAvailable] = useState(0);
  const [content, setContent] = useState(0);
  return (
    <SafeAreaView style={S.safe} edges={showTabs ? ['top','left','right'] : undefined}>
      <StatusBar style="light" />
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
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: '#19171FCC' }}>
        <View accessibilityViewIsModal style={[S.panel, { width: '100%', maxWidth: 440, padding: 14,
          maxHeight: Math.max(100, height - insets.top - insets.bottom - 32), gap: 10 }]}>
          <Text accessibilityRole="header" style={S.title}>{title}</Text>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>{children}</ScrollView>
          {actions ?? <Action label="Cerrar" onPress={onClose} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
