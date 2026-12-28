import { ProfileAvatar } from '../components/ProfileAvatar';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { useMissions } from '../context/MissionProvider';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../auth/AuthProvider';
import { baseProfile, loadProfile } from '../data/puntuaVisualProfile';
import { prismaPalette } from '../theme/colors';
import { rankArtwork } from '../components/AcademicArtwork';
import { componentXp, generalRank, loadLearningProgress, xpRank, xpRanks, type LearningProgress } from '../data/learningProgress';
import { ranks, subjects } from '../data/puntuaVisualMock';
import { knowledgeAreas } from '../data/knowledgeAreas';
import type { AreaSelection } from '../data/knowledgeAreaRepository';
import { Action, Progress, Section, VisualModal, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import type { Account, ProfileView } from '../types/puntuaVisual';

function ProfileContent({ account, selection }: {
  account?: Account; selection: AreaSelection;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const styles = useStyles();
  const [profile, setProfile] = useState<ProfileView>(() => baseProfile(account));
  const { state: missions, busy: loadingMissions, failed: missionsFailed, refresh: refreshMissions } = useMissions();
  const [progress, setProgress] = useState<LearningProgress>();
  const [loading, setLoading] = useState(true);
  const [showRanks, setShowRanks] = useState(false);
  const [section, setSection] = useState<'summary' | 'performance'>('summary');
  const { width, fontScale } = useWindowDimensions();
  const split = width / fontScale >= 315;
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
  const xp = Object.values(progress ?? {}).reduce((sum, item) => sum + item.xp, 0);
  const rank = ranks[generalRank(componentXp(progress ?? {})).name];
  const initials = profile.name.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  const since = profile.createdAt && Number.isFinite(Date.parse(profile.createdAt))
    ? new Date(profile.createdAt).toLocaleDateString('es-EC') : null;
  const date = profile.guest ? 'Modo invitado' : since ? `Miembro desde: ${since}` : 'Fecha de registro no disponible';

  return (
    <VisualPage title="Perfil">
      <Text accessibilityRole="header" style={[S.title, { textAlign: 'center' }]}>Perfil</Text>
      <View style={S.row}>
        <Action label="Resumen" selected={section === 'summary'} expand onPress={() => setSection('summary')} />
        <Action label="Rendimiento" selected={section === 'performance'} expand onPress={() => setSection('performance')} />
      </View>
      {section === 'summary' && <>
      <View style={[S.panel, split && S.row]}>
        <ProfileAvatar key={id} userId={id} initials={initials} />
        <View style={[styles.details, split && S.flex]}>
          <Text style={S.heading}>{profile.name}</Text>
          {!profile.guest && <Text style={S.small}>{profile.email ?? 'Correo no disponible'}</Text>}
          <View style={S.row}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: subject.color }} />
            <Text style={[S.small, S.flex]}>Área de conocimiento: {subject.title}{selection.source === 'cache' ? ' · Copia local' : ''}</Text>
          </View>
          <Text style={S.small}>{date}</Text>
        </View>
      </View>

      <View style={[styles.rank, split && S.row]}>
        {progress && <Image source={rankArtwork[rank.name]} resizeMode="contain" accessible={false} style={styles.rankArt} />}
        <View style={[styles.details, split && S.flex]}>
          <Text style={[S.small, styles.rankLabel]}>Rango general</Text>
          <Text style={[S.heading, styles.rankTitle]}>{progress ? `${rank.code} · ${rank.name}`
            : loading ? 'Consultando rango…' : 'Rango no disponible'}</Text>
          {progress && <Text style={[S.strong, styles.rankLabel]}>{xp.toLocaleString('es-EC')} XP total</Text>}
          <Action label="Ver rangos" secondary onPress={() => setShowRanks(true)} />
        </View>
      </View>

      {!!profile.notice && !loading && <Text style={S.small}>{profile.notice}</Text>}
      {!profile.guest && <View style={[S.panel, { gap: 5 }]}>
        <Text accessibilityRole="header" style={[S.heading, { color: colors.streak }]}>Racha de estudio</Text>
        {missions ? <>
          <View style={styles.streakStats}>
            <View style={styles.streakStat}>
              <Text style={S.small}>Actual</Text>
              <Text style={S.heading}>{missions.streak.current} días</Text>
            </View>
            <View style={styles.streakStat}>
              <Text style={S.small}>Mejor racha</Text>
              <Text style={S.heading}>{missions.streak.best} días</Text>
            </View>
          </View>
          <Text style={S.small}>{missions.streak.protectedDays} días protegidos</Text>
          {missions.streak.pending && <Text style={S.small}>Puedes conservar tu racha si estudias hoy.</Text>}
          <View style={S.row}>
            <Text style={[S.body, S.flex]}>Protección automática</Text>
            <Switch trackColor={{ false: colors.controlBorder, true: colors.primary }} accessibilityLabel="Protección automática" disabled={loadingMissions} value={missions.streak.automatic}
              onValueChange={enabled => { void refreshMissions(enabled); }} />
          </View>
        </> : <Text style={S.small}>{missionsFailed ? 'Racha no disponible' : 'Consultando racha…'}</Text>}
        {missionsFailed && <Action label="Reintentar racha" secondary onPress={() => void refreshMissions()} />}
      </View>}
      </>}
      {section === 'performance' && <View style={{ gap: 8 }}>
        <Section title="Rendimiento por componente" />
        {subjects.map(component => {
          const result = results?.find(value => value.subject === component.id);
          const score = progress?.[component.id];
          const current = ranks[xpRank(score?.xp ?? 0).name];
          const performance = score?.total ? Math.round(score.correct*100/score.total) : result?.percentage;
          return (
            <View key={component.id} style={[S.panel, { gap: 2, paddingVertical: 6,
              borderLeftWidth: 3, borderLeftColor: component.color }]}>
              <View style={S.row}>
                <Image source={rankArtwork[current.name]} resizeMode="contain" accessible={false}
                  style={{ width: 42, height: 42 }} />
                <View style={[S.flex, { gap: 2 }]}>
                  <Text style={S.strong}>{component.title}</Text>
                  <Text style={S.small}>
                    {performance === undefined ? 'Sin resultados' : `Aciertos ${performance}%`}
                    {' · '}{progress ? `${score?.xp ?? 0} XP · ${current.name}`
                      : loading ? 'Consultando XP…' : 'XP no disponible'}
                  </Text>
                  {performance !== undefined && <Progress value={performance} color={component.color} />}
                </View>
              </View>
            </View>
          );
        })}
      </View>}

      <VisualModal title="Rangos de PUNTUA" visible={showRanks} onClose={() => setShowRanks(false)}>

        {xpRanks.map(({ name, minimum }) => {
          const item = ranks[name];
          const current = !!progress && name === rank.name;
          const interval = ` ${minimum} XP`;
          return (
            <View key={item.code} style={[S.panel, S.row, current && { borderLeftWidth: 3, borderColor: colors.reward }]}>
              <Image source={rankArtwork[name]} resizeMode="contain" accessible={false}
                style={{ width: 44, height: 44 }} />
              <View style={S.flex}>
                <Text style={[S.strong, current && { color: colors.reward }]}>
                  {item.code} — {name}{current ? ' / Tu rango' : ''}
                </Text>
                <Text style={S.small}>{interval}</Text>
                <Text style={S.body}>{item.description}</Text>
              </View>
            </View>
          );
        })}
        <Text style={S.small}>Puedes subir de rango haciendo pruebas en el Libro de Aprendizaje.</Text>
      </VisualModal>
    </VisualPage>
  );
}

export default function PerfilScreen({ selection }: {
  selection: AreaSelection;
}) {
  const { session } = useAuth();
  const user = session?.user;
  const account = user ? {
    id: user.id, email: user.email, createdAt: user.created_at,
    name: typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined,
  } : undefined;
  return <ProfileContent key={account?.id ?? 'guest'} account={account} selection={selection} />;
}

const useStyles = themedStyles(colors => StyleSheet.create({
  streakStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  streakStat: { flexGrow: 1, padding: 10, gap: 2, borderRadius: 12, backgroundColor: colors.surfaceSecondary },
  details: { gap: 6 },
  rank: { backgroundColor: prismaPalette.obsidian, borderRadius: 24, padding: 16, gap: 14 },
  rankArt: { width: 88, height: 88, alignSelf: 'center' },
  rankLabel: { color: prismaPalette.lavender },
  rankTitle: { color: prismaPalette.lime },
}));
