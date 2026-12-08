import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LibroAprendizajeScreen from '../screens/LibroAprendizajeScreen';
import MisionesScreen from '../screens/MisionesScreen';
import TiendaScreen from '../screens/TiendaScreen';
import AperturaCofreScreen from '../screens/AperturaCofreScreen';
import QuizScreen from '../screens/QuizScreen';
import { EconomyProvider } from '../context/EconomyProvider';
import PerfilScreen from '../screens/PerfilScreen';
import AreaConocimientoScreen from '../screens/AreaConocimientoScreen';
import { Action, C, S } from '../components/PuntuaVisualUI';
import { KnowledgeAreaError, loadKnowledgeArea, saveKnowledgeArea, type AreaSelection } from '../data/knowledgeAreaRepository';
import type { QuizRequest } from '../types/quiz';

export type VisualRoutes = { Libro: undefined; Misiones: undefined; Tienda: undefined; Perfil: undefined };
export type VisualStackRoutes = VisualRoutes & { AperturaCofre: undefined; Quiz: QuizRequest };
const Stack = createNativeStackNavigator<VisualStackRoutes>();
type State = { status: 'loading' | 'select' } | { status: 'error'; title: string; message: string }
  | { status: 'ready'; selection: AreaSelection; initial: keyof VisualRoutes };

export default function PuntuaVisualNavigator({ initial, userId, onExit, onAccount }: {
  initial: keyof VisualRoutes;
  userId?: string;
  onExit: () => void;
  onAccount: () => void;
}) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    void loadKnowledgeArea(userId).then(selection => {
      if (active) setState(selection ? { status: 'ready', selection, initial } : { status: 'select' });
    }).catch((error: unknown) => {
      if (!active) return;
      if (error instanceof KnowledgeAreaError) {
        const titles = {
          connection: 'Sin conexión',
          configuration: 'Problema con la configuración de perfiles',
          profile: 'Perfil no disponible',
          storage: 'Datos locales no disponibles',
        };
        setState({ status: 'error', title: titles[error.kind], message: error.message });
      } else {
        setState({ status: 'error', title: 'No se pudo comprobar tu área', message: 'Vuelve a intentarlo.' });
      }
    });
    return () => { active = false; };
  }, [userId, retry, initial]);

  if (state.status === 'select') {
    return <AreaConocimientoScreen onExit={onExit} onSave={async area => {
      const selection = await saveKnowledgeArea(userId, area);
      setState({ status: 'ready', selection, initial: 'Libro' });
    }} />;
  }

  if (state.status !== 'ready') {
    return (
      <SafeAreaView style={S.safe}>
        <StatusBar style="light" />
        <View style={[S.content, { gap: 12 }]}>
          {state.status === 'error' ? (
            <>
              <Text accessibilityRole="header" style={S.title}>{state.title}</Text>
              <Text accessibilityRole="alert" style={S.body}>{state.message}</Text>
              <Action label="Reintentar" onPress={() => { setState({ status: 'loading' }); setRetry(value => value + 1); }} />
              <Action label="Salir" onPress={onExit} secondary />
            </>
          ) : <View style={S.row}><ActivityIndicator color={C.violet} /><Text style={S.body}>Comprobando área de conocimiento…</Text></View>}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <EconomyProvider key={userId ?? 'guest'} userId={userId}>
      <Stack.Navigator initialRouteName={state.initial} screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Libro">{() => <LibroAprendizajeScreen area={state.selection.area} />}</Stack.Screen>
        <Stack.Screen name="Misiones" component={MisionesScreen} />
        <Stack.Screen name="Tienda" component={TiendaScreen} />
        <Stack.Screen name="AperturaCofre" component={AperturaCofreScreen} />
        <Stack.Screen name="Quiz" component={QuizScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Perfil">{() => <PerfilScreen selection={state.selection} onAccount={onAccount} />}</Stack.Screen>
      </Stack.Navigator>
    </EconomyProvider>
  );
}
