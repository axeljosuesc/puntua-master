import { themedStyles } from '../theme/ThemeProvider';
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

const modes = ['Simulacro general', 'Área de conocimiento', 'Mi punto débil'] as const;

export default function LibroAprendizajeScreen({ area }: { area: KnowledgeArea }) {
  const S = useVisualStyles();
  const styles = useStyles();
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
  const artHeight = Math.max(150, Math.min(height < 780 ? 192 : 258, height * 0.30));
  const cover = index < 0;
  const weaknessPage = index === 2;

  useFocusEffect(useCallback(() => { opening.current = false; }, []));

  useFocusEffect(useCallback(() => {
    if (!weaknessPage) return;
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
  }, [userId, weaknessPage]));

  const specialty = knowledgeAreas[area];
  const weakness = !loading && weakest ? subjects.find(subject => subject.id === weakest.subject) : undefined;
  const subject = index === 1 ? specialty : weaknessPage ? weakness : undefined;
  const component = bookTarget(index, specialty.component, weakness?.id);
  const abstract = component === 'abstract';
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
      <Text accessibilityRole="header" style={[S.title, { textAlign: 'center' }]}>Libros</Text>
      <View style={[S.panel, styles.book, split && S.row, subject && { borderColor: subject.color }]}>
        {artwork && (
          <Image source={artwork} resizeMode="contain"
            accessible={cover} accessibilityLabel={cover ? 'Portada del Libro de Aprendizaje' : undefined}
            style={[styles.art, split && styles.splitArt, { height: artHeight }]} />
        )}
        <View style={[styles.details, split && S.flex]}>
          <Text accessibilityRole="header" style={S.heading}>{cover ? 'Libro de Aprendizaje' : modes[index]}</Text>
          {subject && <Text style={S.strong}>{subject.title}</Text>}
          {weaknessPage && (
            <Text accessibilityLiveRegion="polite" style={S.body}>
              {loading ? 'Consultando rendimiento…' : weakness && weakest
                ? `${weakest.rank} · ${weakest.percentage}%`
                : readError ? 'No se pudo consultar el rendimiento.'
                  : 'Aún no hay resultados para determinar tu punto débil.'}
            </Text>
          )}
          {cover ? <Action label="Empezar" onPress={() => goTo(0)} />
            : <Action label={abstract ? 'Razonamiento Abstracto no disponible' : 'Empezar'}
                disabled={abstract || (weaknessPage && !component)} onPress={start} />}
          {!cover && <Action label="Volver a la portada" secondary onPress={() => goTo(-1)} />}
        </View>
      </View>
      <Section title="Modos de práctica" />
      <View style={styles.details}>
        {modes.map((mode, next) => (
          <Action key={mode} label={mode} selected={index === next} onPress={() => goTo(next)} />
        ))}
      </View>
      <Text style={S.small}>Razonamiento Abstracto estará disponible próximamente.</Text>
    </VisualPage>
  );
}

const useStyles = themedStyles(colors => StyleSheet.create({
  book: { backgroundColor: colors.surfaceSecondary, padding: 16, gap: 16, borderRadius: 24 },
  art: { width: '100%' },
  splitArt: { width: '46%' },
  details: { gap: 8 },
}));
