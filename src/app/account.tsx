import { useAppStore } from '@/store/app-store';
import { Avatar } from '@/ui/Avatar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { supabase, SERVER_ENABLED } from '@/lib/supabase';
import { sendCode, signOut, syncProgress, useAccount, verifyCode } from '@/store/account';
import { Button, Card, Screen, T } from '@/ui/components';
import { fonts, radius, space, useTheme } from '@/ui/theme';

const otpReady = process.env.EXPO_PUBLIC_OTP_READY === '1';

export default function AccountScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{mode?:string}>();
  const user = useAppStore(s=>s.settings);
  const registering = mode==='signup' && user.onboarded && !!user.name.trim();
  const session = useAccount((s) => s.session);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  if (!SERVER_ENABLED) {
    return (
      <Screen>
        <T v="title">Аккаунт</T>
        <T muted>Сервер для этой сборки не настроен. Всё работает на устройстве; прогресс можно перенести через «Перенос прогресса».</T>
        <Button kind="ghost" title="Назад" onPress={back} />
      </Screen>
    );
  }
  return (
    <Screen scroll>
      {session && <T v="title">Аккаунт</T>}
      {session ? <Signed email={session.user.email ?? ''} /> : <SignIn key={mode} register={registering} />}
      <Button kind="ghost" title="Назад" onPress={back} />
    </Screen>
  );
}

function Field(props: { value: string; onChangeText: (v: string) => void; placeholder: string; label: string; secureTextEntry?: boolean; keyboard?: 'email-address' | 'number-pad' }) {
  const { c } = useTheme();
  return (
    <TextInput
      {...props}
      accessibilityLabel={props.label}
      keyboardType={props.keyboard}
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={c.textMuted}
      style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
    />
  );
}

function SignIn({register}: {register:boolean}) {
  const router = useRouter();
  const user = useAppStore(s=>s.settings);
  const [signup, setSignup] = useState(register);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { c } = useTheme();
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card>
      <T v="title">{signup ? 'Регистрация' : 'Вход'}</T>
      {signup && <><Avatar id={user.avatar} size={86}/><T v="heading">{user.name}</T></>}
      {confirm && <T color={c.primary}>Подтвердите почту по ссылке в письме и войдите с паролем.</T>}
      <T v="caption" muted>{signup ? 'В аккаунте сохраняются почта, имя, персонаж и учебный прогресс.' : 'При входе гостевые занятия объединятся с прогрессом аккаунта.'}</T>
      <Field value={email} onChangeText={setEmail} placeholder="почта@пример.ru" label="Почта" keyboard="email-address" />
      {!sent && <>
        <Field value={password} onChangeText={setPassword} placeholder="Пароль" label="Пароль" secureTextEntry />
        {signup && <T v="caption" muted>Пароль от 8 символов</T>}
        <Button title={busy ? 'Секунду…' : signup ? 'Зарегистрироваться' : 'Войти по паролю'}
          disabled={busy || !email.includes('@') || !password || (signup && password.length<8)} onPress={async () => {
          if (!supabase || busy) return;
          setError(null);
          setBusy(true);
          try {
            const credentials = { email: email.trim(), password };
            if (signup) {
              const result = await supabase.auth.signUp({ ...credentials, options:{
                emailRedirectTo:'https://hinaface1731-blip.github.io/buryat_learning/account',
                data: { name: user.name.trim(), avatar: user.avatar },
              }});
              if (result.error) {
                setError(result.error.status===429 ? 'Слишком много запросов. Попробуйте позже.' : 'Регистрация не удалась. Проверьте почту и пароль или войдите в аккаунт.');
              } else {
                setPassword('');
                setSignup(false);
                setConfirm(!result.data.session);
              }
            } else {
              const result = await supabase.auth.signInWithPassword(credentials);
              if (result.error) setError('Не удалось войти. Проверьте почту, пароль и сеть.');
            }
          } catch { setError('Проверьте подключение к интернету.'); }
          finally { setBusy(false); }
        }} />
        <Button kind="secondary" disabled={busy} title={signup ? 'Уже есть аккаунт' : 'Создать аккаунт'}
          onPress={()=>{ if (signup) router.replace('/account'); else router.push({pathname:'/onboarding',params:{mode:'register'}}); }} />
      </>}
      {sent && <Field value={code} onChangeText={setCode} placeholder="Код из письма" label="Код из письма" keyboard="number-pad" />}
      {error && <T color={c.error}>{error}</T>}
      {otpReady && !signup && (!sent ? (
        <Button kind="secondary" title="Получить код" disabled={!email.includes('@')} onPress={async () => setError((await sendCode(email)) ?? (setSent(true), null))} />
      ) : (
        <Button title="Войти" disabled={code.trim().length < 6} onPress={async () => setError(await verifyCode(email, code))} />
      ))}
    </Card>
  );
}

function Signed({ email }: { email: string }) {
  const { c } = useTheme();
  const router = useRouter();
  const { syncing, lastSync, error } = useAccount();
  return (
    <Card>
      <T v="label">{email}</T>
      <T v="caption" muted>
        {syncing ? 'Синхронизация…' : lastSync ? `Синхронизировано ${new Date(lastSync).toLocaleString('ru-RU')}` : 'Ещё не синхронизировано'}
      </T>
      {error && <T color={c.error}>{error}</T>}
      <Button title="К урокам" onPress={()=>router.replace('/')} />
      <Button kind="secondary" title="Синхронизировать" disabled={syncing} onPress={() => void syncProgress()} />
      <Button kind="ghost" title="Выйти" onPress={() => void signOut()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, fontFamily: fonts.regular },
  row: { alignItems: 'center', paddingVertical: space.xs, paddingHorizontal: space.xs, borderRadius: radius.md },
});
