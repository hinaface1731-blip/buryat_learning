import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { audioIndex } from '@/audio/audioIndex';
import { playSfx } from '@/audio/sfx';
import { getCourse } from '@/content/course';
import { listeningRounds, type ListeningRound } from '@/engine/hearing';
import { useAppStore } from '@/store/app-store';
import { Button, OptionButton, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { Appear } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

function rounds() {
  const seen = new Set(Object.keys(useAppStore.getState().progress.cards));
  return listeningRounds(getCourse().content.words,id=>audioIndex[id]!==undefined,seen,Date.now());
}
export default function Hearing() {
  const router = useRouter();
  const {c} = useTheme();
  const [queue, setQueue] = useState(rounds);
  const [index, next] = useState(0);
  const [misses, save] = useState<ListeningRound[]>([]);
  const [skip, skipped] = useState(0);
  const close = () => router.canGoBack() ? router.back() : router.replace('/practice');
  function start(questions: ListeningRound[]) {
    save([]); next(0); skipped(0); setQueue(questions);
  }
  if (!queue[index]) return <Screen scroll>
    <View style={{alignItems:'center',gap:12,paddingVertical:25}}>
      <Mascot mood={misses.length || skip ? 'happy':'star'} size={148} />
      <T v="title">Аудирование</T>
      <T v="heading">{skip === queue.length ? 'Записи пропущены' : (queue.length-misses.length-skip)+' из '+(queue.length-skip)+' верно'}</T>
      {!!skip && <T muted>Пропущено · {skip}</T>}
    </View>
    {!!misses.length && <Button title={'Повторить ошибки · '+misses.length} onPress={()=>start(misses)} />}
    <Button title="Ещё пять" kind="secondary" onPress={()=>start(rounds())} />
    <Button title="К тренировкам" kind="ghost" onPress={close} />
  </Screen>;
  return <Screen scroll key={index}>
    <Row>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Закрыть аудирование" style={{width:44,height:44,justifyContent:'center'}}>
        <Ionicons name="close" size={29} color={c.textMuted}/>
      </Pressable>
      <View style={{flex:1}}><ProgressBar value={index/queue.length}/></View>
      <T v="label">{index+1}/{queue.length}</T>
    </Row>
    <Listen round={queue[index]} submit={correct=>{
      if (correct===null) skipped(skip+1);
      else if (!correct) save([...misses,queue[index]]);
      next(index+1);
    }}/>
  </Screen>;
}

function Listen({round,submit}:{round:ListeningRound; submit:(correct:boolean|null)=>void}) {
  const {c} = useTheme();
  const {word,options,target} = round;
  const player = useAudioPlayer(audioIndex[word.id]);
  const status = useAudioPlayerStatus(player);
  const [heard, setHeard] = useState(false);
  const [picked, pick] = useState('');
  const [failed, fail] = useState(false);
  useEffect(()=>{
    const subscription = player.addListener('playbackStatusUpdate', s => {
      if (s.didJustFinish) setHeard(true);
    });
    return () => subscription.remove();
  },[player]);
  function play(rate:number) {
    fail(false);
    try {
      player.setPlaybackRate(rate,'high');
      void player.seekTo(0).catch(()=>fail(true));
      player.play();
    } catch { fail(true); }
  }
  return <Appear style={{gap:14}}>
    <T v="title" style={{textAlign:'center'}}>{target==='buryat'?'Что звучит?':'Что это значит?'}</T>
    <Row style={{justifyContent:'center',paddingVertical:12}} gap={18}>
      <Pressable accessibilityRole="button" accessibilityLabel="Прослушать" onPress={()=>play(1)}
        style={({pressed})=>({height:98,width:98,borderRadius:34,alignItems:'center',justifyContent:'center',backgroundColor:c.primary,
          borderBottomWidth:pressed?0:6,borderColor:c.edge,transform:[{scale:pressed ? .94 : 1}]})}>
        <Ionicons name={status.playing?'pulse':'volume-high'} size={49} color={c.onPrimary}/>
      </Pressable>
      <Button title="Медленно" kind="secondary" onPress={()=>play(.65)} />
    </Row>
    <T v="caption" muted style={{textAlign:'center'}}>{failed || status.error ? 'Не удалось воспроизвести. Можно пропустить.' : 'Пробная запись · без оценки в курсе'}</T>
    {heard && options.map(o=><OptionButton key={o.id} label={o[target]} buryat={target==='buryat'}
      disabled={!!picked} state={!picked?'idle':o.id===word.id?'correct':picked===o.id?'wrong':'dim'}
      onPress={()=>{pick(o.id);playSfx(o.id===word.id?'correct':'wrong');}} />)}
    {picked ? <Appear style={{gap:12}}>
      <View accessibilityLiveRegion="polite">
        <T color={picked===word.id?c.success:c.error} v="heading">{picked===word.id?'Верно!':'Правильный ответ'}</T>
        <T>{word.buryat} — {word.russian}</T>
      </View>
      <Button title="Дальше" onPress={()=>submit(picked===word.id)} />
    </Appear> : <Button title="Пропустить" kind="ghost" onPress={()=>submit(null)} />}
  </Appear>;
}
