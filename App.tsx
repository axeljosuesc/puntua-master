import { themedStyles, ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { haptic } from './src/utils/haptics';

import React, { useEffect, useMemo, useRef, useState } from 'react';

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

import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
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
import { createUI, fontAssets, fonts, radius, shadow, size, space, useUI } from './src/prisma';

import { loadDiagnostic } from './src/data/diagnostic';
import { diagnosticDestination } from './src/data/diagnosticStatus';
import { AuthProvider,useAuth } from './src/auth/AuthProvider';
import { changePassword, closeSession, register, signIn, cooldown, limited, Purpose, recoveryKey, remaining, sendCode, verify } from './src/auth/service';
import OnboardingScreen from './src/screens/OnboardingScreen';

import DiagnosticaScreen from './src/screens/DiagnosticaScreen';
import PuntuaVisualNavigator, { type VisualRoutes } from './src/navigation/PuntuaVisualNavigator';

// --------------------------------------------------
// TIPOS Y NAVEGACIÓN
// --------------------------------------------------

type GuestRoutes = {
  GuestEntry: undefined;
  ConfirmEmail: {email:string};
  Login: undefined;
  Register: undefined;
  Forgot: undefined;
  Diagnostic: undefined;
  Home: undefined;
  HubVisual: { initial: keyof VisualRoutes };
};

type UserRoutes = {
  Entry: undefined;
  Home: undefined;
  HubVisual: { initial: keyof VisualRoutes };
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
    limited(error) ? 'Demasiadas solicitudes. Espera antes de volver a intentar.' : error instanceof Error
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
  const styles = useStyles();
  const ui = useUI();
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
  allowReveal?: boolean;
  email?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>

      <View>
        <TextInput
          style={[styles.input, props.allowReveal && styles.revealInput]}
          placeholder={props.label}
          placeholderTextColor={colors.textMuted}
          value={props.value}
          onChangeText={props.setValue}
          secureTextEntry={props.password && !visible}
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
        {props.password && props.allowReveal && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            style={styles.revealButton}
            onPress={() => setVisible(current => !current)}
          >
            <View style={styles.eye}><View style={styles.pupil} /></View>
            {visible && <View style={styles.eyeSlash} />}
          </TouchableOpacity>
        )}
      </View>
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
  onPress: () => void | Promise<void>;
  busy?: boolean;
  secondary?: boolean;
}) {
  const styles = useStyles();
  const locked = useRef(false);
  async function press() {
    if (locked.current || busy) return;
    locked.current = true;
    try { await onPress(); } finally { locked.current = false; }
  }
  return (
    <View style={styles.action}>
      <ContinueButton label={label} busy={busy} secondary={secondary} onPress={press} />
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
  const styles = useStyles();
  return (
    <TouchableOpacity
      onPress={() => { void haptic(); onPress(); }}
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
  const {setGuest,setReady}=useAuth();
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
      const { error } = await signIn(email.trim().toLowerCase(),password);

      if (error?.code === "email_not_confirmed") { navigation.navigate("ConfirmEmail",{email:email.trim().toLowerCase()}); return; }
      if (error) throw error;
      setGuest(false);
      setReady(true);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Iniciar sesión"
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
        allowReveal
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
        label="¿No tienes cuenta? Regístrate"
        onPress={() => navigation.navigate('Register')}
      />

      <LinkText
  label="Entrar como invitado"
  onPress={() => {setGuest(true); navigation.navigate('GuestEntry');}}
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
      const { data, error } = await register(email.trim().toLowerCase(),password,name.trim());

      if (error) throw error;

      if (!data.session) {
        const address=email.trim().toLowerCase();
        cooldown(address,'email');
        navigation.replace('ConfirmEmail',{email:address});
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

function OtpScreen({ purpose, address = '' }: { purpose: Purpose; address?: string }) {
  const styles = useStyles();
  const {setRecovery,setChecking,setReady,setGuest} = useAuth();
  const [email,setEmail] = useState(address);
  const [token,setToken] = useState('');
  const [sent,setSent] = useState(Boolean(address));
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [,tick] = useState(0);
  const lock = useRef(false);
  const normalized = email.trim().toLowerCase();
  const wait = remaining(normalized,purpose);
  useEffect(() => {
    if (!wait) return;
    const timer = setInterval(() => tick(n => n+1), 500);
    return () => clearInterval(timer);
  },[wait]);
  async function submit(check: boolean) {
    if (lock.current || (!check && wait)) return;
    if (!emailPattern.test(normalized)) return setMessage('Escribe un correo válido.');
    if (check && !/^\d{6}$/.test(token.trim())) return setMessage('Introduce los 6 dígitos del código.');
    lock.current=true; setBusy(true); setMessage('');
    try {
      if (check) {
        setChecking(true);
        if (purpose === 'recovery') await AsyncStorage.setItem(recoveryKey,'pending');
        const session = await verify(normalized,token.trim(),purpose);
        if (purpose === 'recovery') {
          setRecovery(true);
          await AsyncStorage.setItem(recoveryKey,session.user.id);
        }
        setGuest(false); setReady(true);
      } else {
        await sendCode(normalized,purpose);
        setSent(true); setMessage('Revisa tu correo para obtener el código.');
      }
    } catch(e) {
      if (limited(e)) cooldown(normalized,purpose);
      setMessage(limited(e) ? 'Demasiadas solicitudes. Espera antes de volver a intentar.' :
        check ? 'No se pudo verificar. Comprueba el código, su vigencia y tu conexión.' :
        'No se pudo enviar el correo. Revisa tu conexión y vuelve a intentar.');
    } finally {
      setChecking(false); lock.current=false; setBusy(false);
    }
  }
  return <Layout title={purpose === 'email' ? 'Confirmar correo' : 'Recuperar contraseña'}>
    {sent ? <Text style={styles.paragraph}>{normalized}</Text> : <Field label="Correo electrónico" email value={email} setValue={setEmail}/>}
    {sent && <><Field label="Código de 6 dígitos" value={token} setValue={setToken}/>
      <Action label="Verificar código" busy={busy} onPress={() => submit(true)}/></>}
    {wait ? <Text accessibilityRole="text" style={styles.note}>Podrás solicitar otro código en {wait} s.</Text> :
      <Action label={sent ? 'Reenviar código' : 'Enviar código'} secondary busy={busy} onPress={() => submit(false)}/>}
    {!!message && <Text accessibilityRole="alert" style={styles.note}>{message}</Text>}
  </Layout>;
}

function Reset({
  finish,
}: {
  finish: () => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);

  const [changed,setChanged] = useState(false);
  async function submit() {
    if (changed) {
      try { await finish(); } catch(e) { showError(e); }
      return;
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
        'No coinciden.'
      );
    }

    setBusy(true);

    try {
      const { error } = await changePassword(password);

      if (error) throw error;

      setChanged(true);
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
        label={changed ? "Contraseña actualizada · cerrar sesión" : "Guardar contraseña"}
        onPress={submit}
        busy={busy}
      />
    </Layout>
  );
}

// --------------------------------------------------
// PANTALLA: INICIO
// --------------------------------------------------

function Home({ session, openDiagnostic, openVisual, exitGuest }: {
  session?: Session;
  openDiagnostic: () => void;
  openVisual: (section: keyof VisualRoutes) => void;
  exitGuest?: () => void;
}) {
  const styles = useStyles();
  return (
    <Layout
      compact
      title="Bienvenido a PUNTUA"
      subtitle="Tu acompañamiento académico preuniversitario."
    >
      <Text style={styles.paragraph}>
        {session ? 'Cuenta: ' + session.user.email : 'Modo invitado'}
      </Text>

      <Action label="Evaluación diagnóstica" onPress={openDiagnostic} />
      <Action label="Libro de aprendizaje" onPress={() => openVisual('Libro')} />
      <Action label="Misiones" onPress={() => openVisual('Misiones')} />
      <Action label="Tienda" onPress={() => openVisual('Tienda')} />
      <Action label="Ver mi perfil" onPress={() => openVisual('Perfil')} />

      {session ? (
        <Action label="Cerrar sesión" secondary onPress={async () => {
          const { error } = await closeSession();
          if (error) showError(error);
        }} />
      ) : (
        <Action label="Volver al acceso" secondary onPress={() => exitGuest?.()} />
      )}
    </Layout>
  );
}

// --------------------------------------------------
// APLICACIÓN PRINCIPAL
// --------------------------------------------------

function AcademicEntry({userId,navigation}:{userId:string;navigation:NativeStackScreenProps<UserRoutes,'Entry'>['navigation']}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [retry,setRetry]=useState(0);
  const [failed,setFailed]=useState(false);
  const {setGuest}=useAuth();
  useEffect(()=>{
    let active=true;
    void diagnosticDestination(userId).then(route => {
      if (!active) return;
      if (route === 'Home') navigation.replace('HubVisual', { initial: 'Libro' });
      else navigation.replace('Diagnostic');
    }).catch(() => { if (active) setFailed(true); });
    return ()=>{active=false;};
  },[userId,navigation,retry]);
  return <Layout title="Progreso diagnóstico">{failed ? <>
    <Text style={styles.note}>No se pudo consultar tu progreso.</Text>
    <Action label="Reintentar" onPress={()=>{setFailed(false); setRetry(n=>n+1);}}/>
    <Action label="Acceder al modo invitado" secondary onPress={()=>setGuest(true)}/>
  </> : <ActivityIndicator color={colors.primary} />}</Layout>;
}

function GuestEntry({ navigation }: NativeStackScreenProps<GuestRoutes, 'GuestEntry'>) {
  const { colors } = useTheme();
  useEffect(() => {
    let active = true;
    void loadDiagnostic().then(record => {
      if (!active) return;
      if (record && 'completedAt' in record) navigation.replace('HubVisual', { initial: 'Libro' });
      else navigation.replace('Diagnostic');
    }).catch(() => { if (active) navigation.replace('Diagnostic'); });
    return () => { active = false; };
  }, [navigation]);
  return <Layout title="Progreso diagnóstico"><ActivityIndicator color={colors.primary} /></Layout>;
}

export default function App(){return <ThemeProvider><AuthProvider><Root/></AuthProvider></ThemeProvider>;}
function Root() {
  const styles = useStyles();
  const { colors, mode } = useTheme();
  const navigationTheme = useMemo(() => ({
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: { primary: colors.primary, background: colors.background, card: colors.navigationBackground,
      text: colors.textPrimary, border: colors.border, notification: colors.reward },
  }), [colors, mode]);
  const navOptions = useMemo(() => ({
    headerStyle: { backgroundColor: colors.navigationBackground },
    headerTintColor: colors.textPrimary,
    headerTitleStyle: { fontFamily: fonts.strong, fontSize: size.body },
    contentStyle: { backgroundColor: colors.background },
  }), [colors]);
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const {session,recovery,setRecovery,setGuest}=useAuth();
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

  // Finalizar recuperación de contraseña.
  async function finishRecovery() {
    const { error } = await closeSession();

    if (error) throw error;

    await AsyncStorage.removeItem(recoveryKey);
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
  if (onboardingCompleted === null || (!fontsLoaded && !fontError)) {
    return (
      <View style={styles.loading}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <PrismaMark compact />
        <ActivityIndicator accessibilityLabel="Cargando PUNTUA" color={colors.primary} />
      </View>
    );
  }

  // Mostrar onboarding si todavía no se completó.
  if (!onboardingCompleted) {
    return (
      <SafeAreaProvider>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <OnboardingScreen onComplete={completeOnboarding} />
      </SafeAreaProvider>
    );
  }

  // Navegación principal.
  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <NavigationContainer theme={navigationTheme}
        key={
          recovery
            ? 'recovery'
            : session
              ? session.user.id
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
            <UserStack.Screen name="Entry" options={{headerShown:false}}>{({navigation})=><AcademicEntry userId={session.user.id} navigation={navigation}/>}</UserStack.Screen>
            <UserStack.Screen
              name="Home"
              options={{ title: 'Inicio' }}
            >
              {({ navigation }) => (
                <Home session={session}
                  openDiagnostic={() => navigation.navigate('Diagnostic')}
                  openVisual={(initial) => navigation.navigate('HubVisual', { initial })} />
              )}
            </UserStack.Screen>

            <UserStack.Screen name="Diagnostic" options={{ title: 'Diagnóstico inicial' }}>
              {({ navigation }) => <DiagnosticaScreen userId={session.user.id} onFinish={() => navigation.reset({index:0,routes:[{name:'HubVisual',params:{initial:'Libro'}}]})} />}
            </UserStack.Screen>

            <UserStack.Screen name="HubVisual" options={{ headerShown: false }}>
              {({ route, navigation }) => <PuntuaVisualNavigator key={session.user.id}
                userId={session.user.id} initial={route.params.initial}
                onAccount={() => navigation.navigate('Home')}
                onExit={() => { void closeSession().then(({ error }) => { if (error) showError(error); }).catch(showError); }} />}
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
              {() => <OtpScreen purpose="recovery" />}
            </GuestStack.Screen>

            <GuestStack.Screen name="ConfirmEmail" options={{title:"Confirmar correo"}}>{({route})=><OtpScreen purpose="email" address={route.params.email}/>}</GuestStack.Screen>
            <GuestStack.Screen name="GuestEntry" component={GuestEntry} options={{ headerShown: false }} />
            <GuestStack.Screen name="Diagnostic" options={{ title: 'Diagnóstico inicial' }}>
              {({ navigation }) => <DiagnosticaScreen onFinish={() => navigation.reset({
                index: 0, routes: [{ name: 'HubVisual', params: { initial: 'Libro' } }],
              })} />}
            </GuestStack.Screen>
            <GuestStack.Screen name="Home" options={{ title: 'Inicio' }}>
              {({ navigation }) => (
                <Home openDiagnostic={() => navigation.navigate('Diagnostic')}
                  openVisual={(initial) => navigation.navigate('HubVisual', { initial })}
                  exitGuest={() => {setGuest(false); navigation.reset({ index: 0, routes: [{ name: 'Login' }] });}} />
              )}
            </GuestStack.Screen>
            <GuestStack.Screen name="HubVisual" options={{ headerShown: false }}>
              {({ route, navigation }) => <PuntuaVisualNavigator initial={route.params.initial}
                onAccount={() => navigation.navigate('Home')}
                onExit={() => { setGuest(false); navigation.reset({ index: 0, routes: [{ name: 'Login' }] }); }} />}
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

const useStyles = themedStyles(colors => {
  const ui = createUI(colors);
  return StyleSheet.create({
    loading: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', gap: space.lg },
    content: {
      width: '100%', maxWidth: 550, alignSelf: 'center', flexGrow: 1, justifyContent: 'center',
      paddingHorizontal: space.lg, paddingVertical: space.xxl, gap: space.lg,
    },
    card: { ...ui.card, ...shadow, padding: space.xl, borderRadius: radius.xl },
    sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
    title: { ...ui.title, flexShrink: 1 },
    subtitle: { ...ui.body, color: colors.textMuted, marginBottom: space.xl },
    field: { marginBottom: space.lg },
    label: { ...ui.caption, color: colors.textPrimary, marginBottom: space.xs },
    input: ui.input,
    revealInput: { paddingRight: 52 },
    revealButton: { position: 'absolute', right: 1, top: 1, bottom: 1, width: 48,
      alignItems: 'center', justifyContent: 'center' },
    eye: { width: 18, height: 18, borderWidth: 2, borderColor: colors.textPrimary,
      borderTopLeftRadius: 14, borderBottomRightRadius: 14, borderTopRightRadius: 2,
      borderBottomLeftRadius: 2, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' },
    pupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textPrimary },
    eyeSlash: { position: 'absolute', width: 26, height: 2, backgroundColor: colors.textPrimary,
      transform: [{ rotate: '45deg' }] },
    action: { marginTop: space.sm },
    link: { ...ui.label, color: colors.accentText, textAlign: 'center', paddingVertical: space.md, marginTop: space.xs },
    paragraph: { ...ui.body, marginBottom: space.md },
    note: { ...ui.caption, marginTop: space.lg },
  });
});
