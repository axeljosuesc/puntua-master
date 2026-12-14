import { academicColors } from '../prisma';

const commonColor = '#5a5761';
const specialColor = '#5d85d5';
const supremeColor = '#741d83';


export const itemIds = ['fifty_fifty', 'skip_question', 'streak_protection', 'xp_boost_2', 'xp_boost_3'] as const;
export type ItemId = typeof itemIds[number];
type Item = { title: string; short: string; rarity: string; description: string; symbol: string; color: string };

export const items = {
  fifty_fifty: { title: '50/50', short: '50/50', rarity: 'Común', symbol: '½', color: commonColor,
    description: 'Elimina dos respuestas incorrectas de una pregunta y deja dos alternativas.' },
  skip_question: { title: 'Saltar pregunta', short: 'Saltar', rarity: 'Especial', symbol: '→', color: academicColors.abstract,
    description: 'Responde correctamente y avanza. Al integrarse con las evaluaciones, contará como respuesta asistida.' },
  streak_protection: { title: 'Protector de racha', short: 'Racha', rarity: 'Común', symbol: '⛨', color: academicColors.language,
    description: 'Protege la racha académica durante un día de inactividad.' },
  xp_boost_2: { title: 'XP ×2', short: 'XP ×2', rarity: 'Raro', symbol: '×2', color: specialColor,
    description: 'Duplica la experiencia base al completar una evaluación válida.' },
  xp_boost_3: { title: 'XP ×3', short: 'XP ×3', rarity: 'Legendario', symbol: '×3', color: academicColors.social,
    description: 'Triplica la experiencia base al completar una evaluación válida.' },
} satisfies Record<ItemId, Item>;

export const chestIds = ['common', 'special', 'superior'] as const;
export type ChestId = typeof chestIds[number];
type Chest = { title: string; label: string; price: number; count: number; color: string; weights: Record<ItemId, number> };

export const chests = {
  common: { title: 'Cofre común', label: 'Común', price: 150, count: 3, color: commonColor,
    weights: { fifty_fifty: 475, streak_protection: 475, skip_question: 50, xp_boost_2: 0, xp_boost_3: 0 } },
  special: { title: 'Cofre especial', label: 'Especial', price: 250, count: 5, color: specialColor,
    weights: { fifty_fifty: 250, streak_protection: 250, skip_question: 250, xp_boost_2: 250, xp_boost_3: 0 } },
  superior: { title: 'Cofre superior', label: 'Superior', price: 500, count: 7, color: supremeColor,
    weights: { fifty_fifty: 332, streak_protection: 0, skip_question: 332, xp_boost_2: 332, xp_boost_3: 4 } },
} satisfies Record<ChestId, Chest>;

export const weightTotal = 1000;
export const formatSucres = (amount: number) => String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
