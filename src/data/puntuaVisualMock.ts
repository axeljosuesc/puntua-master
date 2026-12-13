import { knowledgeAreaIds, knowledgeAreas } from './knowledgeAreas';
import type { Mission, Rank, RankName } from '../types/puntuaVisual';
export const subjects = knowledgeAreaIds.map(id => {
  const { title, color, component } = knowledgeAreas[id];
  return { id: component, title, color };
});
export const ranks: Record<RankName,Rank> = {
 Postulante:{code:'1',name:'Postulante',description:'Lo más bajo. Probablemte te ira mal en el examen'},
 Aspirante:{code:'2',name:'Aspirante',description:''},
 Competidor:{code:'3',name:'Competidor',description:''},
 Candidato:{code:'4',name:'Candidato',description:''},
 Destacado:{code:'5',name:'Destacado',description:''},
 Sobresaliente:{code:'6',name:'Sobresaliente',description:'Lo más alto. Listo para dar tu examen'},
};
export const missions: readonly Mission[] = [
 {id:'d1',title:'Completa una prueba',description:'Finaliza una evaluación.',group:'daily',current:0,goal:1,sucres:20,xp:30,symbol:'▤'},
 {id:'d2',title:'Responde 10 preguntas',description:'Practica con preguntas académicas.',group:'daily',current:4,goal:10,sucres:20,xp:30,symbol:'?'},
 {id:'d3',title:'Estudia durante 15 minutos',description:'Dedica tiempo a tu preparación.',group:'daily',current:7,goal:15,sucres:20,xp:30,symbol:'◷'},
 {id:'w1',title:'Completa 5 pruebas',description:'Finaliza cinco evaluaciones.',group:'weekly',current:1,goal:5,sucres:100,xp:150,symbol:'★'},
 {id:'w2',title:'Consigue un 80 % de precisión',description:'Mejora el porcentaje de aciertos.',group:'weekly',current:60,goal:80,unit:'%',sucres:120,xp:180,symbol:'◎'},
 {id:'w3',title:'Practica 3 componentes diferentes',description:'Explora distintas áreas de conocimiento.',group:'weekly',current:1,goal:3,sucres:150,xp:200,symbol:'▥'},
 {id:'s1',title:'Completa 100 preguntas',description:'Avanza con constancia.',group:'special',current:35,goal:100,prize:'Cofre especial',xp:300,symbol:'✦'},
];
