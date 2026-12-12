import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { supabase, SERVER_ENABLED } from '@/lib/supabase';
import { sendCode, signOut, syncProgress, useAccount, verifyCode } from '@/store/account';
import { Button, Card, Screen, T } from '@/ui/components';
import { fonts, radius, space, useTheme } from '@/ui/theme';

const otpReady = process.env.EXPO_PUBLIC_OTP_READY === '1';

export default function AccountScreen() {
  const router = useRouter();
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
      <T v="title">Аккаунт</T>
      {session ? <Signed email={session.user.email ?? ''} /> : <SignIn />}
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

function SignIn() {
  const { c } = useTheme();
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card>
      <T>Вход объединит гостевые занятия с выбранным аккаунтом. При выходе его прогресс сохранится отдельно на устройстве. Черновик урока будет закрыт.</T>
      <T v="caption" muted>
        Для входа нужен существующий аккаунт. На сервере хранятся почта, имя, аватар и прогресс. На общем устройстве выходите после занятия.
      </T>
      <Field value={email} onChangeText={setEmail} placeholder="почта@пример.ru" label="Почта" keyboard="email-address" />
      {!sent && <>
        <Field value={password} onChangeText={setPassword} placeholder="Пароль" label="Пароль" secureTextEntry />
        <Button title="Войти по паролю" disabled={!email.includes('@') || !password} onPress={async () => {
          const result = await supabase?.auth.signInWithPassword({ email: email.trim(), password });
          if (result?.error) setError('Не удалось войти. Проверьте почту, пароль и сеть.');
        }} />
      </>}
      {sent && <Field value={code} onChangeText={setCode} placeholder="Код из письма" label="Код из письма" keyboard="number-pad" />}
      {error && <T color={c.error}>{error}</T>}
      {otpReady && (!sent ? (
        <Button kind="secondary" title="Получить код" disabled={!email.includes('@')} onPress={async () => setError((await sendCode(email)) ?? (setSent(true), null))} />
      ) : (
        <Button title="Войти" disabled={code.trim().length < 6} onPress={async () => setError(await verifyCode(email, code))} />
      ))}
    </Card>
  );
}

function Signed({ email }: { email: string }) {
  const { c } = useTheme();
  const { syncing, lastSync, error } = useAccount();
  return (
    <Card>
      <T v="label">{email}</T>
      <T v="caption" muted>
        {syncing ? 'Синхронизация…' : lastSync ? `Синхронизировано ${new Date(lastSync).toLocaleString('ru-RU')}` : 'Ещё не синхронизировано'}
      </T>
      {error && <T color={c.error}>{error}</T>}
      <Button kind="secondary" title="Синхронизировать" disabled={syncing} onPress={() => void syncProgress()} />
      <Button kind="ghost" title="Выйти" onPress={() => void signOut()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, fontFamily: fonts.regular },
  row: { alignItems: 'center', paddingVertical: space.xs, paddingHorizontal: space.xs, borderRadius: radius.md },
});
