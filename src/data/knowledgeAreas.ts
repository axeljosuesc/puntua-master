import { academicColors } from '../prisma';

export const knowledgeAreas = {
  matematicas: { title: 'Matemáticas', color: academicColors.math, component: 'math' },
  lengua_literatura: { title: 'Lengua y Literatura', color: academicColors.language, component: 'language' },
  ciencias_sociales: { title: 'Ciencias Sociales', color: academicColors.social, component: 'social' },
  ciencias_naturales: { title: 'Ciencias Naturales', color: academicColors.science, component: 'science' },
  razonamiento_abstracto: { title: 'Razonamiento Abstracto', color: academicColors.abstract, component: 'abstract' },
} as const;

export type KnowledgeArea = keyof typeof knowledgeAreas;
export const knowledgeAreaIds = Object.keys(knowledgeAreas) as KnowledgeArea[];

export function isKnowledgeArea(value: unknown): value is KnowledgeArea {
  return typeof value === 'string' && Object.hasOwn(knowledgeAreas, value);
}
