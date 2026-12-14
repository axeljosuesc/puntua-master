import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { useMissions } from '../context/MissionProvider';
import { haptic } from '../utils/haptics';
import { ItemBadge } from '../components/ItemBadge';
import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Action, Section, VisualModal, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { shopArtwork } from '../components/ShopArtwork';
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
              <Text style={[S.small, styles.center]}>{chest.price} Sucres</Text>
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
      <Text style={S.small}></Text>
    </>
  );
}

export default function TiendaScreen() {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const { state, failed, retry, buy, openReward } = useEconomy();
  const [dialog, setDialog] = useState<Dialog>();
  const { state: missions, refresh: refreshMissions } = useMissions();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const purchasing = useRef(false);
  const { height, width, fontScale } = useWindowDimensions();
  const { top, bottom, left, right } = useSafeAreaInsets();
  const usableWidth = Math.min(width - left - right, 660);
  const reflow = usableWidth / Math.max(1, fontScale) < 278;
  const heroHeight = Math.max(88, Math.min(208, usableWidth * 0.53, height - top - bottom - 452));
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
        void haptic('correct', purchased.pending.id + ':purchase');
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
      <Text accessibilityRole="header" style={[S.title, styles.heroTitle]}>LA TIENDA DE NEBOU</Text>
      <Image source={shopArtwork.nebou} resizeMode="contain" accessibilityLabel="Nebou en la tienda"
        accessible style={{ width: '100%', height: heroHeight }} />
      <View style={styles.section}>
        <View style={S.row}>
          <Section title="Cofres" />
          <Action label="i" accessibilityLabel="Información de los cofres" secondary
            onPress={() => { setError(''); setDialog({ kind: 'info' }); }} />
        </View>
        <View style={[styles.cardRow, reflow && styles.wrapped]}>
          {chestIds.map(id => {
            const product = chests[id];
            return (
              <View key={id} style={[S.panel, styles.chestCard, { borderTopColor: product.color },
                reflow && styles.fullCard]}>
                <Text style={[S.strong, styles.cardTitle, { color: product.color }]}>{product.title}</Text>
                <Image source={shopArtwork.closed} resizeMode="contain" accessible={false} style={styles.chestImage} />
                <Text style={[S.small, styles.center]}>{product.count} ítems</Text>
                <Action label={`Ⓢ ${product.price}`} accessibilityLabel={`Comprar ${product.title} por ${product.price} Sucres`}
                  disabled={!state || busy} onPress={() => openPurchase(id)} />
              </View>
            );
          })}
        </View>
        {state?.pending && <Action label="Retomar apertura" secondary
          onPress={() => navigation.push('AperturaCofre')} />}
      </View>
      {!!missions?.chests.length && <View style={styles.section}>
        <Section title="Cofres de misiones" />
        {chestIds.map(id => {
          const entries = missions.chests.filter(entry => entry.chest === id);
          return entries.length > 0 && <View key={id} style={[S.panel, S.row]}>
            <Text style={[S.body, S.flex]}>{chests[id].title} · {entries.length}</Text>
            <Action label="Abrir" disabled={busy || !state || !!state.pending}
              onPress={() => void startReward(entries[0].id)} />
          </View>;
        })}
        {missions.chests.some(entry => entry.chest === 'legend') && <Text style={S.body}>
          Cofre Leyenda obtenido ({missions.chests.filter(entry => entry.chest === 'legend').length}) · Próximamente disponible para abrir.
        </Text>}
      </View>}
      <View style={styles.section}>
        <Section title="Tus ítems" />
        <View style={[styles.cardRow, reflow && styles.wrapped]}>
          {itemIds.map(id => (
            <Pressable key={id} accessibilityRole="button" disabled={!state || busy}
              accessibilityLabel={`${items[id].title}, ${state?.inventory[id] ?? 'cantidad sin cargar'}`}
              onPress={() => { void haptic(); setDialog({ kind: 'item', id }); }}
              style={[S.panel, styles.inventoryCell, reflow && styles.wideCell]}>
              <ItemBadge item={id} />
              <Text style={[S.small, styles.center]}>{items[id].short}</Text>
              <Text style={S.strong}>{state?.inventory[id] ?? '—'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {failed && <><Text accessibilityRole="alert" style={S.body}>No se pudo cargar tu saldo.</Text>
        <Action label="Reintentar" onPress={retry} /></>}
      {!!error && dialog?.kind !== 'confirm' && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}

      <VisualModal title="Contenido de los cofres" visible={dialog?.kind === 'info'} onClose={closeDialog}>
        <ChestOdds />
      </VisualModal>
      <VisualModal title={item?.title ?? 'Ítem'} visible={dialog?.kind === 'item'} onClose={closeDialog}>
        {item && dialog?.kind === 'item' && (
          <>
            <ItemBadge item={dialog.id} />
            <Text style={S.body}>Rareza: {item.rarity} · Disponible: {state?.inventory[dialog.id]}</Text>
            <Text style={S.body}>{item.description}</Text>
          </>
        )}
      </VisualModal>
      {chest && quote && (
        <VisualModal title={`¿Comprar ${chest.title.toLowerCase()}?`} visible onClose={closeDialog}
          actions={<View style={S.row}>
            <Action label="CANCELAR" secondary expand disabled={busy} onPress={closeDialog} />
            <Action label={busy ? 'GUARDANDO…' : 'COMPRAR'} expand
              disabled={busy} tactile={false} onPress={() => void confirm()} />
          </View>}>
          <Image source={shopArtwork.closed} resizeMode="contain" accessible={false}
            style={{ width: '100%', height: 90 }} />
          <Text style={S.body}>Recompensas: {chest.count} ítems</Text>
          <Text style={S.body}>Saldo actual: {formatSucres(quote.balance)} Sucres</Text>
          <Text style={S.body}>Precio: {chest.price} Sucres</Text>
          <Text style={[S.strong, { color: colors.reward }]}>
            Saldo restante: {formatSucres(quote.balance - chest.price)} Sucres
          </Text>
          {!!error && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}
        </VisualModal>
      )}
    </VisualPage>
  );
}

const useStyles = themedStyles(colors => StyleSheet.create({
  center: { textAlign: 'center' },
  heroTitle: { textAlign: 'center', color: colors.reward },
  section: { gap: 5 },
  cardRow: { flexDirection: 'row', alignItems: 'stretch', gap: 5 },
  wrapped: { flexWrap: 'wrap' },
  fullCard: { flexBasis: '100%' },
  wideCell: { flexBasis: '30%' },
  chestCard: { flex: 1, minWidth: 0, padding: 5, borderTopWidth: 2 },
  cardTitle: { flexGrow: 1, textAlign: 'center' },
  chestImage: { width: '100%', height: 55 },
  inventoryCell: { flex: 1, minWidth: 0, minHeight: 54, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 2, paddingVertical: 5, gap: 2 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderColor: colors.border },
  itemColumn: { flex: 1.45, minWidth: 0 },
  chestColumn: { flex: 1, minWidth: 0, paddingHorizontal: 1 },
}));
