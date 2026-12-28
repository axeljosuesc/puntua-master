import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { loadAvatar, PhotoError, pickAvatar, removeAvatar, saveAvatar, type Preview } from '../data/avatarService';
import { useTheme } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';
import { Action, VisualModal, useVisualStyles } from './PuntuaVisualUI';

type Stage = 'options' | 'preview' | 'delete';

export function ProfileAvatar({ userId, initials }: { userId?: string; initials: string }) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [imageAttempt, setImageAttempt] = useState(0);
  const [stage, setStage] = useState<Stage>();
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const revision = useRef(0);
  const renewedAfterImageError = useRef(false);

  const refresh = useCallback((recoveringImage = false) => {
    if (!userId || lock.current) return;
    if (!recoveringImage) renewedAfterImageError.current = false;
    const request = ++revision.current;
    setBusy(true);
    setMessage('');
    void loadAvatar(userId).then(photo => {
      if (request !== revision.current) return;
      setUri(photo);
      setImageAttempt(attempt => attempt + 1);
      setBroken(false);
    }).catch(failure => {
      if (request === revision.current) {
        setBroken(true);
        setMessage(failure instanceof PhotoError ? failure.message : 'Foto no disponible.');
      }
    }).finally(() => {
      if (request === revision.current) setBusy(false);
    });
  }, [userId]);

  useFocusEffect(useCallback(() => {
    refresh();
    return () => { revision.current++; };
  }, [refresh]));

  function close() {
    if (lock.current) return;
    setStage(undefined);
    setPreview(undefined);
    setError('');
  }

  async function run(action: 'camera' | 'library' | 'save' | 'remove') {
    if (!userId || lock.current) return;
    lock.current = true;
    revision.current++;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (action === 'camera' || action === 'library') {
        const selected = await pickAvatar(action === 'camera');
        if (selected) {
          setPreview(selected);
          setStage('preview');
        }
        return;
      }
      if (action === 'save') {
        if (!preview) return;
        await saveAvatar(userId, preview);
        setUri(preview.uri);
        setMessage('Foto actualizada.');
      } else {
        await removeAvatar(userId);
        setUri(null);
        setMessage('Foto eliminada.');
      }
      renewedAfterImageError.current = false;
      setBroken(false);
      setStage(undefined);
      setPreview(undefined);
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : {
        camera: 'No se pudo abrir la cámara. Comprueba su disponibilidad y permisos.',
        library: 'No se pudo leer la foto. Revisa el acceso a la galería o elige otra imagen.',
        save: 'No se pudo guardar la foto. Vuelve a intentarlo.',
        remove: 'No se pudo eliminar la foto. Vuelve a intentarlo.',
      }[action]);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const avatar = uri && !broken ? (
    <Image key={imageAttempt} source={{ uri }} resizeMode="cover" style={styles.avatar}
      onLoad={() => { renewedAfterImageError.current = false; }}
      onError={() => {
        if (uri.startsWith('https://') && !renewedAfterImageError.current) {
          renewedAfterImageError.current = true;
          refresh(true);
          return;
        }
        setBroken(true);
        setMessage('Foto no disponible.');
      }} />
  ) : <Text style={[S.title, { color: colors.primaryText }]}>{initials}</Text>;

  return (
    <View style={styles.column}>
      <Pressable disabled={!userId || busy} accessibilityRole={userId ? 'button' : 'image'}
        accessibilityLabel={userId ? 'Editar foto de perfil' : initials} accessibilityState={{ busy }}
        onPress={() => { void haptic(); setStage('options'); }}
        style={[styles.avatar, { backgroundColor: colors.primary }]}>
        {avatar}
        {!!userId && <View style={[styles.edit, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          {busy ? <ActivityIndicator size="small" color={colors.accentText} />
            : <Text style={{ fontSize: 18, color: colors.accentText }}>✎</Text>}
        </View>}
      </Pressable>
      {broken && <Pressable accessibilityRole="button" disabled={busy} onPress={() => refresh()}
        style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={[S.small, { color: colors.accentText }]}>Reintentar</Text>
      </Pressable>}
      {stage && <VisualModal visible sheet title={stage === 'delete' ? '¿Eliminar la foto?' : 'Foto de perfil'}
        onClose={close} actions={<Action secondary label="✕  Cancelar" disabled={busy} onPress={close} />}>
        {stage === 'options' && <>
          <Action secondary label="▧  Elegir desde la galería" disabled={busy} onPress={() => void run('library')} />
          <Action secondary label="📷  Tomar una fotografía" disabled={busy} onPress={() => void run('camera')} />
          {uri && <Action secondary label="🗑︎  Eliminar fotografía" disabled={busy} onPress={() => { setError(''); setStage('delete'); }} />}
        </>}
        {stage === 'preview' && preview && <>
          <Image source={{ uri: preview.uri }} resizeMode="cover" style={styles.preview} accessibilityLabel="Vista previa" />
          <Action label="Guardar foto" disabled={busy} onPress={() => void run('save')} />
        </>}
        {stage === 'delete' && <>
          <Text style={S.body}>Volverás a ver tus iniciales en todos tus dispositivos.</Text>
          <Action label="Eliminar foto" disabled={busy} onPress={() => void run('remove')} />
        </>}
        {busy && <ActivityIndicator color={colors.accentText} />}
        {!!error && <Text accessibilityRole="alert" style={[S.body, { color: colors.error }]}>{error}</Text>}
      </VisualModal>}
      {!!message && <Text accessibilityLiveRegion="polite" style={[S.small, { textAlign: 'center' }]}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: 78, alignItems: 'center', gap: 6 },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  edit: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, position: 'absolute', bottom: 0, right: 0,
    alignItems: 'center', justifyContent: 'center' },
  preview: { width: 160, height: 160, borderRadius: 80, alignSelf: 'center', marginVertical: 12 },
});
