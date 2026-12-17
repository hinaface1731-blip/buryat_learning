import type { ProgressState } from './logic';
import chapters from '../../content/path.json';
import course from '../../content/course.json';
import stories from '../../content/stories.json';

export const outfits = [
  { title: 'Бирюзовый худи', color: '#16BDAE' },
  { title: 'Солнечный свитер', color: '#FFAD27' },
  { title: 'Путешественник', color: '#3188EB', lesson: 1 },
  { title: 'Северное сияние', color: '#8652EF', quest: true },
  { title: 'Волны Байкала', color: '#0767BC', puzzle: true },
  { title: 'Брусника', color: '#EA4269', price: 15 },
  { title: 'Тайга', color: '#178665', price: 35 },
  { title: 'Золотой рассвет', color: '#542999', price: 65 },
] as const;
export type Outfit = typeof outfits[number];
export const initialLook = { skin: 1, hair: 0, tint: 0, face: 0, accessory: 0, outfit: 0 };
export type Look = typeof initialLook;
export const encodeLook = (l: Look) => 'sain-' + [l.skin,l.hair,l.tint,l.face,l.accessory,l.outfit].join('');
export function decodeLook(id: string): Look | null {
  if (!/^sain-[0-4][0-4][0-4][0-2][0-3][0-7]$/.test(id)) return null;
  const [skin,hair,tint,face,accessory,outfit] = id.slice(5).split('').map(Number);
  return { skin, hair, tint, face, accessory, outfit };
}

export const puzzles = [
  { id: 'baikal', title: 'Байкал', order: [2,0,3,1] },
  { id: 'cafe', title: 'В кафе', order: [3,2,0,1] },
  { id: 'family', title: 'Семья', order: [1,3,0,2] },
  { id: 'road', title: 'В пути', order: [2,3,1,0] },
];
const lessons = course.units.filter(u => chapters.includes(u.id)).flatMap(u => u.lessons.map(l => l.id));
export function rewards(p: ProgressState) {
  const count = lessons.filter(id => p.completedLessons[id]).length;
  const days = Object.keys(p.questDays).length;
  const stars = stories.reduce((n, s) => n + (p.storyScores[s.id] ?? 0), 0);
  const collection = puzzles.map((puzzle,i)=>{
    const pieces = Math.max(0, Math.min(4, count - i*4));
    return { ...puzzle, pieces, solved: pieces===4 && !!p.puzzles?.[puzzle.id] };
  });
  const active = collection.find(v=>!v.solved) ?? collection[0];
  const earned = count * 5 + days * 15 + stars * 2 + collection.slice(1).filter(v=>v.solved).length * 10;
  let gems = earned;
  // Replay unique purchases in order, even after offline purchases on two devices.
  const owned = new Set([0,1]);
  if (count) owned.add(2);
  if (days) owned.add(3);
  if (collection[0].solved) owned.add(4);
  for (const [key] of Object.entries(p.outfitOrders ?? {}).sort(([a,x],[b,y]) => x-y || Number(a)-Number(b))) {
    const item = outfits[Number(key)];
    if (item && 'price' in item && item.price <= gems) {
      gems -= item.price;
      owned.add(Number(key));
    }
  }
  return { count, days, stars, collection, active, earned, gems, owned };
}

export function purchase(p: ProgressState, index: number, time: number): ProgressState {
  const item = outfits[index];
  const { owned, gems } = rewards(p);
  if (!item || !('price' in item) || owned.has(index) || item.price > gems) return p;
  return { ...p, outfitOrders: { ...p.outfitOrders, [index]: time } };
}
export function outfitHint(item: Outfit) {
  if ('lesson' in item) return 'Пройдите первый урок';
  if ('quest' in item) return 'Выполните все задания дня';
  if ('puzzle' in item) return 'Соберите пазл «Байкал»';
  if ('price' in item) return item.price + ' кристаллов';
  return 'В гардеробе';
}
