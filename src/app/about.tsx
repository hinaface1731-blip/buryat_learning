import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { pathFor } from '@/features/path/beta';
import { SERVER_ENABLED } from '@/lib/supabase';
import { Button, Card, Screen, T } from '@/ui/components';

const resources = [
  { title: 'Эхэ хэлэн — числительные', url: 'https://buryadxelen.com/backend/web/burlang/default/tutorial?part_id=100', detail: 'Счёт и разряды числительных с примерами.' },
  { title: 'НОМТО — упражнения', url: 'https://nomto.ru/', detail: 'Дополнительная практика бурятского языка.' },
  { title: 'Burlang.Toli — словарь', url: 'https://buryat-lang.ru/', detail: 'Русско-бурятский и бурятско-русский словарь: проверьте значение и написание слова.' },
  { title: 'Burlang.Nom — учебник', url: 'https://nom.buryat-lang.ru/', detail: 'Объяснения грамматики и фонетики для самостоятельного изучения.' },
  { title: 'Burlang.Zugaa — разговорник', url: 'https://zugaa.buryat-lang.ru/', detail: 'Бытовые выражения и темы для общения.' },
];

export default function AboutScreen() {
  const { units, lessons } = pathFor({});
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
        <T>Курс для взрослых, изучающих литературный бурятский с нуля. Глав в бете — {units.length}, уроков — {lessons.length}. Тренируем чтение, сборку фраз и выбор реплики в диалоге.</T>
        <T>Независимой проверки носителем пока нет. Если встретили спорное написание или перевод, сверяйтесь со словарём. Произношение пока не оцениваем.</T>
      </Card>
      <Card>
        <T v="heading">Как сохранить результат</T>
        <T>Прогресс и настройки хранятся на этом устройстве. Очистка данных сайта или удаление приложения могут удалить сохранение. Скачайте резервную копию и храните её у себя.</T>
        {SERVER_ENABLED && <T>После входа в аккаунт прогресс синхронизируется с сервером. Настройки, черновики и копии прогресса после выхода остаются на устройстве.</T>}
        <T>У части слов есть пробные записи из «Буряад FM» и детского аудиокурса. Редактор пока не подтвердил произношение. По ссылке «Яндекс» открывается внешний сервис синтеза речи. Только при переходе ему передаётся фраза с карточки. По кнопке поиска в Burlang введённое слово передаётся словарю burlang.ru. Запись микрофона отключена. Резервная копия содержит учебный прогресс без паролей и черновиков.</T>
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
