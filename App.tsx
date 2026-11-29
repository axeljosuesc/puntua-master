
import React, { useEffect, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';

import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import type { Session } from '@supabase/supabase-js';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ContinueButton } from './src/components/DiagnosticUI';
import { PrismaMark } from './src/components/PrismaArtwork';
import { fontAssets, fonts, prisma, radius, shadow, size, space, ui } from './src/prisma';

import { supabase } from './lib/supabase';
import OnboardingScreen from './src/screens/OnboardingScreen';

import DiagnosticaScreen from './src/screens/DiagnosticaScreen';

// --------------------------------------------------
// TIPOS Y NAVEGACIÓN
// --------------------------------------------------

type GuestRoutes = {
  Login: undefined;
  Register: undefined;
  Forgot: undefined;
  Diagnostic: undefined;
  Home: undefined;
};

type UserRoutes = {
  Home: undefined;
  Profile: undefined;
  Diagnostic: undefined;
};

type ResetRoutes = {
  Reset: undefined;
};

const GuestStack = createNativeStackNavigator<GuestRoutes>();
const UserStack = createNativeStackNavigator<UserRoutes>();
const ResetStack = createNativeStackNavigator<ResetRoutes>();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// --------------------------------------------------
// FUNCIONES AUXILIARES
// --------------------------------------------------

function showError(error: unknown) {
  Alert.alert(
    'No se pudo completar',
    error instanceof Error
      ? error.message
      : 'Inténtalo nuevamente.'
  );
}

// --------------------------------------------------
// COMPONENTES REUTILIZABLES
// --------------------------------------------------

function Layout({
  children,
  title,
  subtitle,
  compact = false,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={ui.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {!compact && <PrismaMark />}

          <View style={styles.card}>
            <View style={styles.sectionHeading}>
              {compact && <PrismaMark compact />}
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            </View>

            {subtitle ? (
              <Text style={styles.subtitle}>{subtitle}</Text>
            ) : null}

            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: {
  label: string;
  value: string;
  setValue: (v: string) => void;
  password?: boolean;
  email?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>

      <TextInput
        style={styles.input}
        placeholder={props.label}
        placeholderTextColor={prisma.muted}
        value={props.value}
        onChangeText={props.setValue}
        secureTextEntry={props.password}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={props.email ? 'email-address' : 'default'}
        autoComplete={
          props.email
            ? 'email'
            : props.password
              ? 'password'
              : 'off'
        }
      />
    </View>
  );
}

function Action({
  label,
  onPress,
  busy = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  secondary?: boolean;
}) {
  return (
    <View style={styles.action}>
      <ContinueButton label={label} busy={busy} secondary={secondary} onPress={onPress} />
    </View>
  );
}

function LinkText({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={styles.link}>{label}</Text>
    </TouchableOpacity>
  );
}

// --------------------------------------------------
// PANTALLA: INICIAR SESIÓN
// --------------------------------------------------

function Login({
  navigation,
}: NativeStackScreenProps<GuestRoutes, 'Login'>) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!emailPattern.test(email.trim()) || !password) {
      return Alert.alert(
        'Datos incompletos',
        'Escribe un correo válido y tu contraseña.'
      );
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) throw error;
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Iniciar sesión"
      subtitle="Tu preparación universitaria comienza aquí."
    >
      <Field
        label="Correo electrónico"
        value={email}
        setValue={setEmail}
        email
      />

      <Field
        label="Contraseña"
        value={password}
        setValue={setPassword}
        password
      />

      <Action
        label="Entrar"
        onPress={submit}
        busy={busy}
      />

      <LinkText
        label="¿Olvidaste tu contraseña?"
        onPress={() => navigation.navigate('Forgot')}
      />

<LinkText
  label="Entrar como invitado"
  onPress={() => navigation.navigate('Diagnostic')}
/>

      <LinkText
        label="¿No tienes cuenta? Regístrate"
        onPress={() => navigation.navigate('Register')}
      />
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: REGISTRO
// --------------------------------------------------

function Register({
  navigation,
}: NativeStackScreenProps<GuestRoutes, 'Register'>) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (name.trim().length < 2 || !emailPattern.test(email.trim())) {
      return Alert.alert(
        'Revisa los datos',
        'Escribe tu nombre y un correo válido.'
      );
    }

    if (password.length < 8) {
      return Alert.alert(
        'Contraseña',
        'Utiliza al menos 8 caracteres.'
      );
    }

    if (password !== repeat) {
      return Alert.alert(
        'Contraseñas',
        'Las contraseñas no coinciden.'
      );
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
        },
      });

      if (error) throw error;

      Alert.alert(
        'Registro enviado',
        data.session
          ? 'Tu cuenta está activa.'
          : 'Revisa tu correo y confirma tu dirección. Después inicia sesión.'
      );

      if (!data.session) {
        navigation.navigate('Login');
      }
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Crear cuenta"
      subtitle="Registra tus datos para comenzar."
    >
      <Field
        label="Nombre completo"
        value={name}
        setValue={setName}
      />

      <Field
        label="Correo electrónico"
        value={email}
        setValue={setEmail}
        email
      />

      <Field
        label="Contraseña (mínimo 8 caracteres)"
        value={password}
        setValue={setPassword}
        password
      />

      <Field
        label="Repetir contraseña"
        value={repeat}
        setValue={setRepeat}
        password
      />

      <Action
        label="Registrarme"
        onPress={submit}
        busy={busy}
      />

      <LinkText
        label="Ya tengo una cuenta"
        onPress={() => navigation.navigate('Login')}
      />
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: RECUPERAR CONTRASEÑA
// --------------------------------------------------

function Forgot({
  setRecovery,
}: {
  setRecovery: (v: boolean) => void;
}) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!emailPattern.test(email.trim())) {
      return Alert.alert(
        'Correo',
        'Introduce un correo válido.'
      );
    }

    setBusy(true);

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase()
        );

      if (error) throw error;

      setSent(true);

      Alert.alert(
        'Solicitud recibida',
        'Si la cuenta existe, recibirás un código de recuperación por correo.'
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!token.trim()) {
      return Alert.alert(
        'Código',
        'Escribe el código recibido.'
      );
    }

    setBusy(true);

    try {
      // Mantener visible la pantalla de nueva contraseña cuando llegue SIGNED_IN.
      setRecovery(true);

      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: token.trim(),
        type: 'recovery',
      });

      if (error) {
        setRecovery(false);
        throw error;
      }
    } catch (e) {
      setRecovery(false);
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Recuperar contraseña"
      subtitle="Recibe un código para restablecer tu cuenta."
    >
      <Field
        label="Correo electrónico"
        value={email}
        setValue={setEmail}
        email
      />

      <Action
        label={sent ? 'Reenviar código' : 'Enviar código'}
        onPress={send}
        busy={busy}
      />

      {sent && (
        <>
          <Field
            label="Código recibido por correo"
            value={token}
            setValue={setToken}
          />

          <Action
            label="Verificar código"
            onPress={verify}
            busy={busy}
            secondary
          />
        </>
      )}

      <Text style={styles.note}>
        Necesitas configurar la plantilla de recuperación de Supabase
        para que incluya el código (ver README).
      </Text>
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: RESTABLECER CONTRASEÑA
// --------------------------------------------------

function Reset({
  finish,
}: {
  finish: () => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (password.length < 8) {
      return Alert.alert(
        'Contraseña',
        'Utiliza al menos 8 caracteres.'
      );
    }

    if (password !== repeat) {
      return Alert.alert(
        'Contraseñas',
        'No coinciden.'
      );
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      await finish();

      Alert.alert(
        'Contraseña actualizada',
        'Inicia sesión con tu nueva contraseña.'
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Nueva contraseña"
      subtitle="Tu código se verificó correctamente."
    >
      <Field
        label="Nueva contraseña"
        value={password}
        setValue={setPassword}
        password
      />

      <Field
        label="Confirmar contraseña"
        value={repeat}
        setValue={setRepeat}
        password
      />

      <Action
        label="Guardar contraseña"
        onPress={submit}
        busy={busy}
      />
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: INICIO
// --------------------------------------------------

function Home({ session, openDiagnostic, openProfile, exitGuest }: {
  session?: Session;
  openDiagnostic: () => void;
  openProfile?: () => void;
  exitGuest?: () => void;
}) {
  return (
    <Layout
      compact
      title="Bienvenido a PUNTUA"
      subtitle="Tu acompañamiento académico preuniversitario."
    >
      <Text style={styles.paragraph}>
        {session ? 'Cuenta: ' + session.user.email : 'Modo invitado'}
      </Text>

      <Text style={styles.paragraph}>
        Próximamente: banco de preguntas, materias, rangos y estadísticas.
      </Text>

      <Action label="Evaluación diagnóstica" onPress={openDiagnostic} />
      {openProfile && <Action label="Ver mi perfil" onPress={openProfile} />}

      {session ? (
        <Action label="Cerrar sesión" secondary onPress={async () => {
          const { error } = await supabase.auth.signOut();
          if (error) showError(error);
        }} />
      ) : (
        <Action label="Volver al acceso" secondary onPress={() => exitGuest?.()} />
      )}
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: PERFIL
// --------------------------------------------------

function Profile({ session }: { session: Session }) {
  const name =
    session.user.user_metadata?.full_name ?? 'Estudiante';

  return (
    <Layout compact title="Perfil de estudiante">
      <Text style={styles.paragraph}>
        Nombre: {String(name)}
      </Text>

      <Text style={styles.paragraph}>
        Correo: {session.user.email}
      </Text>

      <Text style={styles.paragraph}>
        Rango inicial: Postulante
      </Text>

      <Text style={styles.note}>
        El perfil académico y las estadísticas se añadirán en la siguiente fase.
      </Text>
    </Layout>
  );
}

// --------------------------------------------------
// APLICACIÓN PRINCIPAL
// --------------------------------------------------

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);

  const [onboardingCompleted, setOnboardingCompleted] =
    useState<boolean | null>(null);

  // Comprobar si el onboarding ya fue completado.
  useEffect(() => {
    let active = true;

    async function checkOnboarding() {
      try {
        const value = await AsyncStorage.getItem(
          'puntua_onboarding_completed'
        );

        if (active) {
          setOnboardingCompleted(value === 'true');
        }
      } catch (error) {
        console.error('Error al leer onboarding:', error);

        if (active) {
          setOnboardingCompleted(false);
        }
      }
    }

    checkOnboarding();

    return () => {
      active = false;
    };
  }, []);

  // Comprobar sesión de Supabase.
  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) showError(error);

      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, next) => {
        setSession(next);
      });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Finalizar recuperación de contraseña.
  async function finishRecovery() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setRecovery(false);
  }

  // Guardar que el onboarding fue completado.
  async function completeOnboarding() {
    try {
      await AsyncStorage.setItem(
        'puntua_onboarding_completed',
        'true'
      );
    } catch (error) {
      console.error('Error al guardar onboarding:', error);
    }

    setOnboardingCompleted(true);
  }

  // Pantalla de carga.
  if (loading || onboardingCompleted === null || (!fontsLoaded && !fontError)) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
        <PrismaMark compact />
        <ActivityIndicator accessibilityLabel="Cargando PUNTUA" color={prisma.lime} />
      </View>
    );
  }

  // Mostrar onboarding si todavía no se completó.
  if (!onboardingCompleted) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <OnboardingScreen onComplete={completeOnboarding} />
      </SafeAreaProvider>
    );
  }

  // Navegación principal.
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NavigationContainer theme={navigationTheme}
        key={
          recovery
            ? 'recovery'
            : session
              ? 'user'
              : 'guest'
        }
      >
        {recovery ? (
          <ResetStack.Navigator screenOptions={navOptions}>
            <ResetStack.Screen
              name="Reset"
              options={{ title: 'Restablecer contraseña' }}
            >
              {() => <Reset finish={finishRecovery} />}
            </ResetStack.Screen>
          </ResetStack.Navigator>
        ) : session ? (
          <UserStack.Navigator screenOptions={navOptions}>
            <UserStack.Screen
              name="Home"
              options={{ title: 'Inicio' }}
            >
              {({ navigation }) => (
                <Home session={session}
                  openDiagnostic={() => navigation.navigate('Diagnostic')}
                  openProfile={() => navigation.navigate('Profile')} />
              )}
            </UserStack.Screen>

            <UserStack.Screen name="Diagnostic" options={{ title: 'Diagnóstico inicial' }}>
              {({ navigation }) => <DiagnosticaScreen userId={session.user.id} onFinish={() => navigation.popTo('Home')} />}
            </UserStack.Screen>

            <UserStack.Screen
              name="Profile"
              options={{ title: 'Mi perfil' }}
            >
              {() => <Profile session={session} />}
            </UserStack.Screen>
          </UserStack.Navigator>
        ) : (
          <GuestStack.Navigator screenOptions={navOptions}>
            <GuestStack.Screen
              name="Login"
              component={Login}
              options={{ title: 'Acceder' }}
            />

            <GuestStack.Screen
              name="Register"
              component={Register}
              options={{ title: 'Registro' }}
            />

            <GuestStack.Screen
              name="Forgot"
              options={{ title: 'Recuperación' }}
            >
              {() => <Forgot setRecovery={setRecovery} />}
            </GuestStack.Screen>

            <GuestStack.Screen name="Diagnostic" options={{ title: 'Diagnóstico inicial' }}>
              {({ navigation }) => <DiagnosticaScreen onFinish={() => navigation.reset({
                index: 0, routes: [{ name: 'Home' }],
              })} />}
            </GuestStack.Screen>
            <GuestStack.Screen name="Home" options={{ title: 'Inicio' }}>
              {({ navigation }) => (
                <Home openDiagnostic={() => navigation.navigate('Diagnostic')}
                  exitGuest={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })} />
              )}
            </GuestStack.Screen>
          </GuestStack.Navigator>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

// --------------------------------------------------
// CONFIGURACIÓN DE NAVEGACIÓN
// --------------------------------------------------

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: prisma.accentInk,
    background: prisma.crystal,
    card: prisma.crystal,
    text: prisma.obsidian,
    border: prisma.lavender,
    notification: prisma.violet,
  },
};

const navOptions = {
  headerStyle: { backgroundColor: prisma.crystal },
  headerTintColor: prisma.obsidian,
  headerTitleStyle: { fontFamily: fonts.strong, fontSize: size.body },
  contentStyle: { backgroundColor: prisma.crystal },
};

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: prisma.artwork, justifyContent: 'center', alignItems: 'center', gap: space.lg },
  content: {
    width: '100%', maxWidth: 550, alignSelf: 'center', flexGrow: 1, justifyContent: 'center',
    paddingHorizontal: space.lg, paddingVertical: space.xxl, gap: space.lg,
  },
  card: { ...ui.card, ...shadow, padding: space.xl, borderRadius: radius.xl },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  title: { ...ui.title, flexShrink: 1 },
  subtitle: { ...ui.body, color: prisma.muted, marginBottom: space.xl },
  field: { marginBottom: space.lg },
  label: { ...ui.caption, color: prisma.obsidian, marginBottom: space.xs },
  input: ui.input,
  action: { marginTop: space.sm },
  link: { ...ui.label, color: prisma.accentInk, textAlign: 'center', paddingVertical: space.md, marginTop: space.xs },
  paragraph: { ...ui.body, marginBottom: space.md },
  note: { ...ui.caption, marginTop: space.lg },
});
