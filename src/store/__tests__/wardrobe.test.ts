import { initialProgress } from '../logic';
import { exportProgress, mergeProgress, parseProgressFile } from '../merge';
import { decodeLook, encodeLook, initialLook, purchase, rewards } from '../wardrobe';
import { listeningRounds } from '@/engine/hearing';
import { getContent } from '@/content/load';

const day = '2026-12-17';
const lesson = {bestAccuracy:1,lastCompleted:day};
const first = {...initialProgress(day),completedLessons:{'route-l1':lesson}};
const four = {...first,completedLessons:{...first.completedLessons,'route-l2':lesson,'route-l3':lesson,'route-l4':lesson}};

it('round trips every supported outfit and rejects invalid layers',()=>{
  for (let outfit=0;outfit<8;outfit++) {
    const look = {...initialLook,hair:4,tint:3,face:2,accessory:3,outfit};
    expect(decodeLook(encodeLook(look))).toEqual(look);
    expect(encodeLook(look).length).toBeLessThanOrEqual(32);
  }
  expect(decodeLook('seal')).toBeNull();
  expect(decodeLook('sain-999999')).toBeNull();
});
it('grants each type of reward without duplicating synced progress',()=>{
  expect(rewards(first).owned.has(2)).toBe(true);
  expect(rewards(four).owned.has(4)).toBe(false);
  const completed = {...four,puzzles:{baikal:true as const},questDays:{[day]:true as const},storyScores:{tea:3}};
  const r = rewards(mergeProgress(completed,completed,day));
  expect(r.gems).toBe(41);
  expect([...r.owned]).toEqual([0,1,2,3,4]);
  expect(rewards({...first,puzzles:{baikal:true}}).collection[0].solved).toBe(false);
});
it('does not overspend or charge twice for an outfit, even after importing',()=>{
  expect(purchase(first,5,1)).toBe(first);
  const bought=purchase(four,5,1);
  expect(purchase(bought,5,2)).toBe(bought);
  expect(rewards(mergeProgress(bought,purchase(four,5,2),day)).gems).toBe(5);
  expect(parseProgressFile(exportProgress(bought))).toEqual({progress:bought});
});
it('uses distinct sample words and three different choices, first sounds then meaning',()=>{
  const words = getContent().words;
  const list = listeningRounds(words, id=>id!==words[0].id, new Set(['nokhoy']), 27);
  expect(list[0].word.id).toBe('nokhoy');
  expect(list.map(q=>q.target)).toEqual(['buryat','buryat','buryat','russian','russian']);
  expect(new Set(list.map(q=>q.word.buryat)).size).toBe(5);
  for (const q of list) {
    expect(q.options).toContain(q.word);
    expect(new Set(q.options.map(w=>w[q.target])).size).toBe(3);
  }
  expect(listeningRounds(words,()=>false,new Set(),1)).toEqual([]);
});

it('opens more puzzles every four lessons and awards the extra crystals once',()=>{
  const units = getContent().course.units.flatMap(u=>u.lessons).slice(0,8);
  const completedLessons = Object.fromEntries(units.map(l=>[l.id,lesson]));
  const progress = {...first,completedLessons,puzzles:{baikal:true as const}};
  expect(rewards(progress).active.id).toBe('cafe');
  expect(rewards(progress).active.pieces).toBe(4);
  const solved = {...progress,puzzles:{cafe:true as const}};
  const merged = mergeProgress(progress,solved,day);
  expect(rewards(merged).gems).toBe(50);
  expect(rewards(merged).active.id).toBe('family');
  expect(rewards(mergeProgress(merged,solved,day)).gems).toBe(50);
});
