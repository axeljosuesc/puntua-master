import type { SubjectId } from '../types/puntuaVisual';

export function bookTarget(page: number, specialty: SubjectId, weakest?: SubjectId) {
  if (page === 1) return specialty;
  if (page === 2) return weakest;
  return undefined;
}
