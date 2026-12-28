import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { planRoute, type Topic } from '../data/adaptiveEngine';
import { loadPath } from '../data/learningPath';
import { learningComponents, questionCount } from '../data/learningQuiz';
import { components } from '../data/diagnosticComponents';
import type { LearningComponent, QuizRequest } from '../types/quiz';
import { useTheme } from '../theme/ThemeProvider';
import { subjectArtwork } from './AcademicArtwork';
import { Nebou } from './PrismaArtwork';
import { Action, Section, SucreIcon, useVisualStyles } from './PuntuaVisualUI';

const name = (id: LearningComponent) => components.find(s => s.id === id)!.label;
const title = (topic: Pick<Topic,'subject'|'block'>) => [topic.subject,topic.block].filter(Boolean).join(' · ');

export function LearningPath({ userId, free, open }: {
  userId?: string; free: boolean; open: (request: QuizRequest) => void;
}) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const [area, setArea] = useState<LearningComponent>('math');
  const [snapshot,setSnapshot] = useState<Awaited<ReturnType<typeof loadPath>>>();
  const [failed,setFailed] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (!active || reduce) return;
      opacity.setValue(.6);
      Animated.timing(opacity,{toValue:1,duration:180,useNativeDriver:true}).start();
    }).catch(() => {});
    return () => { active = false; opacity.stopAnimation(); opacity.setValue(1); };
  },[opacity,snapshot,free]);
  const [expanded,setExpanded] = useState(false);
  const [retry,setRetry] = useState(0);
  const reload = useCallback(() => {
    let active = true;
    setFailed(false);
    if (retry === 0) setSnapshot(undefined);
    void loadPath(userId).then(result => { if (active) setSnapshot(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [userId,retry]);
  useFocusEffect(reload);

  function launch(topic: Topic) {
    open({mode:'specialty', component:topic.component,
      focus: topic.available ? {subject:topic.subject,block:topic.block} : undefined});
  }
  const status = failed ? <Action secondary label="Reintentar carga de temas" onPress={() => setRetry(value => value + 1)} />
    : !snapshot ? <Text style={S.small}>Consultando tu progreso…</Text>
    : snapshot.notice ? <Text style={S.small}>{snapshot.notice}</Text> : null;
  const topics = snapshot?.topics.filter(t => t.component === area && t.available) ?? [];
  if (free) return <>
    <Section title="Elige un área" />
    <View style={[S.row,{flexWrap:'wrap'}]}>
      {learningComponents.map(id => <Action key={id} label={name(id)} selected={area===id} onPress={() => setArea(id)} />)}
    </View>
    <Action label={'Practicar ' + name(area)} onPress={() => open({mode:'specialty',component:area})} />
    {status}
    {!!topics.length && <Section title="Contenidos" />}
    {topics.map(t => <Action key={JSON.stringify([t.subject,t.block])} secondary
      label={(title(t) || name(area)) + (t.available < questionCount ? ' · con preguntas del área' : '')}
      onPress={() => launch(t)} />)}
  </>;

  if (failed || !snapshot) return status;
  const route = planRoute(snapshot);
  return <>
    {status}
    <View style={S.row}>
      <Nebou pose="learning" diameter={82} />
      <View style={S.flex}>
        <Text style={S.heading}>Tu próximo paso</Text>
        <Text style={S.body}>La ruta se ajusta después de cada práctica.</Text>
      </View>
    </View>
    {!route.length && <Text style={S.small}>Faltan preguntas para completar una práctica por área.</Text>}
    <Animated.View style={{opacity}}>
    {route.map((item,i) => {
      const accent = components.find(s => s.id === item.component)!.color;
      return <View key={JSON.stringify([item.component,item.subject,item.block])}>
        {!!i && <View style={{marginLeft:27,width:4,height:18,backgroundColor:colors.border}} />}
        <View style={[S.row,{alignItems:'stretch'}]}>
          <View style={{alignItems:'center',width:58}}>
            <View style={{borderWidth:3,borderRadius:29,borderColor:accent,padding:5}}>
              <Image source={subjectArtwork[item.component]} resizeMode="contain" style={{width:42,height:42}} />
            </View>
            {i < route.length-1 && <View style={{width:4,flex:1,backgroundColor:colors.border}} />}
          </View>
          <View style={[S.panel,S.flex,!i && {borderColor:accent,borderWidth:2}]}>
            <Text style={S.small}>{i+1} · {item.kind} · {name(item.component)}</Text>
            <Text style={S.heading}>{title(item) || name(item.component)}</Text>
            <Text style={S.body}>{item.reason}</Text>
            {item.available > 0 && item.available < questionCount &&
              <Text style={S.small}>Incluye preguntas complementarias del área.</Text>}
            <Action label={i ? 'Practicar' : 'Continuar'} secondary={!!i} onPress={() => launch(item)} />
          </View>
        </View>
      </View>;
    })}
    </Animated.View>
    <Action label="Desafío · Simulacro general" onPress={() => open({mode:'general',component:null})} />
    {!!snapshot.history.length && <>
      <Section title="Actividades recientes" />
      {snapshot.history.slice(0,expanded ? 12 : 3).map(h =>
        <View key={h.id} style={S.panel}>
          <Text style={S.strong}>{h.block || h.subject || (h.component ? name(h.component) : 'Simulacro general')}</Text>
          <View style={S.row}>
            <Text style={[S.small,S.flex]}>{new Date(h.completed).toLocaleDateString()} · {h.percentage}%</Text>
            <SucreIcon /><Text style={S.strong}>+{h.sucres}</Text>
          </View>
          {h.component && <Action secondary label="Repasar" onPress={() => open({ mode:'specialty',
            component:h.component!,focus:h.block === null ? undefined : {subject:h.subject ?? '',block:h.block} })} />}
        </View>)}
      {snapshot.history.length > 3 && <Action secondary label={expanded?'Ver menos':'Ver más'} onPress={() => setExpanded(!expanded)} />}
    </>}
  </>;
}
