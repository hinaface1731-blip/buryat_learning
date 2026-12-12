import { contentStamp } from '../course';

it('invalidates saved exercises when explanations, alternatives or dialogue content change', () => {
  const content = { words: [{ id: 'one', alternatives: ['first'] }], notes: [{ body: 'before' }] };
  const stamp = contentStamp(content, ['one', 'two'], [{ title: 'scene' }]);
  expect(contentStamp(content, ['two', 'one'], [{ title: 'scene' }])).toBe(stamp);
  expect(contentStamp({ ...content, notes: [{ body: 'after' }] }, ['one', 'two'], [{ title: 'scene' }])).not.toBe(stamp);
  expect(contentStamp({ ...content, words: [{ id: 'one', alternatives: ['second'] }] }, ['one', 'two'], [{ title: 'scene' }])).not.toBe(stamp);
  expect(contentStamp(content, ['one'], [{ title: 'scene' }])).not.toBe(stamp);
  expect(contentStamp(content, ['one', 'two'], [{ title: 'new scene' }])).not.toBe(stamp);
});
