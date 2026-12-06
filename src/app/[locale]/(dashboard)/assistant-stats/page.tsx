import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {UserRole} from '@prisma/client';
import {getUserSession} from '@/src/shared/server-lib/get-user-session';
import {readAssistantStats} from '@/src/shared/server-lib/assistant-stats';
import {Link} from '@/src/i18n/navigation';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {robots: {index: false, follow: false}};
type Props = {params: Promise<{locale: string}>; searchParams: Promise<{days?: string | string[]}>};

const topics: Record<string, [string, string]> = {
  'topic:catalog-name': ['Поиск аромата', 'Duftsuche'],
  'topic:recommendation': ['Подбор', 'Beratung'],
  'topic:product-details': ['Ноты и описание', 'Duftnoten und Beschreibung'],
  'topic:availability': ['Наличие', 'Verfügbarkeit'],
  'topic:price-or-format': ['Цена и объём', 'Preis und Größe'],
  'topic:store-help': ['Магазин и заказ', 'Shop und Bestellung'],
  'topic:other': ['Другое', 'Sonstiges'],
};

export default async function AssistantStatsPage({params, searchParams}: Props) {
  const admin = await getUserSession();
  if (admin?.role !== UserRole.ADMIN) redirect('/not-auth');
  const [{locale}, query] = await Promise.all([params, searchParams]);
  const ru = locale === 'ru';
  const days = query.days === '7' ? 7 : query.days === '30' ? 30 : 1;
  const number = new Intl.NumberFormat(ru ? 'ru-RU' : 'de-DE').format;
  const date = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'de-DE', {dateStyle:'medium',timeZone:'Europe/Berlin'});
  const data = await readAssistantStats(days).catch(() => null);
  const incompleteCoverage = Boolean(data?.daily.some(row => !row.receiving || row.partial));
  const metrics = [
    ['received', 'Запросы', 'Anfragen'],
    ['unresolved', 'Без ответа', 'Unbeantwortet'],
    ['errors', 'Ошибки', 'Fehler'],
    ['positive', 'Помогло', 'Hilfreich'],
    ['negative', 'Не помогло', 'Nicht hilfreich'],
  ] as const;

  return <div className="mx-auto max-w-[1120px] space-y-6 p-4 py-8 md:px-8">
    <header>
      <p className="text-[11px] uppercase tracking-[.18em] text-[#81675f]">EURO PERFUME · BAZHENA</p>
      <h1 className="mt-2 text-3xl tracking-tight">{ru ? 'Статистика бота' : 'Bot-Statistik'}</h1>
      <p className="mt-2 text-sm text-neutral-600">{ru ? 'Время Берлина · Сводка запросов, а не число клиентов.' : 'Berliner Zeit · Anfragen, keine Anzahl von Kunden.'}</p>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label={ru ? 'Период' : 'Zeitraum'}>
        {([[1, 'Сегодня', 'Heute'], [7, '7 дней', '7 Tage'], [30, '30 дней', '30 Tage']] as const).map(([period, russian, german]) =>
          <Link key={period} href={{pathname:'/assistant-stats',query:{days:period}}} aria-current={period === days ? 'page' : undefined}
            className={'rounded-md border px-3 py-2 text-sm ' + (period === days ? 'border-[#684e44] bg-[#faf4f0]' : '')}>
            {ru ? russian : german}
          </Link>)}
      </nav>
    </header>
    {!data ? <p role="status" className="rounded-lg border bg-white p-4 text-sm">
      {ru ? 'Статистика временно недоступна. Обновите страницу позже.' : 'Die Statistik ist vorübergehend nicht verfügbar. Bitte später neu laden.'}
    </p> : <>
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label={ru ? 'Итоги' : 'Übersicht'}>
        {metrics.map(([key, russian, german]) => <div key={key} className="rounded-lg border border-[#e7e3df] bg-white p-4">
          <p className="text-sm text-neutral-600">{ru ? russian : german}</p>
          <p className="mt-2 text-3xl tabular-nums">{number(data.daily.reduce((sum,row) => sum + row[key],0))}</p>
          {key === 'received' && incompleteCoverage && <p className="mt-1 text-xs text-neutral-500">{ru ? 'Неполный период' : 'Unvollständiger Zeitraum'}</p>}
        </div>)}
      </section>
      <p className="text-sm leading-relaxed text-neutral-600">
        {ru ? 'Общий счётчик работает с момента включения статистики. Более ранние успешные запросы восстановить нельзя. Оценки учитываются отдельно.' : 'Gesamtanfragen werden erst seit Aktivierung der Statistik erfasst. Frühere erfolgreiche Anfragen sind nicht rückwirkend verfügbar. Bewertungen werden separat gezählt.'}
      </p>
      <section className="rounded-lg border border-[#e7e3df] bg-white p-4 sm:p-6">
        <h2 className="text-xl">{ru ? 'По дням' : 'Tagesübersicht'}</h2>
        <div className="mt-3 space-y-2">
          {data.daily.map(row => <div key={row.day} className="grid gap-1 border-b py-2 text-sm last:border-b-0 sm:grid-cols-[10rem_1fr]">
            <div><time dateTime={row.day} className="font-medium">{date.format(new Date(row.day + 'T12:00:00Z'))}</time>{row.partial && <span className="block text-xs text-neutral-500">{ru ? 'Неполный день' : 'Unvollständiger Tag'}</span>}</div>
            <span className="text-neutral-700">{ru ? 'Запросы' : 'Anfragen'}: {row.receiving ? `${number(row.received)} (RU ${number(row.ru)}, DE ${number(row.de)})` : '—'} · {ru ? 'Без ответа' : 'Unbeantwortet'}: {number(row.unresolved)} · {ru ? 'Ошибки' : 'Fehler'}: {number(row.errors)} · 👍 {number(row.positive)} · 👎 {number(row.negative)}</span>
          </div>)}
        </div>
      </section>
      <section className="rounded-lg border border-[#e7e3df] bg-white p-4 sm:p-6">
        <h2 className="text-xl">{ru ? 'Вопросы без ответа' : 'Unbeantwortete Fragen'}</h2>
        <p className="mt-1 text-sm text-neutral-600">{ru ? 'Обезличенные формулировки, не полные переписки. До 30 записей по частоте.' : 'Anonymisierte Formulierungen, keine Chatverläufe. Bis zu 30 Einträge nach Häufigkeit.'}</p>
        {data.examples.length === 0 ? <p className="mt-3 text-sm">{ru ? 'За период не зарегистрировано.' : 'In diesem Zeitraum keine registriert.'}</p> :
          <ul className="mt-3 divide-y">
            {data.examples.map(({topic,excerpt,hits},i) => <li key={i} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div><p>{topics[topic ?? 'topic:other'][ru ? 0 : 1]}</p>{excerpt && <p className="mt-1 break-words text-neutral-600">{excerpt}</p>}</div>
              <span className="tabular-nums">{number(hits)}</span>
            </li>)}
          </ul>}
      </section>
    </>}
  </div>;
}
