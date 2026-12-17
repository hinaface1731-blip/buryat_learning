import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { playSfx } from '@/audio/sfx';
import { Studio, Crystals } from '@/features/character/Studio';
import { useAppStore } from '@/store/app-store';
import { decodeLook, encodeLook, initialLook, outfitHint, outfits, purchase, rewards } from '@/store/wardrobe';
import { Button, Row, Screen, T } from '@/ui/components';
import { useTheme } from '@/ui/theme';

export default function Wardrobe() {
  const router = useRouter();
  const { c } = useTheme();
  const progress = useAppStore(s => s.progress);
  const avatar = useAppStore(s => s.settings.avatar);
  const [look, setLook] = useState(() => decodeLook(avatar) ?? initialLook);
  const { gems, owned } = rewards(progress);
  const item = outfits[look.outfit];
  const unlocked = owned.has(look.outfit);
  const back = () => router.canGoBack() ? router.back() : router.replace('/profile');
  function save() {
    const current = useAppStore.getState();
    const next = purchase(current.progress, look.outfit, Date.now());
    if (!rewards(next).owned.has(look.outfit)) return;
    if (next !== current.progress) playSfx('reward');
    useAppStore.setState({ progress: next, settings: { ...current.settings, avatar: encodeLook(look) } });
    back();
  }
  return <Screen scroll edges={['top','bottom']}>
    <Row style={{ justifyContent: 'space-between' }}><T v="title">Гардероб</T><Crystals value={gems} /></Row>
    <Studio look={look} setLook={setLook} owned={owned} clothing />
    <View style={{ alignItems:'center', gap: 3 }} accessibilityLiveRegion="polite">
      <T v="heading">{item.title}</T>
      {!unlocked && <T color={c.textMuted}>{outfitHint(item)}</T>}
    </View>
    {unlocked ? <Button title="Сохранить образ" onPress={save} /> : 'price' in item ?
      <Button title={gems>=item.price ? 'Купить и надеть за '+item.price+' 💎' : 'Не хватает '+(item.price-gems)+' 💎'} disabled={gems<item.price} onPress={save} /> :
      <Button title={'puzzle' in item ? 'К пазлу' : 'quest' in item ? 'К заданиям' : 'К урокам'}
        onPress={()=>router.navigate('puzzle' in item ? '/puzzle' : 'quest' in item ? '/quests' : '/')} />}
    <T v="caption" muted style={{textAlign:'center'}}>+5 за новый урок · +2 за звезду истории · +15 за все задания дня</T>
    <Button kind="ghost" title="Назад" onPress={back} />
  </Screen>;
}
