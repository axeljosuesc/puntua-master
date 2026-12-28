import type { LearningComponent } from '../types/quiz';

export type Topic = {
  component: LearningComponent;
  subject: string;
  block: string;
  mastery: number;
  attempts: number;
  last: string | null;
  available: number;
};
export type Activity = Topic & { kind: 'Repaso' | 'Refuerzo' | 'Avance'; reason: string };
export type HistoryEntry = {
  id: string; component: LearningComponent | null; subject: string | null; block: string | null;
  completed: string; percentage: number; sucres: number;
};
export type Snapshot = { topics: Topic[]; history: HistoryEntry[] };

export function planRoute(snapshot: Snapshot, now = Date.now()): Activity[] {
  const counts = new Map<LearningComponent, number>();
  for (const topic of snapshot.topics) {
    counts.set(topic.component, (counts.get(topic.component) ?? 0) + topic.available);
  }
  const remaining = snapshot.topics.filter(t => !t.available || (counts.get(t.component) ?? 0) >= 12);
  const route: Activity[] = [];
  const recent = snapshot.history.map(h => h.component).filter(Boolean).slice(0, 3);
  while (remaining.length && route.length < 4) {
    const choices = remaining.map(topic => {
      const { mastery, last, attempts, component } = topic;
      const days = last ? Math.max(0, (now - Date.parse(last)) / 86400000) : 0;
      // Increase spacing only after repeated independent practice.
      const interval = attempts < 2 || mastery < .55 ? 1 : mastery < .78 ? 3 : attempts < 4 ? 7 : 14;
      const due = days / interval;
      const weakness = 1 - mastery;
      const novelty = 1 / (1 + attempts);
      const review = Math.min(2, due);
      // Continuous priorities, not quotas. Overdue reviews can outweigh a weak topic.
      const priority = .5 * weakness + .3 * novelty + .2 * review;
      const lastIndex = recent.indexOf(component);
      const penalty = lastIndex < 0 ? 0 : (3 - lastIndex) * .16;
      const used = route.some(item => item.component === component);
      const score = priority - penalty - (used ? 2 : 0);
      const kind: Activity['kind'] = due >= 1 ? 'Repaso' : mastery < .5 ? 'Refuerzo' : 'Avance';
      const reason = kind === 'Repaso' ? (days < 2 ? 'Ayer practicaste este tema.' : 'Han pasado ' + Math.floor(days) + ' días desde tu práctica.')
        : !attempts ? (kind === 'Refuerzo' ? 'Tu diagnóstico sugiere reforzar esta área.' : 'Exploremos este tema para medir tu precisión.')
        : kind === 'Refuerzo' ? 'Practica de nuevo para mejorar tu precisión.' : 'Consolida lo aprendido con nuevas preguntas.';
      return { topic, score, kind, reason };
    });
    const best = choices.reduce((a,b) => a.score >= b.score ? a : b);
    route.push({ ...best.topic, kind: best.kind, reason: best.reason });
    remaining.splice(remaining.indexOf(best.topic), 1);
  }
  return route;
}
