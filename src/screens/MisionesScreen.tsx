import { useTheme } from '../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { Action, Progress, Section, VisualModal, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { useAuth } from '../auth/AuthProvider';
import { useMissions } from '../context/MissionProvider';
import { missionRewardLabel, type ActiveMission, type claimMissionReward } from '../data/missions';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';
import { ItemBadge } from '../components/ItemBadge';
import { shopArtwork } from '../components/ShopArtwork';
import { useEconomy } from '../context/EconomyProvider';
import { haptic } from '../utils/haptics';
import { components } from '../data/diagnosticComponents';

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

function MissionRow({ mission, claiming, onClaim }: {
  mission: ActiveMission; claiming?: string; onClaim: (id: string) => void;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const stateGoal = ['promotion','specialty','general'].includes(mission.metric);
  return (
    <View style={[S.panel, { gap: 5 }]}>
      <Text style={S.strong}>{mission.title}</Text>
      <Text style={[S.small, { color: mission.claimedAt ? colors.success : colors.reward }]}>{mission.claimedAt ? '✓ Reclamada · ' : ''}{missionRewardLabel(mission.reward)}</Text>
      {!stateGoal && <Progress value={100 * mission.progress / mission.goal} />}
      {mission.metric === 'balance' && components.map(c => <Text key={c.id} style={S.small}>
        {c.label} · {mission.components[c.id] ?? 0}/{mission.goal}
      </Text>)}
      <Text style={S.small}>{stateGoal ? (mission.completed ? 'Objetivo cumplido' : 'Objetivo pendiente')
        : mission.progress + '/' + mission.goal + (mission.completed && !mission.claimable && !mission.claimedAt ? ' · Completada' : '')}</Text>
      {mission.claimable && <Action label={claiming === mission.id ? 'RECLAMANDO…' : 'RECLAMAR'}
        disabled={!!claiming} tactile={false} onPress={() => onClaim(mission.id)} />}
    </View>
  );
}

export default function MisionesScreen() {
  const S = useVisualStyles();
  const account = useAuth().session?.user.id;
  const { state, syncedAt, failed, refresh, claim } = useMissions();
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const economy = useEconomy();
  const busy = useRef(false);
  const [claiming, setClaiming] = useState<string>();
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof claimMissionReward>>>();
  const [opening, setOpening] = useState(false);

  async function claimReward(id: string) {
    if (busy.current) return;
    busy.current = true;
    setClaiming(id);
    setMessage('');
    try {
      const confirmed = await claim(id);
      setReceipt(confirmed);
      void haptic('correct', confirmed.transaction + ':claim');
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
      {!!message && <Text accessibilityRole="alert" style={S.body}>{message}</Text>}
      {!account && <Text style={S.body}>Inicia sesión para guardar tus misiones, rachas y recompensas.</Text>}
      {account && !state && !failed && <Text style={S.body}>Consultando misiones…</Text>}
      {failed && <><Text accessibilityRole="alert" style={S.body}>No se pudieron actualizar tus misiones.</Text>
        <Action label="Reintentar" onPress={reload} /></>}
      {state && groups.map(group => {
        const list = state.missions.filter(m => m.kind === group.id);
        return (
          <View key={group.id} style={{ gap: 6 }}>
            <Section title={group.title} />
            {group.id === 'special' ? <Text style={S.small}>Sin límite de tiempo</Text>
              : <Countdown ends={group.id === 'daily' ? state.dailyEnds : state.weeklyEnds}
                  server={state.serverTime} syncedAt={syncedAt} />}
            {list.map(mission => <MissionRow key={mission.id} mission={mission} claiming={claiming} onClaim={id => void claimReward(id)} />)}
            {list.length === 0 && <Text style={S.small}>{group.id === 'special' && state.specialRemaining === 0
              ? 'Completaste todas las misiones especiales.' : 'Por ahora no hay misiones disponibles.'}</Text>}
          </View>
        );
      })}
      {!!state?.pendingRewards?.length && <View style={{ gap: 6 }}>
        <Section title="Recompensas pendientes" />
        {state.pendingRewards.map(mission => <MissionRow key={mission.id} mission={mission} claiming={claiming}
          onClaim={id => void claimReward(id)} />)}
      </View>}
      {receipt && <VisualModal title="¡Recompensa obtenida!" visible onClose={() => { if (!opening) setReceipt(undefined); }}
        actions={<View style={{ gap: 6 }}>
          {!!receipt.chests.length && <Action label={opening ? 'ABRIENDO…' : 'ABRIR COFRE'}
            disabled={opening || !economy.state || !!economy.state.pending} onPress={() => void openReward()} />}
          <Action label={receipt.chests.length ? 'Dejar para después' : 'Cerrar'} secondary disabled={opening}
            onPress={() => setReceipt(undefined)} />
        </View>}>
        {receipt.reward.type === 'item' && <ItemBadge item={receipt.reward.item} />}
        {receipt.reward.type === 'chest' && receipt.reward.item !== 'legend'
          && <Image source={shopArtwork.closed} resizeMode="contain" style={{ height: 96, width: 120, alignSelf: 'center' }} />}
        <Text style={S.strong}>{missionRewardLabel(receipt.reward)}</Text>
        {receipt.reward.type === 'chest' && receipt.reward.item === 'legend'
          && <Text style={S.body}>Próximamente disponible para abrir.</Text>}
        {!!receipt.chests.length && !!economy.state?.pending
          && <Text style={S.small}>Termina la apertura pendiente en Tienda para abrir otro cofre.</Text>}
        {!!message && <Text accessibilityRole="alert" style={S.body}>{message}</Text>}
      </VisualModal>}
      {state?.lastSpecial && <View style={S.panel}>
        <Text style={S.strong}>Última misión especial completada</Text>
        <Text style={S.body}>{state.lastSpecial.title}</Text>
        <Text style={S.small}>{missionRewardLabel(state.lastSpecial.reward)}</Text>
      </View>}
    </VisualPage>
  );
}
