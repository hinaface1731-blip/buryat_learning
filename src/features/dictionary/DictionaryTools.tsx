import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { canLookup, lookupWord, type Definition } from '@/content/burlang';
import { dailyWord, examplesFor } from '@/content/examples';
import { dateKey } from '@/lib/dates';
import { Bookmark, Phrase } from '@/ui/Phrase';
import { Button, Card, Row, T } from '@/ui/components';
import { Appear } from '@/ui/motion';
import { fonts, radius, useTheme } from '@/ui/theme';

export function OnlineLookup({ query }: { query: string }) {
  const { c } = useTheme();
  const [results, setResults] = useState<Definition[] | 'loading' | 'failed' | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  if (!canLookup(query)) return null;
  async function search() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setResults('loading');
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      setResults(await lookupWord(query, controller.signal));
    } catch {
      setResults('failed');
    } finally {
      clearTimeout(timer);
      request.current = null;
    }
  }
  return <View style={{ paddingVertical: 8, gap: 8 }}>
    {!Array.isArray(results) && <Button kind="secondary" disabled={results === 'loading'} onPress={() => void search()}
      title={results === 'loading' ? 'Ищем в Burlang…' : 'Искать «' + query + '» в Burlang ↗'} />}
    <View accessibilityLiveRegion="polite">
      {results === 'failed' && <T muted>Не удалось связаться с Burlang. Словарь курса работает без сети.</T>}
      {Array.isArray(results) && (!results.length ? <T muted>В Burlang совпадений нет.</T> :
        <Card style={{ gap: 6, backgroundColor: c.surfaceAlt }}>
          <T v="caption" color={c.primary}>Burlang · {query}</T>
          {results.map(r => <View key={r.language} style={{ gap: 4 }}>
            <T v="label">{r.language}</T>
            {r.meanings.map(m => <T key={m} selectable>{m}</T>)}
          </View>)}
        </Card>)}
    </View>
  </View>;
}

export function Examples({ id, title, onExpand }: { id: string; title: string; onExpand: () => void }) {
  const [open, setOpen] = useState(false);
  const { c } = useTheme();
  const list = examplesFor(id);
  if (!list.length) return null;
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel={'Примеры · ' + title} accessibilityState={{ expanded: open }}
      onPress={() => { if (!open) onExpand(); setOpen(v => !v); }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Ionicons name="chatbubbles-outline" color={c.hint} size={19} />
      <T v="label" color={c.hint}>{open ? 'Скрыть' : 'В контексте'}</T>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={15} color={c.hint} />
    </Pressable>
    {open && <Appear style={{ gap: 10 }}>
      {list.map(item => <View key={item.id} style={{ padding: 8, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <Phrase item={item} translated />
      </View>)}
    </Appear>}
  </View>;
}

export function WordOfDay() {
  const { c } = useTheme();
  const word = dailyWord(dateKey());
  if (!word) return null;
  const example = examplesFor(word.id)[0];
  return <Card style={{ gap: 5, marginTop: 6, backgroundColor: c.hintBg, borderWidth: 0 }}>
    <Row style={{ justifyContent: 'space-between' }}>
      <Row><Ionicons name="sunny" color={c.hint} size={22} />
        <T v="label" color={c.hint} style={{ fontFamily: fonts.bold }}>Слово дня</T></Row>
      <Bookmark id={word.id} title={word.buryat} />
    </Row>
    <T v="heading">{word.buryat} — {word.russian}</T>
    {example && <View style={{ backgroundColor: c.surface, padding: 8, borderRadius: radius.md }}>
      <Phrase item={example} translated />
    </View>}
  </Card>;
}
