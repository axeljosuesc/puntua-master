import { useCallback, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../auth/AuthProvider';
import { baseProfile, loadProfile, rankForResult } from '../data/puntuaVisualProfile';
import { ranks, subjects } from '../data/puntuaVisualMock';
import { knowledgeAreas } from '../data/knowledgeAreas';
import type { AreaSelection } from '../data/knowledgeAreaRepository';
import { Action, C, Progress, S, Section, VisualModal, VisualPage } from '../components/PuntuaVisualUI';
import type { Account, ProfileView } from '../types/puntuaVisual';

function ProfileContent({ account, selection, onAccount }: {
  account?: Account; selection: AreaSelection; onAccount: () => void;
}) {
  const [profile, setProfile] = useState<ProfileView>(() => baseProfile(account));
  const [loading, setLoading] = useState(true);
  const [showRanks, setShowRanks] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale >= 345;
  const { id, name, email, createdAt } = account ?? {};

  useFocusEffect(useCallback(() => {
    let active = true;
    const current = id ? { id, name, email, createdAt } : undefined;
    setLoading(true);
    void loadProfile(current).then(result => {
      if (active) setProfile(result);
    }).catch(() => {
      if (active) setProfile({ ...baseProfile(current), notice: 'No se pudo actualizar el perfil.' });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, name, email, createdAt]));

  const subject = knowledgeAreas[selection.area];
  const results = profile.diagnostic?.results;
  const total = results?.reduce((sum, result) => sum + result.total, 0) ?? 0;
  const correct = results?.reduce((sum, result) => sum + result.correct, 0) ?? 0;
  const percentage = total ? Math.round(100 * correct / total) : null;
  const rank = rankForResult(percentage ?? 0);
  const initials = profile.name.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  const since = profile.createdAt && Number.isFinite(Date.parse(profile.createdAt))
    ? new Date(profile.createdAt).toLocaleDateString('es-EC') : null;
  const date = profile.guest ? 'Modo invitado' : since ? `Desde ${since}` : 'Fecha de registro no disponible';

  return (
    <VisualPage title="Perfil">
      <View style={[S.panel, S.row]}>
        <View style={[S.button, { borderRadius: 24 }]}><Text style={S.buttonText}>{initials}</Text></View>
        <View style={S.flex}>
          <Text style={S.strong}>{profile.name}</Text>
          {!profile.guest && <Text style={S.small}>{profile.email ?? 'Correo no disponible'}</Text>}
          <Text style={S.small}>{date}</Text>
          <View style={S.row}>
            <View style={{ width: 7, height: 12, borderRadius: 2, backgroundColor: subject.color }} />
            <Text style={[S.small, S.flex]}>{subject.title}{selection.source === 'cache' ? ' · Copia local' : ''}</Text>
          </View>
        </View>
      </View>

      <View style={[S.panel, S.row, { borderLeftWidth: 3, borderColor: C.violet }]}>
        <View style={S.flex}>
          <Text style={S.small}>Rango general</Text>
          <Text style={S.strong}>{rank.code} · {rank.name}</Text>
          <Text style={S.small}>{loading ? 'Consultando diagnóstico…'
            : percentage === null ? 'Pendiente de evaluación' : `${percentage}% · ${correct}/${total} aciertos`}</Text>
        </View>
        <Action label="?" onPress={() => setShowRanks(true)} />
      </View>

      {!!profile.notice && !loading && <Text style={S.small}>{profile.notice}</Text>}
      <View style={{ gap: 3 }}>
        <Section title="Rendimiento por componente" />
        {subjects.map(component => {
          const result = results?.find(value => value.subject === component.id);
          const current = rankForResult(result?.percentage ?? 0);
          return (
            <View key={component.id} style={[S.panel, { paddingVertical: 4, gap: 2,
              borderLeftWidth: 3, borderColor: component.color }]}>
              <View style={compact ? S.row : undefined}>
                <Text style={[S.strong, compact && S.flex]}>{component.title}</Text>
                <Text style={S.small}>{current.code} · {current.name} · {result ? `${result.percentage}%`
                  : loading ? 'Consultando' : 'Pendiente'}</Text>
              </View>
              <Progress value={result?.percentage} color={component.color} />
            </View>
          );
        })}
      </View>

      <View style={{ gap: 3 }}>
        <Section title="Estadísticas · Próximamente" />
        <View style={[S.row, { alignItems: 'stretch', gap: 4 }]}>
          {['XP total', 'Racha actual', 'Mejor racha'].map(label => (
            <View key={label} style={[S.panel, S.flex]}>
              <Text style={S.small}>{label}</Text><Text style={S.strong}>—</Text>
            </View>
          ))}
        </View>
      </View>
      <Action label={profile.guest ? 'Opciones de invitado' : 'Opciones de cuenta'} secondary onPress={onAccount} />
      <VisualModal title="Rangos de PUNTUA" visible={showRanks} onClose={() => setShowRanks(false)}>
        {Object.values(ranks).map(item => (
          <View key={item.code} style={[S.panel, item.code === rank.code && { borderLeftWidth: 3, borderColor: C.lime }]}>
            <Text style={[S.strong, item.code === rank.code && { color: C.lime }]}>
              {item.code} — {item.name}{item.code === rank.code ? ' · Tu rango' : ''}
            </Text>
            <Text style={S.body}>{item.description}</Text>
          </View>
        ))}
        <Text style={S.small}>Los rangos orientan tu preparación académica. No garantizan aprobar el examen de ingreso.</Text>
      </VisualModal>
    </VisualPage>
  );
}

export default function PerfilScreen({ selection, onAccount }: {
  selection: AreaSelection; onAccount: () => void;
}) {
  const { session } = useAuth();
  const user = session?.user;
  const account = user ? {
    id: user.id, email: user.email, createdAt: user.created_at,
    name: typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined,
  } : undefined;
  return <ProfileContent key={account?.id ?? 'guest'} account={account} selection={selection} onAccount={onAccount} />;
}
