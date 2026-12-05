import { Text, View, useWindowDimensions } from 'react-native';
import { missions } from '../data/puntuaVisualMock';
import { C, Progress, S, Section, VisualPage } from '../components/PuntuaVisualUI';
import type { Mission } from '../types/puntuaVisual';

const groups = [
  { id: 'daily', title: 'Diarias' },
  { id: 'weekly', title: 'Semanales' },
  { id: 'special', title: 'Especiales' },
] as const;

function MissionRow({ mission }: { mission: Mission }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 330;
  const special = mission.group === 'special';
  const status = mission.claimed ? 'Reclamada' : mission.current >= mission.goal ? 'Completada' : 'En progreso';
  return (
    <View style={[S.panel, { gap: 3, paddingVertical: 4 }, special && { borderLeftWidth: 3, borderColor: C.lime }]}>
      <View style={[S.row, { flexWrap: stacked ? 'wrap' : 'nowrap', gap: 5 }]}>
        <Text accessible={false} style={[S.strong, { width: 17, color: special ? C.lime : C.violet }]}>
          {mission.symbol}
        </Text>
        <Text style={[S.strong, S.flex]}>{mission.title}</Text>
        <Text style={[S.small, { color: C.lime, maxWidth: stacked ? '100%' : '31%' }]}>
          {mission.prize ?? `+${mission.sucres} S`} · +{mission.xp} XP
        </Text>
      </View>
      <View style={[S.row, { flexWrap: 'wrap', gap: 5 }]}>
        <View style={{ flex: 1, minWidth: 40 }}><Progress value={100 * mission.current / mission.goal}
          color={special ? C.lime : C.violet} /></View>
        <Text style={S.small}>{mission.current}{mission.unit}/{mission.goal}{mission.unit} · {status}</Text>
      </View>
    </View>
  );
}

export default function MisionesScreen() {
  return (
    <VisualPage title="Misiones">
      <Text style={S.small}>Progreso y recompensas de ejemplo · S = Sucres</Text>
      {groups.map(group => (
        <View key={group.id} style={{ gap: 3 }}>
          <Section title={group.title} />
          {missions.filter(mission => mission.group === group.id).map(mission => (
            <MissionRow key={mission.id} mission={mission} />
          ))}
        </View>
      ))}
    </VisualPage>
  );
}
