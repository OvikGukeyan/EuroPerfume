import {getLocale} from "next-intl/server";
import { LegalDocument } from "@/src/shared/components/shared/legal-document";
import policies from "@/src/shared/content/legal-policies.json";

const assistantNotice={
  ru:'<h2 id="duftassistent">Парфюмерный помощник</h2><p>Помощником можно пользоваться без входа. Гостевой разговор не добавляется в историю и пропадает при закрытии чата. Если вы выбираете продолжить с аккаунтом, текст разговора и контекст подбора сохраняются отдельно в этом аккаунте, чтобы вы могли вернуться к беседе. В помощнике доступны до 12 недавних бесед за последние 30 дней. Вы можете удалить их через «История чата» → «Удалить историю».</p><p>Не вводите в чат пароли, адреса и номера заказов. Отдельная, необязательная галочка «Передавать вопросы без ответа для улучшения» относится только к работе над качеством ответов: в отчёт передаются счётчики и, если вы поставили галочку, распознанные слова из каталога, а не переписка целиком.</p>',
  de:'<h2 id="duftassistent">Duftassistent</h2><p>Sie können den Assistenten als Gast nutzen. Gastgespräche werden nicht in einem Verlauf gespeichert und beim Schließen des Chats verworfen. Wenn Sie mit Ihrem Konto fortfahren, werden der Gesprächstext und der Beratungskontext getrennt in diesem Konto gespeichert, damit Sie das Gespräch fortsetzen können. Im Assistenten stehen bis zu 12 Gespräche aus den letzten 30 Tagen zur Verfügung. Unter „Chatverlauf“ → „Verlauf löschen“ können Sie diese entfernen.</p><p>Bitte geben Sie keine Passwörter, Adressen oder Bestellnummern im Chat ein. Das separate, freiwillige Kontrollkästchen „Offene Fragen zur Verbesserung teilen“ dient der Verbesserung der Antworten: In den Bericht gehen Zählwerte und bei aktivierter Option erkannte Katalogbegriffe ein, keine vollständigen Gespräche.</p>',
};

export default async function Page() {
  const locale=await getLocale();
  return <LegalDocument title="Datenschutzerklärung" html={policies.privacy+assistantNotice[locale==="ru"?"ru":"de"]} privacy />;
}
