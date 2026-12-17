import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { playSfx } from '@/audio/sfx';
import { useAppStore } from '@/store/app-store';
import { rewards } from '@/store/wardrobe';
import { ART } from '@/ui/art';
import { Button, Row, Screen, T } from '@/ui/components';
import { Appear, Celebration } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

export default function Puzzle() {
  const { collection, active } = rewards(useAppStore(s => s.progress));
  const [id, setId] = useState(active.id);
  const puzzle = collection.find(entry => entry.id === id) ?? active;
  const { pieces, solved } = puzzle;
  const { c } = useTheme();
  const router = useRouter();
  const side = Math.floor(Math.min(395, useWindowDimensions().width-56)/2);
  const [order, setOrder] = useState(puzzle.order);
  const [pick, choose] = useState<number|null>(null);
  function swap(i:number) {
    if (pick === null) return choose(i);
    const next = [...order];
    [next[i], next[pick]] = [next[pick], next[i]];
    choose(null);
    setOrder(next);
    if (next.every((v,k) => v===k)) {
      useAppStore.setState(s => ({ progress: { ...s.progress, puzzles: { ...s.progress.puzzles, [id]:true } } }));
      playSfx('reward');
    } else playSfx('tap');
  }
  return <Screen scroll edges={['top','bottom']}>
    <T v="title">Пазл «{puzzle.title}»</T>
    <Row gap={6}>
      {collection.map(entry=><Pressable key={entry.id} accessibilityRole="button" accessibilityLabel={entry.title}
        accessibilityState={{selected:entry.id===id}} style={{flex:1,borderRadius:14,overflow:'hidden',borderWidth:3,borderColor:entry.id===id?c.primary:c.surfaceAlt}}
        onPress={()=>{if (id!==entry.id) { setId(entry.id); setOrder(entry.order); choose(null); }}}>
        <Image source={ART['scene-'+entry.id]} contentFit="cover" style={{height:48}}/>
        <T v="caption" style={{textAlign:'center'}}>{entry.solved?'✓':entry.pieces+'/4'}</T>
      </Pressable>)}
    </Row>
    <T muted>{solved ? id==='baikal' ? 'Открыт наряд «Волны Байкала»' : 'Пазл собран · +10 💎' :
      pieces<4 ? 'Для сборки нужно пройти уроков · '+((collection.indexOf(puzzle)+1)*4) : 'Выберите две детали, чтобы поменять их местами'}</T>
    <View style={{ flexDirection:'row', flexWrap:'wrap', width:side*2, alignSelf:'center', borderRadius:22, overflow:'hidden' }}>
      {(solved ? [0,1,2,3] : order).map((part,i) =>
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={'Деталь '+(i+1)} accessibilityState={{selected:pick===i}}
          disabled={solved || pieces<4} onPress={()=>swap(i)}
          style={{width:side,height:side,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:c.surfaceAlt}}>
          {i<pieces ? <Appear key={id+part} kind="pop">
            <Image source={ART['scene-'+id]} contentFit="cover" style={{width:side*2,height:side*2,
              transform:[{translateX:side*(.5-part%2)},{translateY:side*(.5-Math.floor(part/2))}]}} />
          </Appear> : <T v="title" muted>{i+1}</T>}
          {!solved && <View pointerEvents="none" style={{position:'absolute',inset:0,borderColor:pick===i?'#FFBF17':c.bg,borderWidth:pick===i?6:2}} />}
        </Pressable>)}
    </View>
    {solved && <Celebration />}
    {solved ? <Button title="В гардероб" onPress={()=>router.replace('/wardrobe')} /> :
      pieces<4 && <Button title={'К урокам · '+pieces+'/4'} onPress={()=>router.navigate('/')} />}
    <Button kind="ghost" title="К заданиям" onPress={()=>router.navigate('/quests')} />
  </Screen>;
}
