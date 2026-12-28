import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { Action, RewardLabel, Progress, Section, VisualModal, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { useAuth } from '../auth/AuthProvider';
import { useMissions } from '../context/MissionProvider';
import { type ActiveMission, type claimMissionReward } from '../data/missions';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';
import { ItemBadge } from '../components/ItemBadge';
import { chestArtwork, indicators, missionBanner, quizArtwork } from '../components/GameArtwork';
import { nebou } from '../components/PrismaArtwork';
import { useEconomy } from '../context/EconomyProvider';
import { interaction as haptic } from '../utils/interaction';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { prismaPalette } from '../theme/colors';
import { components } from '../data/diagnosticComponents';

const periodStyle = {
  daily: { light: '#EAE1FA', dark: '#382A50', accent: prismaPalette.violet },
  weekly: { light: '#F4E6CB', dark: '#423522', accent: '#F4C95D' },
  special: { light: '#EAF1D4', dark: '#303B25', accent: prismaPalette.lime },
} as const;

const groups = [
  { id: 'daily', title: 'Diarias' },
  { id: 'weekly', title: 'Semanales' },
  { id: 'special', title: 'Especial' },
] as const;

function Countdown({ ends, server, syncedAt }: {
  ends: string; server: string; syncedAt: number;
}) {
  const S = useVisualStyles();
  const [now, setNow] = useState(() => performance.now());
  const focused = useIsFocused();
  const remaining = Date.parse(ends) - Date.parse(server) - Math.max(0, now - syncedAt);
  useEffect(() => {
    if (!focused) return;
    const timer = setTimeout(() => setNow(performance.now()), 30_000);
    return () => clearTimeout(timer);
  }, [focused, now]);
  if (remaining <= 0) return <Text style={S.small}>Actualizando periodo…</Text>;
  const minutes = Math.ceil(remaining / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return <Text style={S.small}>Renovación en {days > 0 ? days + ' d ' : ''}{String(hours).padStart(2, '0')} h {String(minutes % 60).padStart(2, '0')} min</Text>;
}

function missionImage(mission: ActiveMission) {
  switch (mission.metric) {
    case 'subject': {
      // The mission payload exposes the subject only in the Spanish title.
      const subject = components.find(c => mission.title.toLowerCase().includes(c.label.toLowerCase()));
      return subject ? quizArtwork[subject.id].neutral : nebou.learning;
    }
    case 'streak': return indicators.streak;
    case 'correct':
    case 'best':
    case 'grade': return nebou.celebrating;
    case 'mode':
    case 'quizzes':
    case 'clean':
    case 'balance': return nebou.learning;
    default: return chestArtwork.mission[mission.claimedAt ? 'open' : 'closed'];
  }
}

function MissionRow({ mission, claiming, onClaim }: {
  mission: ActiveMission; claiming?: string; onClaim: (id: string) => void;
}) {
  const S = useVisualStyles();
  const styles = useStyles();
  const { colors, mode } = useTheme();
  const palette = periodStyle[mission.kind];
  const compact = mission.kind !== 'special';
  const claimed = !!mission.claimedAt;
  const status = claimed ? 'Reclamada' : mission.claimable ? 'Lista para reclamar'
    : mission.completed ? 'Completada' : mission.progress > 0 ? 'En progreso' : 'Pendiente';
  const stateGoal = ['promotion', 'specialty', 'general'].includes(mission.metric);
  const percent = mission.goal > 0 ? Math.min(100, Math.max(0, Math.round(100 * mission.progress / mission.goal))) : 0;

  return (
    <View style={[S.panel, styles.missionCard, compact && styles.compactCard]}>
      <View style={[styles.cardTop, compact && styles.compactTop]}>
        <View style={[styles.illustration, compact && styles.compactIllustration, { backgroundColor: palette[mode] }]}>
          <Image source={missionImage(mission)} resizeMode="contain" accessible={false} style={[styles.cardArt, compact && styles.compactArt]} />
        </View>
        <View style={[S.flex, styles.cardCopy]}>
          <Text style={[S.small, styles.status, {
            backgroundColor: mission.completed || claimed ? colors.successSurface : colors.surfaceSecondary,
            color: mission.completed || claimed ? colors.success : colors.textSecondary,
          }]}>{status}</Text>
          <Text accessibilityRole="header" style={compact ? S.strong : S.heading}>{mission.title}</Text>
        </View>
      </View>
      {stateGoal
        ? <Text style={S.small}>{mission.completed ? 'Objetivo cumplido' : 'Objetivo pendiente'}</Text>
        : <View style={[styles.progressBlock, compact && styles.compactProgress]}>
            <View style={styles.progressLabels}>
              <Text style={S.small}>{mission.progress} de {mission.goal}</Text>
              <Text style={S.strong}>{percent}%</Text>
            </View>
            <Progress value={percent} color={mode === 'dark' ? palette.accent : colors.focus} />
          </View>}
      {mission.metric === 'balance' && <View style={styles.componentList}>
        {components.map(c => <View key={c.id} style={styles.progressLabels}>
          <Text style={[S.small, S.flex]}>{c.label}</Text>
          <Text style={S.small}>{mission.components[c.id] ?? 0}/{mission.goal}</Text>
        </View>)}
      </View>}
      <View style={[styles.reward, compact && styles.compactReward, { backgroundColor: palette[mode] }]}>
        <RewardLabel reward={mission.reward} card claimed={claimed} />
      </View>
      {mission.claimable && <Action label={claiming === mission.id ? 'Reclamando…' : 'Reclamar recompensa'}
        accessibilityLabel={claiming === mission.id ? 'Reclamando recompensa' : `Reclamar recompensa de ${mission.title}`}
        disabled={!!claiming} tactile={false} onPress={() => onClaim(mission.id)} />}
    </View>
  );
}

export default function MisionesScreen() {
  const S = useVisualStyles();
  const styles = useStyles();
  const { mode } = useTheme();
  const account = useAuth().session?.user.id;
  const { state, syncedAt, failed, refresh, claim } = useMissions();
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const economy = useEconomy();
  const busy = useRef(false);
  const [claiming, setClaiming] = useState<string>();
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof claimMissionReward>>>();
  const [opening, setOpening] = useState(false);
  const [period, setPeriod] = useState<(typeof groups)[number]['id'] | 'pending'>('daily');
  const list = period === 'pending' ? state?.pendingRewards ?? [] : state?.missions.filter(m => m.kind === period) ?? [];
  const selectedPeriod = period === 'pending' && !list.length ? 'daily' : period;
  const activeGroup = groups.find(entry => entry.id === selectedPeriod);
  const visibleMissions = selectedPeriod === period ? list : state?.missions.filter(m => m.kind === selectedPeriod) ?? [];

  async function claimReward(id: string) {
    if (busy.current) return;
    busy.current = true;
    setClaiming(id);
    setMessage('');
    try {
      const confirmed = await claim(id);
      setReceipt(confirmed);
      void haptic('correct', confirmed.transaction + ':claim', 'mission');
    } catch {
      setMessage('No se pudo confirmar la reclamación. Puedes reintentar.');
    } finally {
      busy.current = false;
      setClaiming(undefined);
    }
  }

  async function openReward() {
    const id = receipt?.chests[0];
    if (!id || busy.current) return;
    busy.current = true;
    setOpening(true);
    setMessage('');
    try {
      const wallet = await economy.openReward(id);
      if (!wallet.pending) throw new Error('Apertura no disponible');
      setReceipt(undefined);
      navigation.push('AperturaCofre');
      void refresh();
    } catch {
      economy.retry();
      setMessage('No se pudo iniciar la apertura. Revisa los cofres pendientes en Tienda.');
    } finally {
      busy.current = false;
      setOpening(false);
    }
  }

  const reload = useCallback(() => { void refresh(); }, [refresh]);
  useFocusEffect(useCallback(() => {
    if (account) reload();
  }, [account, reload]));
  return (
    <VisualPage title="Misiones">
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={[S.title, styles.heroTitle]}>MISIONES</Text>
        <Image source={missionBanner} resizeMode="contain" accessible={false} style={styles.heroArt} />
      </View>
      {!!message && <Text accessibilityRole="alert" style={S.body}>{message}</Text>}
      {account && !state && !failed && <Text style={S.body}>Consultando misiones…</Text>}
      {failed && <><Text accessibilityRole="alert" style={S.body}>No se pudieron actualizar tus misiones.</Text>
        <Action label="Reintentar" onPress={reload} /></>}
      {(state || !account) && (
        <View style={styles.selector}>
          {groups.map(entry => (
            <Action key={entry.id} label={entry.title} expand selected={selectedPeriod === entry.id}
              onPress={() => setPeriod(entry.id)} />
          ))}
          {!!state?.pendingRewards?.length && (
            <Action label="Pendientes" expand selected={selectedPeriod === 'pending'}
              onPress={() => setPeriod('pending')} />
          )}
        </View>
      )}
      {!account && !state && activeGroup && <View style={S.panel}>
        <Section title={activeGroup.title} />
        <Text style={S.body}>Las misiones, rachas y recompensas se guardan en tu cuenta.</Text>
      </View>}
      {state && <View style={styles.group}>
        {(selectedPeriod !== 'special' || !!state.specialRemaining) && <View style={[styles.groupHeading, {
          backgroundColor: periodStyle[activeGroup?.id ?? 'special'][mode],
        }]}>
          {selectedPeriod === 'pending' && <Text style={S.small}>{visibleMissions.length} por reclamar</Text>}
          {selectedPeriod === 'special' && !!state.specialRemaining && (
            <Text style={S.small}>Completa la misión para desbloquear la siguiente misión especial.</Text>
          )}
          {(selectedPeriod === 'daily' || selectedPeriod === 'weekly') && (
            <Countdown ends={selectedPeriod === 'daily' ? state.dailyEnds : state.weeklyEnds}
              server={state.serverTime} syncedAt={syncedAt} />
          )}
        </View>}
        {visibleMissions.map(mission => (
          <MissionRow key={mission.id} mission={mission} claiming={claiming} onClaim={id => void claimReward(id)} />
        ))}
        {!visibleMissions.length && <Text style={S.small}>
          {selectedPeriod === 'special' && state.specialRemaining === 0
            ? 'Completaste todas las misiones especiales.' : 'Por ahora no hay misiones disponibles.'}
        </Text>}
      </View>}
      {receipt && <VisualModal title="¡Recompensa obtenida!" visible onClose={() => { if (!opening) setReceipt(undefined); }}
        actions={<View style={{ gap: 6 }}>
          {!!receipt.chests.length && <Action tactile={false} label={opening ? 'ABRIENDO…' : 'ABRIR COFRE'}
            disabled={opening || !economy.state || !!economy.state.pending} onPress={() => void openReward()} />}
          <Action label={receipt.chests.length ? 'Dejar para después' : 'Cerrar'} secondary disabled={opening}
            onPress={() => setReceipt(undefined)} />
        </View>}>
        {receipt.reward.type === 'item' && <ItemBadge item={receipt.reward.item} />}
        {receipt.reward.type === 'chest' && receipt.reward.item !== 'legend'
          && <Image source={chestArtwork[receipt.reward.item].closed} resizeMode="contain" style={{ height: 96, width: 120, alignSelf: 'center' }} />}
        <RewardLabel reward={receipt.reward} />
        {receipt.reward.type === 'chest' && receipt.reward.item === 'legend'
          && <Text style={S.body}>Próximamente disponible para abrir.</Text>}
        {!!receipt.chests.length && !!economy.state?.pending
          && <Text style={S.small}>Termina la apertura pendiente en Tienda para abrir otro cofre.</Text>}
        {!!message && <Text accessibilityRole="alert" style={S.body}>{message}</Text>}
      </VisualModal>}
      {selectedPeriod === 'special' && state?.lastSpecial && <View style={S.panel}>
        <Text style={S.strong}>Última misión especial completada</Text>
        <Text style={S.body}>{state.lastSpecial.title}</Text>
        <RewardLabel reward={state.lastSpecial.reward} />
      </View>}
    </VisualPage>
  );
}

const useStyles = themedStyles(colors => StyleSheet.create({
  hero: { borderRadius: 24, backgroundColor: colors.surfaceSecondary, paddingHorizontal: 16, paddingVertical: 12,
    alignItems: 'center', gap: 5 },
  heroTitle: { color: colors.textPrimary, textAlign: 'center' },
  heroArt: { width: '100%', height: 136 },
  group: { gap: 12 },
  selector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupHeading: { borderRadius: 16, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5 },
  missionCard: { gap: 12, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  illustration: { width: 88, height: 88, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cardArt: { width: 78, height: 78 },
  cardCopy: { gap: 5 },
  status: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  progressBlock: { gap: 5 },
  progressLabels: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  componentList: { gap: 4 },
  compactCard: { gap: 5, padding: 9, borderRadius: 16 },
  compactTop: { gap: 8 },
  compactIllustration: { width: 44, height: 44, borderRadius: 12 },
  compactArt: { width: 40, height: 40 },
  compactProgress: { gap: 2 },
  compactReward: { paddingHorizontal: 8, paddingVertical: 3 },
  reward: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 3 },
}));
