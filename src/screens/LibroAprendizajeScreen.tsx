import { useCallback, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthProvider';
import { bookArtwork, subjectArtwork } from '../components/AcademicArtwork';
import { Action, C, S, VisualPage } from '../components/PuntuaVisualUI';
import { currentWeakness, loadLearningProgress } from '../data/learningProgress';
import { weakestComponent } from '../data/academicPerformance';
import { bookTarget } from '../data/bookMode';
import { isLearningComponent } from '../data/learningQuiz';
import { knowledgeAreas, knowledgeAreaIds, type KnowledgeArea } from '../data/knowledgeAreas';
import { subjects } from '../data/puntuaVisualMock';
import { loadProfileDiagnostic } from '../data/puntuaVisualProfile';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';

const modes = ['SIMULACRO GENERAL', 'ESPECIALIDAD', 'MI PUNTO DÉBIL'] as const;

const specialties = knowledgeAreaIds.filter(id => isLearningComponent(knowledgeAreas[id].component));

export default function LibroAprendizajeScreen({ area }: { area: KnowledgeArea }) {
  const [index, setIndex] = useState(-1);
  const [selectedSpecialty, setSelectedSpecialty] = useState(
    () => specialties.includes(area) ? area : specialties[0],
  );
  const navigation = useNavigation<NativeStackNavigationProp<VisualStackRoutes>>();
  const opening = useRef(false);
  const [weakest, setWeakest] = useState<ReturnType<typeof weakestComponent>>();
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState(false);
  const { session } = useAuth();
  const userId = session?.user.id;
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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

  const specialty = knowledgeAreas[selectedSpecialty];
  const weakness = !loading && weakest ? subjects.find(subject => subject.id === weakest.subject) : undefined;
  const subject = index === 1 ? specialty : weaknessPage ? weakness : undefined;
  const component = bookTarget(index, specialty.component, weakness?.id);
  const abstract = component === 'abstract';
  const artwork = cover ? bookArtwork.cover : index === 0 ? bookArtwork.general
    : index === 1 ? subjectArtwork[specialty.component] : weakness && subjectArtwork[weakness.id];
  // The source illustrations are portrait. Reserve space for the fixed navigation and controls.
  const artHeight = Math.max(120, Math.min(460, height - insets.top - insets.bottom
    - (cover ? 150 : index === 0 ? 312 : index === 1 ? 388 : 284) - Math.max(0, fontScale - 1) * 70));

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
    <VisualPage title="Libros" centered>
      <View style={[styles.book, subject && { borderColor: subject.color }]}>
        {!cover && (
          <>
            <Text accessibilityRole="header" style={[S.title, styles.center]}>{modes[index]}</Text>
            {subject && <Text style={[S.strong, styles.center]}>{subject.title}</Text>}
            {index === 1 && (
              <View style={[S.row, { flexWrap: 'wrap' }]}>
                {specialties.map(id => (
                  <View key={id} style={{ flexBasis: '46%', flexGrow: 1 }}>
                    <Action label={knowledgeAreas[id].title} secondary={id !== selectedSpecialty}
                      onPress={() => setSelectedSpecialty(id)} />
                  </View>
                ))}
              </View>
            )}
            {weaknessPage && (
              <Text style={[S.small, styles.center]}>
                {loading ? 'Consultando rendimiento…' : weakness && weakest
                  ? `${weakest.rank} · ${weakest.percentage}%`
                  : readError ? 'No se pudo consultar el rendimiento.'
                    : 'Aún no hay resultados para determinar tu punto débil.'}
              </Text>
            )}
          </>
        )}
        {artwork && (
          <Image source={artwork} resizeMode="contain"
            accessible={cover} accessibilityLabel={cover ? 'Portada del Libro de Aprendizaje' : undefined}
            style={{ width: '100%', height: artHeight }} />
        )}
      </View>

      <View style={styles.controls}>
        {cover ? <Action label="EMPEZAR" onPress={() => goTo(0)} /> : (
          <>
            <Text accessibilityLiveRegion="polite" style={[S.small, styles.center]}>{index + 1}/{modes.length}</Text>
            <View style={S.row}>
              <Action label="←" accessibilityLabel={index === 0 ? 'Volver a la portada' : 'Página anterior'}
                secondary onPress={() => goTo(index - 1)} />
              <Action label={abstract ? 'Razonamiento Abstracto no disponible por el momento.' : 'EMPEZAR'}
                expand disabled={abstract || (weaknessPage && !component)} onPress={start} />
              <Action label="→" accessibilityLabel="Página siguiente"
                secondary disabled={index === modes.length - 1} onPress={() => goTo(index + 1)} />
            </View>
            {index === 0 && <Text style={[S.small, styles.center]}>
              Razonamiento Abstracto estará disponible próximamente.{height >= 640
                ? '\n' : ''}
            </Text>}
          </>
        )}
      </View>
    </VisualPage>
  );
}

const styles = StyleSheet.create({
  book: { alignSelf: 'center', width: '100%', maxWidth: 500, borderWidth: 1,
    borderRadius: 12, borderColor: C.line, backgroundColor: C.panel, padding: 6, gap: 3 },
  center: { textAlign: 'center' },
  controls: { gap: 4, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
