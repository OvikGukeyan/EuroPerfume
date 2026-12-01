"use client";

import { OrderStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/src/shared/components/ui/select";
import { useOrdersStore } from "@/src/shared/store/orders";

export function OrderStatusSelect({ orderId, status, ru, detail = false }: {
  orderId: number;
  status: OrderStatus;
  ru: boolean;
  detail?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const change = useOrdersStore(state => state.changeOrderStatus);
  const labels = {
    [OrderStatus.NEW]: ru ? "Новый" : "Neu",
    [OrderStatus.PENDING]: ru ? "В обработке" : "In Bearbeitung",
    [OrderStatus.SUCCEEDED]: ru ? "Отправлен" : "Versendet",
    [OrderStatus.CENCELLED]: ru ? "Отменён" : "Storniert",
  };
  async function update(value: OrderStatus) {
    if (busy || status === value) return;
    if (value === OrderStatus.CENCELLED) {
      const manualShipped = status === OrderStatus.SUCCEEDED;
      const message = manualShipped
        ? (ru ? "Заказ отмечен как отправленный. Отменяй его только если посылку фактически не передали перевозчику." : "Die Bestellung ist als versendet markiert. Bitte nur stornieren, wenn sie nicht an den Versanddienst übergeben wurde.")
        : (ru ? "Отменить заказ? Если он не оплачен и счёт ещё не выпущен, зарезервированные баллы и купон вернутся покупателю." : "Bestellung stornieren? Ist sie unbezahlt und ohne Rechnung, werden reservierte Punkte und der Gutschein freigegeben.");
      if (!window.confirm(message)) return;
    }
    if (status === OrderStatus.CENCELLED && !window.confirm(ru
      ? "Восстановить этот заказ с исходной суммой и скидкой? Использованные в заказе баллы будут снова зарезервированы."
      : "Diese Bestellung mit ursprünglichem Betrag und Rabatt wiederherstellen? Eingesetzte Punkte werden erneut reserviert.")) return;
    setBusy(true);
    try {
      if (await change(orderId, value, ru) && detail) router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return <Select value={status} disabled={busy} onValueChange={value => void update(value as OrderStatus)}>
    <SelectTrigger aria-label={`${ru ? "Статус заказа" : "Bestellstatus"}: ${labels[status]}`}
      className="w-full gap-2 whitespace-nowrap [&>span]:line-clamp-none [&>svg]:shrink-0"
      onClick={event => event.stopPropagation()}>
      <SelectValue>{labels[status]}</SelectValue>
    </SelectTrigger>
    <SelectContent onClick={event => event.stopPropagation()}>
      {status === OrderStatus.NEW && <SelectItem value={OrderStatus.NEW}>{labels[OrderStatus.NEW]}</SelectItem>}
      <SelectItem value={OrderStatus.PENDING}>{labels[OrderStatus.PENDING]}</SelectItem>
      <SelectItem value={OrderStatus.SUCCEEDED}>{labels[OrderStatus.SUCCEEDED]}</SelectItem>
      <SelectItem value={OrderStatus.CENCELLED}>{labels[OrderStatus.CENCELLED]}</SelectItem>
    </SelectContent>
  </Select>;
}
