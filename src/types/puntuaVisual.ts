export type SubjectId = 'math'|'language'|'social'|'science'|'abstract';
export type RankName = 'Postulante'|'Aspirante'|'Competidor'|'Candidato'|'Destacado'|'Sobresaliente';
export type Rank = { code: string; name: RankName; description: string };
export type Result = { subject: SubjectId; correct: number; total: number; percentage: number };
export type Diagnostic = { results: Result[]; source: 'local'|'cloud'; completedAt: string };
export type Account = { id: string; name?: string; email?: string; createdAt?: string };
export type ProfileView = { name: string; email?: string; createdAt?: string; guest: boolean; diagnostic: Diagnostic|null; notice?: string };
export type Mission = { id: string; title: string; description: string; group: 'daily'|'weekly'|'special'; current: number; goal: number; unit?: '%'; sucres?: number; xp: number; prize?: string; symbol: string; claimed?: boolean };
