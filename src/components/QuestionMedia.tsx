import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../theme/ThemeProvider';
import { Action, VisualModal, useVisualStyles } from './PuntuaVisualUI';

const validPath = /^[a-f0-9]{64}\.(png|jpg|webp)$/;
const bucket = 'puntua-question-media';

function Figure({ path, label, insideOption, onStatusChange }: {
  path: string; label: string; insideOption: boolean; onStatusChange?: (path: string, ready: boolean) => void;
}) {
  const { colors } = useTheme();
  const S = useVisualStyles();
  const { width, height } = useWindowDimensions();
  const [zoom, setZoom] = useState(false);
  const [scale, setScale] = useState(1);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ratio, setRatio] = useState(1.5);
  const [loading, setLoading] = useState(true);
  const uri = validPath.test(path) ? supabase?.storage.from(bucket).getPublicUrl(path).data.publicUrl : undefined;

  useEffect(() => {
    let active = true;
    if (uri) Image.getSize(uri, (w, h) => {
      if (active && w > 0 && h > 0) setRatio(w / h);
    }, () => {});
    return () => { active = false; };
  }, [uri, attempt]);

  const zoomWidth = Math.min(400, width - 48) * scale;
  const image = (large: boolean) => <Image key={String(attempt)} source={{ uri }} resizeMode="contain"
    accessibilityLabel={label} style={{ width: large ? zoomWidth : '100%', height: large ? zoomWidth / ratio : Math.min(260, (width - 48) / ratio),
      backgroundColor: colors.cream, borderRadius: 8 }}
    onLoad={() => { setLoading(false); onStatusChange?.(path, true); }} onError={() => {
      setLoading(false); setFailed(true); onStatusChange?.(path, false);
    }} />;

  return <View style={{ gap: 4, width: '100%' }}>
    {uri && !failed ? <>
      {insideOption ? <>{image(false)}
        <Pressable accessibilityRole="button" accessibilityLabel={'Ampliar ' + label} style={{ alignSelf: 'flex-start', backgroundColor: colors.surfaceSecondary, padding: 8, borderRadius: 8 }} onPress={event => {
          event.stopPropagation(); setScale(1); setZoom(true);
        }}><Text style={[S.strong, { color: colors.accentText }]}>Ampliar imagen</Text></Pressable>
      </> : <><Pressable accessibilityRole="button" accessibilityLabel={'Ampliar ' + label} onPress={event => {
        event.stopPropagation(); setScale(1); setZoom(true);
      }}>{image(false)}</Pressable>
      <Text style={S.small}>Toca la imagen para ampliarla</Text></>}
      {loading && <ActivityIndicator color={colors.primary} />}
    </> : <>
      <Text accessibilityRole="alert" style={[S.small, { color: colors.error }]}>No se pudo cargar la imagen de la pregunta.</Text>
      <Pressable accessibilityRole="button" onPress={event => {
        event.stopPropagation(); setFailed(false); setLoading(true); onStatusChange?.(path, false); setAttempt(n => n + 1);
      }}><Text style={[S.strong, { color: colors.accentText }]}>Reintentar imagen</Text></Pressable>
    </>}
    {zoom && <VisualModal title={label} visible={zoom} onClose={() => setZoom(false)}
      actions={<><View style={S.row}>
        <Action label="−" accessibilityLabel="Reducir imagen" disabled={scale <= 1} expand onPress={() => setScale(n => Math.max(1, n - 0.5))} />
        <Action label="+" accessibilityLabel="Ampliar imagen" disabled={scale >= 3} expand onPress={() => setScale(n => Math.min(3, n + 0.5))} />
      </View><Action label="Cerrar imagen" onPress={() => setZoom(false)} /></>}>
      <ScrollView horizontal style={{ maxHeight: height * .55 }}><ScrollView nestedScrollEnabled style={{ maxHeight: height * .55 }}>
        {uri && image(true)}
      </ScrollView></ScrollView>
    </VisualModal>}
  </View>;
}

export function QuestionMedia({ paths, label, insideOption = false, onStatusChange }: {
  paths?: readonly string[]; label: string; insideOption?: boolean; onStatusChange?: (path: string, ready: boolean) => void;
}) {
  if (!paths?.length) return null;
  return <View style={{ width: '100%', gap: 8 }}>
    {paths.map((path, index) => <Figure key={path + index} path={path} label={label + ' ' + (index + 1)} insideOption={insideOption} onStatusChange={onStatusChange} />)}
  </View>;
}
