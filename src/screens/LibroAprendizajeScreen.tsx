import { LearningPath } from '../components/LearningPath';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { useCallback, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthProvider';
import { bookArtwork, subjectArtwork } from '../components/AcademicArtwork';
import { Action, Section, VisualPage, useVisualStyles } from '../components/PuntuaVisualUI';
import { currentWeakness, loadLearningProgress } from '../data/learningProgress';
import { weakestComponent } from '../data/academicPerformance';
import { bookTarget } from '../data/bookMode';
import { knowledgeAreas, type KnowledgeArea } from '../data/knowledgeAreas';
import { subjects } from '../data/puntuaVisualMock';
import { loadProfileDiagnostic } from '../data/puntuaVisualProfile';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';

const bookSurfaces = {
  cover: { light: '#A98AF8', dark: '#62399C' },
  general: { light: '#B9D95E', dark: '#4B6316' },
  math: { light: '#F16E77', dark: '#A82437' },
  language: { light: '#6BA9F1', dark: '#184F96' },
  social: { light: '#E5AE24', dark: '#795600' },
  science: { light: '#50BF82', dark: '#14623E' },
  abstract: { light: '#F3985E', dark: '#863B12' },
} as const;

const modes = ['Simulacro general', 'Área de conocimiento', 'Mi punto débil'] as const;

export default function LibroAprendizajeScreen({ area }: { area: KnowledgeArea }) {
  const S = useVisualStyles();
  const { colors, mode } = useTheme();
  const styles = useStyles();
  const [free,setFree] = useState(false);
  const [index, setIndex] = useState(-1);
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const opening = useRef(false);
  const [weakest, setWeakest] = useState<ReturnType<typeof weakestComponent>>();
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState(false);
  const { session } = useAuth();
  const userId = session?.user.id;
  const { width, height, fontScale } = useWindowDimensions();
  const split = width / fontScale >= 315;
  const artHeight = Math.max(150, Math.min(height < 780 ? 208 : 310, height * 0.35));
  const cover = index < 0;
  const weaknessPage = index === 2;

  useFocusEffect(useCallback(() => { opening.current = false; }, []));

  useFocusEffect(useCallback(() => {
    if (!free || !weaknessPage) return;
    let active = true;
    setLoading(true);
    setReadError(false);
    void Promise.all([loadProfileDiagnostic(userId), userId ? loadLearningProgress() : Promise.resolve(null)]).then(([{ diagnostic, notice }, progress]) => {
      if (!active) return;
      setWeakest(progress ? currentWeakness(progress, diagnostic?.results ?? []) : weakestComponent(diagnostic?.results ?? []));
      setReadError(!diagnostic && !!notice);
    }).catch(() => {
      if (!active) return;
      setWeakest(undefined);
      setReadError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, weaknessPage, free]));

  const specialty = knowledgeAreas[area];
  const weakness = !loading && weakest ? subjects.find(subject => subject.id === weakest.subject) : undefined;
  const subject = index === 1 ? specialty : weaknessPage ? weakness : undefined;
  const component = bookTarget(index, specialty.component, weakness?.id);
  const abstract = component === 'abstract';
  const palette = cover ? 'cover' : index === 0 ? 'general' : component;
  const surface = palette ? bookSurfaces[palette][mode] : undefined;
  const bookText = { color: colors.textPrimary };
  const artwork = cover ? bookArtwork.cover : index === 0 ? bookArtwork.general
    : index === 1 ? subjectArtwork[specialty.component] : weakness && subjectArtwork[weakness.id];
  function goTo(next: number) {
    if (next === 2) setLoading(true);
    setIndex(next);
  }

  function start() {
    if (opening.current || abstract || (index !== 0 && !component)) return;
    opening.current = true;
    if (index === 0) navigation.push('Quiz', { mode: 'general', component: null });
    else if (component) navigation.push('Quiz', { mode: index === 1 ? 'specialty' : 'weakness', component });
  }

  return (
    <VisualPage title="Libros">
      <View style={S.row}>
        <Action expand label="Mi ruta" selected={!free} onPress={() => setFree(false)} />
        <Action expand label="Práctica libre" selected={free} onPress={() => setFree(true)} />
      </View>
      <LearningPath key={userId ?? 'guest'} userId={userId} free={free} open={request => {
        if (opening.current) return;
        opening.current = true;
        navigation.push('Quiz', request);
      }} />
      {free && <>
      <Section title="Libro de aprendizaje" />
      <View style={[S.panel, styles.book, split && S.row, surface && { backgroundColor: surface }, subject && { borderColor: subject.color }]}>
        {artwork && (
          <Image source={artwork} resizeMode="contain"
            accessible={cover} accessibilityLabel={cover ? 'Portada del Libro de Aprendizaje' : undefined}
            style={[styles.art, split && styles.splitArt, { height: artHeight }]} />
        )}
        <View style={[styles.details, split && S.flex]}>
          <Text accessibilityRole="header" style={[S.heading, bookText]}>{cover ? 'Libro de Aprendizaje' : modes[index]}</Text>
          {subject && <Text style={[S.strong, bookText]}>{subject.title}</Text>}
          {weaknessPage && (
            <Text accessibilityLiveRegion="polite" style={[S.body, bookText]}>
              {loading ? 'Consultando rendimiento…' : weakness && weakest
                ? `${weakest.rank} · ${weakest.percentage}%`
                : readError ? 'No se pudo consultar el rendimiento.'
                  : 'Aún no hay resultados para determinar tu punto débil.'}
            </Text>
          )}
          {cover ? <Action label="Empezar" onPress={() => goTo(0)} />
            : <Action label={abstract ? 'Razonamiento Abstracto no disponible' : 'Empezar'}
                disabled={abstract || (weaknessPage && !component)} onPress={start} />}
        </View>
      </View>
      <Section title="Modos de práctica" />
      <View style={styles.details}>
        {modes.map((mode, next) => (
          <Action key={mode} label={mode} selected={index === next} onPress={() => goTo(next)} />
        ))}
      </View>
      </>}
    </VisualPage>
  );
}

const useStyles = themedStyles(colors => StyleSheet.create({
  book: { backgroundColor: colors.surfaceSecondary, padding: 16, gap: 16, borderRadius: 24 },
  art: { width: '100%' },
  splitArt: { width: '51%' },
  details: { gap: 8 },
}));
