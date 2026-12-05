import { academicColors, prisma } from '../prisma';
import { knowledgeAreaIds, knowledgeAreas } from './knowledgeAreas';
import type { Mission, Rank, RankName, ShopItem } from '../types/puntuaVisual';
export const demoBalance = 850; // Solo visual. No es el saldo del usuario.
export const subjects = knowledgeAreaIds.map(id => {
  const { title, color, component } = knowledgeAreas[id];
  return { id: component, title, color };
});
export const ranks: Record<RankName,Rank> = {
 Postulante:{code:'01',name:'Postulante',description:'Necesitas estudiar mucho y reforzar tus conocimientos básicos.'},
 Aspirante:{code:'02',name:'Aspirante',description:'Estás comenzando a mejorar. Continúa practicando.'},
 Competidor:{code:'03',name:'Competidor',description:'Tienes una buena base, pero todavía debes reforzar algunos conocimientos.'},
 Candidato:{code:'04',name:'Candidato',description:'Estás avanzando hacia una preparación académica sólida.'},
 Destacado:{code:'05',name:'Destacado',description:'Tienes un nivel elevado de preparación. Refuerza tus últimos puntos débiles.'},
 Sobresaliente:{code:'06',name:'Sobresaliente',description:'¡Estás listo para tu examen! Mantén tus conocimientos y sigue practicando.'},
};
export const shop: readonly ShopItem[] = [
 {id:'fifty',title:'50/50',description:'Elimina dos respuestas incorrectas.',price:100,category:'comodin',accent:academicColors.language},
 {id:'hint',title:'Pista',description:'Obtén una pista para resolver una pregunta.',price:80,category:'comodin',accent:academicColors.social},
 {id:'swap',title:'Cambio de pregunta',description:'Sustituye la pregunta actual por otra.',price:120,category:'comodin',accent:academicColors.abstract},
 {id:'streak',title:'Protección de racha',description:'Protege un día de racha.',price:200,category:'comodin',accent:academicColors.language},
 {id:'xp',title:'Multiplicador XP',description:'Duplica la experiencia obtenida.',price:250,category:'comodin',accent:prisma.violet},
 {id:'common',title:'Cofre común',description:'Recompensas por definir.',price:150,category:'cofre',accent:academicColors.abstract},
 {id:'special',title:'Cofre especial',description:'Recompensas por definir.',price:250,category:'cofre',accent:prisma.violet},
 {id:'superior',title:'Cofre superior',description:'Recompensas por definir.',price:500,category:'cofre',accent:academicColors.social},
];
export const missions: readonly Mission[] = [
 {id:'d1',title:'Completa una prueba',description:'Finaliza una evaluación.',group:'daily',current:0,goal:1,sucres:20,xp:30,symbol:'▤'},
 {id:'d2',title:'Responde 10 preguntas',description:'Practica con preguntas académicas.',group:'daily',current:4,goal:10,sucres:20,xp:30,symbol:'?'},
 {id:'d3',title:'Estudia durante 15 minutos',description:'Dedica tiempo a tu preparación.',group:'daily',current:7,goal:15,sucres:20,xp:30,symbol:'◷'},
 {id:'w1',title:'Completa 5 pruebas',description:'Finaliza cinco evaluaciones.',group:'weekly',current:1,goal:5,sucres:100,xp:150,symbol:'★'},
 {id:'w2',title:'Consigue un 80 % de precisión',description:'Mejora el porcentaje de aciertos.',group:'weekly',current:60,goal:80,unit:'%',sucres:120,xp:180,symbol:'◎'},
 {id:'w3',title:'Practica 3 componentes diferentes',description:'Explora distintas áreas de conocimiento.',group:'weekly',current:1,goal:3,sucres:150,xp:200,symbol:'▥'},
 {id:'s1',title:'Completa 100 preguntas',description:'Avanza con constancia.',group:'special',current:35,goal:100,prize:'Cofre especial',xp:300,symbol:'✦'},
];
