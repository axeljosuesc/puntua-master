import { knowledgeAreaIds, knowledgeAreas } from './knowledgeAreas';
import type { Rank, RankName } from '../types/puntuaVisual';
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
