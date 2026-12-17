import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { type Look, outfits } from '@/store/wardrobe';
import { Row, T } from '@/ui/components';
import { Appear } from '@/ui/motion';
import { fonts, useTheme } from '@/ui/theme';
import { Person, hairColors, skinColors } from './Person';

export function Crystals({ value }: { value: number }) {
  const { c, scheme } = useTheme();
  const color = scheme === 'dark' ? '#65CDFF' : '#0072AF';
  return <Row gap={5} style={{ backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 22 }}>
    <Ionicons name="diamond" size={20} color={color} /><T color={color} v="label">{value}</T>
  </Row>;
}

const tabs = ['Лицо','Волосы','Детали','Наряды'];
export function Studio({ look, setLook, owned, clothing = false }: {
  look: Look; setLook: (l: Look) => void; owned: Set<number>; clothing?: boolean;
}) {
  const [tab, select] = useState(clothing ? 3 : 0);
  const { height, width } = useWindowDimensions();
  const { c } = useTheme();
  const h = Math.min(256, Math.max(168, height * 0.29));
  function options(key: keyof Look, labels: string[], colors?: string[]) {
    return <Row gap={7} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
      {labels.map((label, i) => {
        const on = look[key] === i, locked = key === 'outfit' && !owned.has(i);
        return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}
          onPress={() => setLook({ ...look, [key]: i })}
          style={({pressed}) => ({ minWidth: 46, width: key === 'outfit' || key === 'accessory' ? '22%' : undefined, minHeight: 46,
            borderRadius: 16, borderWidth: 2, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.surfaceAlt : c.surface,
            padding: 3, alignItems: 'center', justifyContent: 'center', transform: [{scale: pressed ? 0.94 : 1}] })}>
          {colors ? <View style={{ width: 32, height: 32, borderRadius: 19, backgroundColor: colors[i] }} /> :
            key === 'outfit' ? <Ionicons name="shirt" size={33} color={outfits[i].color} /> :
            <Person look={{ ...look, [key]: i }} close height={width < 380 ? 40 : 50} />}
          {locked && <View style={{ position:'absolute', right: 0, bottom: 0, borderRadius: 8, padding: 2, backgroundColor: c.bg }}>
            <Ionicons name="lock-closed" size={14} color={c.textMuted} />
          </View>}
        </Pressable>;
      })}
    </Row>;
  }
  return <View style={{ gap: 12 }}>
    <View style={{ alignItems: 'center', overflow: 'hidden', borderRadius: 28, paddingVertical: 8, backgroundColor: '#B9EDFA' }}>
      <View style={{ position: 'absolute', top: 21, right: '14%', width: h * .33, height: h * .33, backgroundColor: '#FFF2A6', borderRadius: 90 }} />
      {[-1,1].map(n => <View key={n} style={{ position: 'absolute', bottom: -h*.83, left: n<0?'-25%':'25%', width:'115%', height: h*1.25, borderRadius: h*.7, backgroundColor: n<0?'#84C7DC':'#6FBACF' }} />)}
      <View style={{ position:'absolute', bottom:0, backgroundColor:'#D8F7F2', height: h*.19, width:'100%' }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Случайный образ"
        onPress={()=>{
          const roll = (n: number) => Math.floor(Math.random()*n);
          setLook({skin:roll(5),hair:roll(5),tint:roll(5),face:roll(3),accessory:roll(4),outfit:[...owned][roll(owned.size)]});
        }}
        style={({pressed})=>({position:'absolute',right:12,bottom:12,width:46,height:46,borderRadius:17,backgroundColor:'#F7FEFF',borderBottomWidth:pressed?0:4,borderColor:'#9DD5E5',alignItems:'center',justifyContent:'center'})}>
        <Ionicons name="shuffle" color="#0D6E85" size={27}/>
      </Pressable>
      <Appear key={look.outfit + '-' + look.hair + '-' + look.accessory} kind="pop"><Person look={look} height={h} /></Appear>
    </View>
    <Row gap={2} style={{ borderRadius: 16, padding: 4, backgroundColor: c.surfaceAlt }}>
      {tabs.map((name,i) => <Pressable key={name} accessibilityRole="button" accessibilityState={{selected: tab===i}}
        onPress={()=>select(i)} style={{ flex:1, minHeight: 44, alignItems: 'center', justifyContent:'center', borderRadius: 13, backgroundColor: tab===i?c.primary:'transparent' }}>
        <T v="caption" color={tab===i?c.onPrimary:c.text} style={{fontFamily:fonts.bold, fontSize:width<360?12:14}}>{name}</T>
      </Pressable>)}
    </Row>
    <Appear key={tab} style={{ gap: 10 }}>
      {tab===0 && <>{options('skin',skinColors.map((_,i)=>'Тон кожи '+(i+1)),skinColors)}
        {options('face',['Улыбка','Смех','Спокойствие'])}</>}
      {tab===1 && <>{options('hair',['Чёлка','Длинные волосы','Короткая стрижка','Два пучка','Кудри'])}
        {options('tint',['Тёмные','Каштановые','Рыжие','Светлые','Сиреневые'],hairColors)}</>}
      {tab===2 && options('accessory',['Без украшений','Очки','Шапка','Заколка'])}
      {tab===3 && options('outfit',outfits.map(o => o.title))}
    </Appear>
  </View>;
}
