import { sound } from '../utils/sounds';
import { interaction } from '../utils/interaction';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { ItemBadge } from '../components/ItemBadge';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Action, Progress, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { chestArtwork } from '../components/ShopArtwork';
import { useEconomy } from '../context/EconomyProvider';
import { emptyInventory, type Opening } from '../data/economyRepository';
import { chests, itemIds, items } from '../data/shopCatalog';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';

function ChestOpening({ opening, onLeave, onFinish }: {
  opening: Opening; onLeave: () => void; onFinish: () => Promise<void>;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const styles = useStyles();
  const [index, setIndex] = useState(0);
  const [summary, setSummary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reduceMotion, setReduceMotion] = useState(true);
  const [opacity] = useState(() => new Animated.Value(1));
  const finishing = useRef(false);
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const count = opening.rewards.length;
  useEffect(() => { void sound('chest', opening.id + ':open'); }, [opening.id]);
  const product = chests[opening.chest];
  const reward = items[opening.rewards[index]];
  const artHeight = Math.max(80, Math.min(210, (height - top - bottom) * 0.26));

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; listener.remove(); };
  }, []);

  useEffect(() => {
    opacity.setValue(reduceMotion ? 1 : 0.3);
    if (reduceMotion) return;
    const animation = Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [index, opacity, reduceMotion, summary]);

  async function closeOpening() {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    try {
      await onFinish();
    } catch {
      setError('No se pudo cerrar la apertura guardada. Inténtalo de nuevo.');
    } finally {
      finishing.current = false;
      setBusy(false);
    }
  }

  if (summary) {
    const totals = emptyInventory();
    for (const id of opening.rewards) totals[id] += 1;
    return (
      <VisualPage title="Cofres" centered showTabs={false} showHeader={false}>
        <Text accessibilityRole="header" style={[S.title, styles.title]}>¡COFRE ABIERTO!</Text>
        <Text style={[S.body, styles.center]}>Has obtenido {count} nuevos ítems.</Text>
        <Image source={chestArtwork[opening.chest].open} resizeMode="contain" accessible={false}
          style={{ width: '100%', height: Math.min(artHeight, 112) }} />
        <Animated.View style={{ opacity, gap: 5 }}>
          {itemIds.filter(id => totals[id] > 0).map(id => (
            <View key={id} style={[S.panel, S.row]}>
              <ItemBadge item={id} />
              <Text style={[S.strong, S.flex]}>{items[id].title}</Text>
              <Text style={[S.strong, { color: colors.reward }]}>×{totals[id]}</Text>
            </View>
          ))}
        </Animated.View>
        {!!error && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}
        <Action tactile={false} label={busy ? 'GUARDANDO…' : 'VOLVER A LA TIENDA'} disabled={busy}
          onPress={() => void closeOpening()} />
      </VisualPage>
    );
  }

  return (
    <VisualPage title="Cofres" centered showTabs={false} showHeader={false}>
      <Text accessibilityRole="header" style={[S.title, styles.title]}>{product.title.toUpperCase()}</Text>
      <Text accessibilityLiveRegion="polite" style={[S.body, styles.center]}>Recompensa {index + 1} de {count}</Text>
      <Progress value={100 * (index + 1) / count} color={product.color} />
      <Image source={chestArtwork[opening.chest].open} resizeMode="contain" accessibilityLabel="Cofre abierto" accessible
        style={{ width: '100%', height: artHeight }} />
      <Animated.View style={[S.panel, { opacity, alignItems: 'center' }]}>
        <ItemBadge item={opening.rewards[index]} />
        <Text style={[S.heading, styles.center]}>{reward.title}</Text>
  
        <Text style={[S.body, styles.center]}>{reward.description}</Text>
      </Animated.View>
      <Action tactile={false} label={index === count - 1 ? 'VER RESUMEN' : 'SIGUIENTE RECOMPENSA'}
        onPress={() => {
          if (index === count - 1) {
            void sound('chest', opening.id + ':summary');
            setSummary(true);
          } else {
            void interaction('tap', opening.id + ':reward:' + (index + 1), 'chest');
            setIndex(index + 1);
          }
        }} />
    </VisualPage>
  );
}

export default function AperturaCofreScreen({ navigation }: NativeStackScreenProps<VisualStackRoutes, 'AperturaCofre'>) {
  const S = useVisualStyles();
  const styles = useStyles();
  const { state, finish } = useEconomy();
  const opening = state?.pending;
  if (!opening) {
    return (
      <VisualPage title="Cofres" centered showTabs={false} showHeader={false}>
        <Text style={[S.body, styles.center]}>No hay una apertura pendiente.</Text>
        <Action tactile={false} label="VOLVER A LA TIENDA" onPress={() => navigation.goBack()} />
      </VisualPage>
    );
  }
  return <ChestOpening key={opening.id} opening={opening} onLeave={() => navigation.goBack()}
    onFinish={async () => { await finish(opening.id); navigation.goBack(); }} />;
}

const useStyles = themedStyles(colors => StyleSheet.create({
  center: { textAlign: 'center' },
  title: { color: colors.reward, textAlign: 'center' },
}));
