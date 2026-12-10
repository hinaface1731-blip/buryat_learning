import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { SERVER_ENABLED } from '@/lib/supabase';
import { Button, Card, Screen, T } from '@/ui/components';

const resources = [
  { title: 'Burlang.Toli — словарь', url: 'https://buryat-lang.ru/', detail: 'Русско-бурятский и бурятско-русский словарь: проверьте значение и написание слова.' },
  { title: 'Burlang.Nom — учебник', url: 'https://nom.buryat-lang.ru/', detail: 'Объяснения грамматики и фонетики для самостоятельного изучения.' },
  { title: 'Burlang.Zugaa — разговорник', url: 'https://zugaa.buryat-lang.ru/', detail: 'Бытовые выражения и темы для общения.' },
];

export default function AboutScreen() {
  const router = useRouter();
  const [error, setError] = useState(false);
  const open = async (url: string) => {
    setError(false);
    try { await Linking.openURL(url); } catch { setError(true); }
  };
  return (
    <Screen scroll>
      <T v="title">О курсе и ваших данных</T>
      <Card>
        <T v="heading">Учимся говорить, шаг за шагом</T>
        <T>Курс для взрослых, изучающих литературный бурятский с нуля. Чередуйте короткие уроки с повторением слов и прослушиванием записей.</T>
        <T>Материалы ещё проходят проверку носителем. Если встретили спорное написание или перевод, сверяйтесь со словарём. Самооценка произношения в упражнениях не заменяет оценку преподавателя.</T>
      </Card>
      <Card>
        <T v="heading">Как сохранить результат</T>
        <T>Прогресс и настройки хранятся на этом устройстве. Очистка данных сайта или удаление приложения могут удалить сохранение. Скачайте резервную копию и храните её у себя.</T>
        {SERVER_ENABLED && <T>После входа в аккаунт прогресс синхронизируется с сервером. Имя, аватар и результаты могут быть видны в функциях друзей и рейтинга. Сообщения ИИ-собеседнику отправляются на сервер для ответа.</T>}
        <T>Запись микрофона нужна только для сравнения своего голоса с образцом. Приложение не отправляет эти записи на сервер.</T>
        <Button title="Сохранить или перенести прогресс" onPress={() => router.push('/backup')} />
      </Card>
      <T v="heading">Продолжить изучение</T>
      <T muted>Ссылки открывают внешние ресурсы. Материалы принадлежат их авторам.</T>
      {resources.map((r) => <Card key={r.url}>
        <T>{r.detail}</T>
        <Button kind="secondary" title={r.title} onPress={() => void open(r.url)} />
      </Card>)}
      {error && <T>Не удалось открыть ссылку. Проверьте подключение и попробуйте ещё раз.</T>}
      <Button kind="ghost" title="Назад" onPress={() => router.canGoBack() ? router.back() : router.replace('/profile')} />
    </Screen>
  );
}
