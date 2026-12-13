import { getHapticsEnabled, setHapticsEnabled } from '../utils/haptics';
import { useCallback, useEffect, useState } from 'react';
import { Image, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../auth/AuthProvider';
import { baseProfile, loadProfile } from '../data/puntuaVisualProfile';
import { rankArtwork } from '../components/AcademicArtwork';
import { componentXp, generalRank, loadLearningProgress, xpRank, xpRanks, type LearningProgress } from '../data/learningProgress';
import { ranks, subjects } from '../data/puntuaVisualMock';
import { knowledgeAreas } from '../data/knowledgeAreas';
import type { AreaSelection } from '../data/knowledgeAreaRepository';
import { Action, C, Progress, S, Section, VisualModal, VisualPage } from '../components/PuntuaVisualUI';
import type { Account, ProfileView } from '../types/puntuaVisual';

function ProfileContent({ account, selection, onAccount }: {
  account?: Account; selection: AreaSelection; onAccount: () => void;
}) {
  const [profile, setProfile] = useState<ProfileView>(() => baseProfile(account));
  const [vibrations, setVibrations] = useState<boolean>();
  const [vibrationError, setVibrationError] = useState(false);
  useEffect(() => { void getHapticsEnabled().then(setVibrations); }, []);
  const [progress, setProgress] = useState<LearningProgress>();
  const [loading, setLoading] = useState(true);
  const [showRanks, setShowRanks] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale >= 345;
  const { id, name, email, createdAt } = account ?? {};

  useFocusEffect(useCallback(() => {
    let active = true;
    const current = id ? { id, name, email, createdAt } : undefined;
    setLoading(true);
    void Promise.all([loadProfile(current), id ? loadLearningProgress() : Promise.resolve({})]).then(([result, score]) => {
      if (active) { setProfile(result); setProgress(score); }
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
  const xp = Object.values(progress ?? {}).reduce((sum, item) => sum + item.xp, 0);
  const rank = ranks[generalRank(componentXp(progress ?? {})).name];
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
        <Image source={rankArtwork[rank.name]} resizeMode="contain" accessible={false} style={{ width: 58, height: 58 }} />
        <View style={S.flex}>
          <Text style={S.small}>Rango general</Text>
          <Text style={S.strong}>{progress ? rank.code + ' · ' + rank.name : 'Consultando rango…'}</Text>
          {progress && <Text style={S.small}>{xp} XP total · Rango basado en tus componentes</Text>}
          <Text style={S.small}>{loading ? 'Consultando diagnóstico…'
            : percentage === null ? 'Pendiente de evaluación' : `Diagnóstico inicial · ${percentage}% · ${correct}/${total} aciertos`}</Text>
        </View>
        <Action label="?" onPress={() => setShowRanks(true)} />
      </View>

      {!!profile.notice && !loading && <Text style={S.small}>{profile.notice}</Text>}
      <View style={{ gap: 3 }}>
        <Section title="Rendimiento por componente" />
        {subjects.map(component => {
          const result = results?.find(value => value.subject === component.id);
          const score = progress?.[component.id];
          const current = ranks[xpRank(score?.xp ?? 0).name];
          const performance = score?.total ? Math.round(score.correct*100/score.total) : result?.percentage;
          return (
            <View key={component.id} style={[S.panel, { paddingVertical: 4, gap: 2,
              borderLeftWidth: 3, borderColor: component.color }]}>
              <View style={S.row}>
                <Image source={rankArtwork[current.name]} resizeMode="contain" accessible={false}
                  style={{ width: 28, height: 28 }} />
                <View style={[S.flex, { gap: 2 }]}>
                  <View style={compact ? [S.row, { flexWrap: 'wrap', gap: 3 }] : undefined}>
                    <Text style={[S.strong, compact && { flexGrow: 1 }]}>{component.title}</Text>
                    <Text style={S.small}>{progress ? `${score?.xp ?? 0} XP · ${current.name}` : 'Consultando XP'} · {performance !== undefined ? `${performance}%`
                      : loading ? 'Consultando' : 'Pendiente'}</Text>
                  </View>
                  <Progress value={performance} color={component.color} />
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={{ gap: 3 }}>
        <Section title="Estadísticas · Próximamente" />
        <View style={[S.row, { alignItems: 'stretch', gap: 4 }]}>
          {['Racha actual', 'Mejor racha'].map(label => (
            <View key={label} style={[S.panel, S.flex]}>
              <Text style={S.small}>{label}</Text><Text style={S.strong}>—</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={[S.panel, S.row]}>
        <View style={S.flex}>
          <Text style={S.strong}>Vibraciones</Text>
          {vibrations !== undefined && <Text style={S.small}>{vibrations ? 'Activadas' : 'Desactivadas'}</Text>}
          {vibrationError && <Text accessibilityRole="alert" style={S.small}>No se pudo guardar la preferencia.</Text>}
        </View>
        <Switch accessibilityLabel="Vibraciones" disabled={vibrations === undefined} value={vibrations ?? true}
          onValueChange={enabled => {
            setVibrations(enabled);
            setVibrationError(false);
            void setHapticsEnabled(enabled).catch(() => setVibrationError(true));
          }} />
      </View>
      <Action label={profile.guest ? 'Opciones de invitado' : 'Opciones de cuenta'} secondary onPress={onAccount} />
      <VisualModal title="Rangos de PUNTUA" visible={showRanks} onClose={() => setShowRanks(false)}>
        <Text style={S.body}>Cada rango individual depende de su XP. El rango general promedia los cuatro niveles activos y redondea al más cercano.</Text>
        {xpRanks.map(({ name, minimum }) => {
          const item = ranks[name];
          const current = !!progress && name === rank.name;
          const interval = `Desde ${minimum} XP`;
          return (
            <View key={item.code} style={[S.panel, S.row, current && { borderLeftWidth: 3, borderColor: C.lime }]}>
              <Image source={rankArtwork[name]} resizeMode="contain" accessible={false}
                style={{ width: 44, height: 44 }} />
              <View style={S.flex}>
                <Text style={[S.strong, current && { color: C.lime }]}>
                  {item.code} — {name}{current ? ' · Tu rango' : ''}
                </Text>
                <Text style={S.small}>{interval}</Text>
                <Text style={S.body}>{item.description}</Text>
              </View>
            </View>
          );
        })}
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
