import { BankConfigContext, defaultBankConfig, loadBankConfig } from '../data/bankConfig';
import { SessionExitContext } from '../components/AppearanceSelector';
import { useTheme } from '../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { createNavigatorFactory, TabRouter, useNavigationBuilder } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LibroAprendizajeScreen from '../screens/LibroAprendizajeScreen';
import MisionesScreen from '../screens/MisionesScreen';
import TiendaScreen from '../screens/TiendaScreen';
import AperturaCofreScreen from '../screens/AperturaCofreScreen';
import QuizScreen from '../screens/QuizScreen';
import { MissionProvider } from '../context/MissionProvider';
import { EconomyProvider } from '../context/EconomyProvider';
import PerfilScreen from '../screens/PerfilScreen';
import AreaConocimientoScreen from '../screens/AreaConocimientoScreen';
import { Action, BottomNav, useVisualStyles } from '../components/PuntuaVisualUI';
import { KnowledgeAreaError, loadKnowledgeArea, saveKnowledgeArea, type AreaSelection } from '../data/knowledgeAreaRepository';
import type { QuizRequest } from '../types/quiz';

export type VisualRoutes = { Libro: undefined; Misiones: undefined; Tienda: undefined; Perfil: undefined };
export type VisualStackRoutes = { Secciones: undefined; AperturaCofre: undefined; Quiz: QuizRequest };
const Stack = createNativeStackNavigator<VisualStackRoutes>();
function SectionsNavigator({ children, initialRouteName }: {
  children: React.ReactNode;
  initialRouteName: keyof VisualRoutes;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const { state, navigation, descriptors, NavigationContent } = useNavigationBuilder(TabRouter, {
    children, initialRouteName, backBehavior: 'none',
  });
  return (
    <NavigationContent>
      <View style={S.safe}>
        {state.routes.map((route, index) => {
          const visible = index === state.index;
          return <View key={route.key} style={[S.flex, !visible && { display: 'none' }]}>
            {descriptors[route.key].render()}
          </View>;
        })}
        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ backgroundColor: colors.navigationBackground }}>
          <BottomNav active={state.routes[state.index].name}
            onSelect={name => navigation.navigate(name)} />
        </SafeAreaView>
      </View>
    </NavigationContent>
  );
}

const Sections = createNavigatorFactory(SectionsNavigator)();

type State = { status: 'loading' | 'select' } | { status: 'error'; title: string; message: string }
  | { status: 'ready'; selection: AreaSelection; initial: keyof VisualRoutes };

export default function PuntuaVisualNavigator({ initial, userId, onExit }: {
  initial: keyof VisualRoutes;
  userId?: string;
  onExit: () => void;
}) {
  const S = useVisualStyles();
  const { colors, mode } = useTheme();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const [bankConfig, setBankConfig] = useState(defaultBankConfig);
  useEffect(() => {
    let active = true;
    void loadBankConfig().then(value => { if (active) setBankConfig(value); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);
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
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <View style={[S.content, { gap: 12 }]}>
          {state.status === 'error' ? (
            <>
              <Text accessibilityRole="header" style={S.title}>{state.title}</Text>
              <Text accessibilityRole="alert" style={S.body}>{state.message}</Text>
              <Action label="Reintentar" onPress={() => { setState({ status: 'loading' }); setRetry(value => value + 1); }} />
              <Action label="Salir" onPress={onExit} secondary />
            </>
          ) : <View style={S.row}><ActivityIndicator color={colors.primary} /><Text style={S.body}>Comprobando área de conocimiento…</Text></View>}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <BankConfigContext.Provider value={bankConfig}>
    <EconomyProvider key={userId ?? 'guest'} userId={userId}>
      <MissionProvider userId={userId}>
      <SessionExitContext.Provider value={onExit}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="Secciones">{() =>
          <Sections.Navigator initialRouteName={state.initial}>
            <Sections.Screen name="Libro">{() => <LibroAprendizajeScreen area={state.selection.area} />}</Sections.Screen>
            <Sections.Screen name="Misiones" component={MisionesScreen} />
            <Sections.Screen name="Tienda" component={TiendaScreen} />
            <Sections.Screen name="Perfil">{() => <PerfilScreen selection={state.selection} />}</Sections.Screen>
          </Sections.Navigator>
        }</Stack.Screen>
        <Stack.Screen name="AperturaCofre" component={AperturaCofreScreen} />
        <Stack.Screen name="Quiz" component={QuizScreen}
          options={{ gestureEnabled: false }} />
      </Stack.Navigator>
      </SessionExitContext.Provider>
      </MissionProvider>
    </EconomyProvider>
    </BankConfigContext.Provider>
  );
}
