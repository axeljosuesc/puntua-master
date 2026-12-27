import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { useMissions } from '../context/MissionProvider';
import { interaction as haptic } from '../utils/interaction';
import { ItemBadge } from '../components/ItemBadge';
import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Action, SucreIcon, Section, VisualModal, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { prismaPalette } from '../theme/colors';
import { chestArtwork, shopArtwork } from '../components/ShopArtwork';
import { useEconomy } from '../context/EconomyProvider';
import { EconomyError } from '../data/economyRepository';
import { chestIds, chests, formatSucres, itemIds, items, weightTotal, type ChestId, type ItemId } from '../data/shopCatalog';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';

type Dialog = { kind: 'info' } | { kind: 'item'; id: ItemId } | { kind: 'confirm'; id: ChestId; balance: number };

function ChestOdds() {
  const S = useVisualStyles();
  const styles = useStyles();
  return (
    <>
      <View style={styles.tableRow}>
        <Text style={[S.strong, styles.itemColumn]}>Ítem</Text>
        {chestIds.map(id => {
          const chest = chests[id];
          return (
            <View key={id} style={styles.chestColumn}>
              <Text style={[S.strong, styles.center]}>{chest.label}</Text>
              <View style={[S.row, { justifyContent: 'center', gap: 2, flexWrap: 'wrap' }]}>
                <SucreIcon /><Text style={S.small}>{formatSucres(chest.price)}</Text>
              </View>
              <Text style={[S.small, styles.center]}>{chest.count} ítems</Text>
            </View>
          );
        })}
      </View>
      {itemIds.map(id => (
        <View key={id} style={styles.tableRow}>
          <Text style={[S.small, styles.itemColumn]}>{items[id].title}</Text>
          {chestIds.map(chest => {
            const weight = chests[chest].weights[id];
            return <Text key={chest} style={[S.small, styles.chestColumn, styles.center]}>
              {weight ? `${String(weight * 100 / weightTotal).replace('.', ',')} %` : 'No disponible'}
            </Text>;
          })}
        </View>
      ))}
    </>
  );
}

export default function TiendaScreen() {
  const S = useVisualStyles();
  const { colors, mode } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const { state, failed, retry, buy, openReward } = useEconomy();
  const [section, setSection] = useState<'catalog' | 'inventory' | 'missions'>('catalog');
  const [selected, setSelected] = useState<ChestId>('common');
  const [dialog, setDialog] = useState<Dialog>();
  const { state: missions, refresh: refreshMissions } = useMissions();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const purchasing = useRef(false);
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= 315;
  const quote = dialog?.kind === 'confirm' ? dialog : undefined;
  const confirmId = quote?.id;
  const chest = confirmId && chests[confirmId];
  const item = dialog?.kind === 'item' ? items[dialog.id] : undefined;

  function openPurchase(id: ChestId) {
    if (!state || purchasing.current) return;
    setError('');
    if (state.balance < chests[id].price) {
      setError('No tienes suficientes Sucres.');
    } else if (state.pending) {
      setError('Retoma la apertura pendiente antes de comprar otro cofre.');
    } else {
      setDialog({ kind: 'confirm', id, balance: state.balance });
    }
  }

  function closeDialog() {
    if (!purchasing.current) {
      setDialog(undefined);
      setError('');
    }
  }

  async function confirm() {
    if (!confirmId || purchasing.current) return;
    purchasing.current = true;
    setBusy(true);
    setError('');
    try {
      const purchased = await buy(confirmId);
      if (purchased.pending?.chest === confirmId) {
        void haptic('correct', purchased.pending.id + ':purchase', 'reward');
      }
      setDialog(undefined);
      navigation.push('AperturaCofre');
    } catch (failure) {
      setError(failure instanceof EconomyError ? failure.message : 'No se pudo guardar la compra. Inténtalo de nuevo.');
    } finally {
      purchasing.current = false;
      setBusy(false);
    }
  }

  async function startReward(id: string) {
    if (purchasing.current) return;
    purchasing.current = true;
    setBusy(true);
    setError('');
    try {
      const opened = await openReward(id);
      if (opened.pending) navigation.push('AperturaCofre');
      void refreshMissions();
    } catch {
      setError('No se pudo abrir el cofre de misión. Revisa la apertura pendiente o vuelve a intentarlo.');
      retry();
    } finally {
      purchasing.current = false;
      setBusy(false);
    }
  }

  return (
    <VisualPage title="Tienda">
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={[S.title, styles.heroTitle]}>Tienda de Nebou</Text>
        <Image source={shopArtwork.nebou} resizeMode="contain" accessibilityLabel="Nebou en la tienda"
          accessible style={[styles.heroArt, height < 780 && { height: 120 }]} />
      </View>
      <View style={styles.selector}>
        <Action label="Cofres" expand selected={section === 'catalog'} onPress={() => setSection('catalog')} />
        <Action label="Comodines" expand selected={section === 'inventory'} onPress={() => setSection('inventory')} />
        {!!missions?.chests.length && (
          <Action label="De misiones" expand selected={section === 'missions'} onPress={() => setSection('missions')} />
        )}
      </View>
      {state?.pending && <Action label="Retomar apertura" secondary
        onPress={() => navigation.push('AperturaCofre')} />}
      {!state && !failed && <Text accessibilityLiveRegion="polite" style={S.body}>Consultando saldo e inventario…</Text>}
      {failed && <>
        <Text accessibilityRole="alert" style={S.body}>No se pudo cargar tu saldo.</Text>
        <Action label="Reintentar" onPress={retry} />
      </>}
      {!!error && dialog?.kind !== 'confirm' && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}
      {section === 'catalog' && (
        <View style={styles.section}>
          <View style={styles.selector}>
            {chestIds.map(id => (
              <Action key={id} label={chests[id].label} expand selected={selected === id}
                onPress={() => { setSelected(id); setError(''); }} />
            ))}
          </View>
          <View style={[S.panel, styles.chestCard, wide && S.row,
            { backgroundColor: chestSurfaces[mode][selected], borderLeftColor: chests[selected].color }]}>
            <Image source={chestArtwork[selected].closed} resizeMode="contain" accessible={false}
              style={[styles.chestImage, wide && styles.wideChestImage, height < 780 && { height: 148 }]} />
            <View style={[styles.details, wide && S.flex]}>
              <Text style={S.small}>{chests[selected].label} · {chests[selected].count} ítems</Text>
              <Text style={S.heading}>{chests[selected].title}</Text>
              <Action coin label={formatSucres(chests[selected].price)}
                accessibilityLabel={`Comprar ${chests[selected].title} por ${chests[selected].price} Sucres`}
                disabled={!state || busy} onPress={() => openPurchase(selected)} />
            </View>
          </View>
          <Action label="Probabilidades" accessibilityLabel="Ver contenido y probabilidades de los cofres" secondary
            onPress={() => { setError(''); setDialog({ kind: 'info' }); }} />
        </View>
      )}
      {section === 'missions' && !!missions?.chests.length && <View style={styles.section}>
        <Section title="Cofres de misiones" />
        {chestIds.map(id => {
          const entries = missions.chests.filter(entry => entry.chest === id);
          return entries.length > 0 && <View key={id} style={[S.panel, S.row]}>
            <Image source={chestArtwork[id].closed} resizeMode="contain" accessible={false} style={{ width: 38, height: 44 }} />
            <Text style={[S.body, S.flex]}>{chests[id].title} · {entries.length}</Text>
            <Action label="Abrir" disabled={busy || !state || !!state.pending}
              onPress={() => void startReward(entries[0].id)} />
          </View>;
        })}
        {missions.chests.some(entry => entry.chest === 'legend') && <Text style={S.body}>
          Cofre Leyenda obtenido ({missions.chests.filter(entry => entry.chest === 'legend').length}) · Próximamente disponible para abrir.
        </Text>}
      </View>}
      {section === 'inventory' && <View style={styles.section}>
        <Section title="Tus comodines" />
        <View style={styles.inventory}>
          {itemIds.map(id => (
            <Pressable key={id} accessibilityRole="button" disabled={!state || busy}
              accessibilityState={{ disabled: !state || busy }}
              accessibilityLabel={`${items[id].title}, ${state?.inventory[id] ?? 'cantidad sin cargar'}`}
              onPress={() => { void haptic(); setDialog({ kind: 'item', id }); }}
              style={({ pressed }) => [S.panel, styles.inventoryCell, pressed && { backgroundColor: colors.surfaceSecondary }]}>
              <ItemBadge item={id} />
              <Text style={[S.small, styles.center]}>{items[id].short}</Text>
              <Text style={S.strong}>{state?.inventory[id] ?? '—'}</Text>
            </Pressable>
          ))}
        </View>
      </View>}

      <VisualModal title="Contenido de los cofres" visible={dialog?.kind === 'info'} onClose={closeDialog}>
        <ChestOdds />
      </VisualModal>

      {item && dialog?.kind === 'item' && (
        <VisualModal title={item.title} visible onClose={closeDialog}>
          <ItemBadge item={dialog.id} />
          <Text style={S.strong}>{item.rarity}</Text>
          <Text style={S.body}>{item.description}</Text>
        </VisualModal>
      )}

      {chest && quote && (
        <VisualModal title={`¿Comprar ${chest.title.toLowerCase()}?`} visible onClose={closeDialog}
          actions={<View style={S.row}>
            <Action label="CANCELAR" secondary expand disabled={busy} onPress={closeDialog} />
            <Action label={busy ? 'GUARDANDO…' : 'COMPRAR'} expand
              disabled={busy} tactile={false} onPress={() => void confirm()} />
          </View>}>
          <Image source={chestArtwork[quote.id].closed} resizeMode="contain" accessible={false}
            style={{ width: '100%', height: 90 }} />
          <Text style={S.body}>Recompensas: {chest.count} ítems</Text>
          
          <View style={S.row}><SucreIcon /><Text style={S.body}>Precio: {formatSucres(chest.price)} Sucres</Text></View>
   
          {!!error && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}
        </VisualModal>
      )}
    </VisualPage>
  );
}

const chestSurfaces = {
  light: { common: '#EEEAF1', special: '#E5ECF9', superior: '#F3E7F6' },
  dark: { common: '#302B38', special: '#28354D', superior: '#422D48' },
} as const;

const useStyles = themedStyles(colors => StyleSheet.create({
  center: { textAlign: 'center' },
  hero: { alignItems: 'center', gap: 8, backgroundColor: prismaPalette.obsidian,
    borderRadius: 24, padding: 14 },
  heroTitle: { color: prismaPalette.crystal, textAlign: 'center' },
  heroArt: { width: '100%', height: 152 },
  section: { gap: 8 },
  selector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  details: { gap: 8 },
  chestCard: { borderLeftWidth: 4, borderRadius: 24, gap: 12 },
  chestImage: { width: '100%', height: 172 },
  wideChestImage: { width: '48%', height: 184 },
  inventory: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inventoryCell: { flexGrow: 1, flexBasis: '28%', minWidth: 76, minHeight: 76,
    alignItems: 'center', justifyContent: 'center', padding: 8 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderColor: colors.border },
  itemColumn: { flex: 1.45, minWidth: 0 },
  chestColumn: { flex: 1, minWidth: 0, paddingHorizontal: 1 },
}));
