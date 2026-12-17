import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Studio } from '@/features/character/Studio';
import { Person } from '@/features/character/Person';
import { pathFor } from '@/features/path/beta';
import { SERVER_ENABLED } from '@/lib/supabase';
import { useAppStore } from '@/store/app-store';
import { DAILY_GOALS } from '@/store/logic';
import { decodeLook, encodeLook, initialLook, rewards } from '@/store/wardrobe';
import { Button, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { Appear } from '@/ui/motion';
import { fonts, useTheme } from '@/ui/theme';

export default function Onboarding() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{mode?:string}>();
  const register = mode === 'register';
  const { c } = useTheme();
  const settings = useAppStore(s=>s.settings);
  const progress = useAppStore(s=>s.progress);
  const owner = useAppStore(s=>s.owner);
  const [name, rename] = useState(settings.name);
  const [look, setLook] = useState(()=>decodeLook(settings.avatar) ?? initialLook);
  const [goal, setGoal] = useState(settings.dailyGoal);
  const [step, go] = useState(0);
  const { owned } = rewards(progress);
  const allowed = !!name.trim() && (step===0 || owned.has(look.outfit));
  function finish(skip = false, signup = false) {
    if (!skip && !allowed) return;
    useAppStore.getState().updateSettings(skip ? {onboarded:true} :
      { onboarded:true, avatar:encodeLook(look), name:name.trim(),dailyGoal:goal });
    if (signup) return router.replace({pathname:'/account',params:{mode:'signup'}});
    const lesson = pathFor(progress.completedLessons).next;
    if (lesson && !register) router.replace({pathname:'/lesson/[id]',params:{id:lesson.id}});
    else router.replace('/');
  }
  return <Screen scroll edges={['top','bottom']} key={step}>
    <Row>
      <Pressable accessibilityRole="button" accessibilityLabel="Назад" onPress={()=>step ? go(step-1) : router.canGoBack()?router.back():router.replace('/')}
        style={{width:44,height:44,justifyContent:'center'}}>
        <Ionicons name="arrow-back" size={27} color={c.textMuted} />
      </Pressable>
      <View style={{flex:1}}><ProgressBar value={(step+1)/3} color={c.primary} /></View>
      <T v="label">{step+1}/3</T>
    </Row>
    <Appear style={{gap:16}}>
      {step===0 && <>
        <View style={{alignItems:'center',paddingTop:15}}><Mascot mood="happy" size={174} /></View>
        <T v="title" style={{textAlign:'center'}}>Сайн байна!</T>
        <T v="heading" style={{textAlign:'center'}}>Как тебя зовут?</T>
        <TextInput value={name} onChangeText={rename} accessibilityLabel="Имя или ник" placeholder="Имя или ник"
          onSubmitEditing={()=>{if(allowed) go(1);}} autoCorrect={false} returnKeyType="next" maxLength={24} placeholderTextColor={c.textMuted}
          style={{padding:14, fontFamily:fonts.bold, fontSize:21, textAlign:'center', color:c.text, borderRadius:17, borderWidth:2,borderColor:c.border,backgroundColor:c.surface}} />
      </>}
      {step===1 && <>
        <T v="title">Твой персонаж</T>
        <Studio look={look} setLook={setLook} owned={owned} />
        {!allowed && <T muted>Этот наряд можно открыть в гардеробе</T>}
      </>}
      {step===2 && <>
        <View style={{alignItems:'center'}}><Person height={147} look={look} /><T v="heading">{name.trim()}</T></View>
        <T v="title" style={{textAlign:'center'}}>Цель на день</T>
        {DAILY_GOALS.map((value,i)=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:value===goal}}
          onPress={()=>setGoal(value)} style={{flexDirection:'row',alignItems:'center',borderRadius:18,borderWidth:2,borderColor:value===goal?c.primary:c.border,padding:12,backgroundColor:goal===value?c.surfaceAlt:c.surface}}>
          <T v="label" style={{flex:1}}>{['5 минут','10 минут','15 минут','25 минут'][i]}</T>
          <T v="label" color={c.primary}>{value} XP</T>
        </Pressable>)}
      </>}
      <Button title={step===0?'Создать персонажа':step===1?'Дальше':register?'К регистрации':'Начать урок'}
        disabled={!allowed} onPress={()=>step<2 ? go(step+1) : finish(false,register)} />
      {!register && step===0 && <Button kind="ghost" title="Продолжить гостем" onPress={()=>finish(true)} />}
      {!register && !owner && SERVER_ENABLED && step===2 && <Button kind="secondary" title="Создать аккаунт" onPress={()=>finish(false,true)} />}
      {!owner && SERVER_ENABLED && step===0 && <Button kind="ghost" title="Уже есть аккаунт" onPress={()=>router.replace('/account')} />}
    </Appear>
  </Screen>;
}
