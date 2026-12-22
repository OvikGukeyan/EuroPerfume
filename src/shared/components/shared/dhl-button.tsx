"use client";
import { dhlCreateOrder } from "@/src/app/actions";
import { useId, useTransition, useState, FC } from "react";
import { cn } from "../../lib/utils";
import { Button, Checkbox, Input } from "../ui";
import { File } from "lucide-react";
import { ShippingMethods } from "@prisma/client";
import { Label } from "../ui/label";

export type DhlCredantials = {
  shippingMethod: ShippingMethods;
  postOffice: string;
  packstationNumber: string;
  postNumber: string;
  orderId: number | undefined;
  deliveryFullNmae: string;
  addressStreet: string;
  addressHouse: string;
  postalCode: string;
  city: string;
  country: string;
  email: string;
  totalPrice: number;
};
interface Props extends DhlCredantials {
  className?: string;
  ru: boolean;
  hasShipment: boolean;
  labelUrl?: string;
  trackingCode?: string;
}

export const DhlButton: FC<Props> = ({
  className,
  ru,
  hasShipment,
  labelUrl,
  trackingCode,
  ...props
}) => {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Awaited<ReturnType<typeof dhlCreateOrder>> | null>(null);
  const [weight, setWeight] = useState(0);
  const [small, setSmall] = useState(false);

  const fieldId = useId();
  const savedLabel = result?.labelUrl || labelUrl;
  const error = result?.ok === false
    ? result.error === "INVALID_WEIGHT"
      ? (ru ? "Укажи вес больше нуля." : "Bitte ein Gewicht über null eingeben.")
      : result.error === "DHL_INVALID_HOUSE_NUMBER"
        ? (ru ? "Проверь номер дома в адресе доставки." : "Bitte die Hausnummer der Lieferadresse prüfen.")
        : result.error === "DHL_ALREADY_CREATED"
          ? (ru ? "Этикетка уже создана. Обнови страницу заказа." : "Die Sendung wurde bereits erstellt. Bitte die Bestellung neu laden.")
          : result.error === "DHL_ATTEMPT_PENDING"
            ? (ru ? "Создание этикетки уже запущено. Не повторяй запрос." : "Ein Versandetikett wird bereits erstellt. Bitte nicht erneut versuchen.")
            : result.error === "DHL_STALE_ADDRESS"
              ? (ru ? "Данные заказа изменились. Обнови страницу." : "Bestelldaten geändert. Bitte neu laden.")
              : result.error === "DHL_GUARD_UNAVAILABLE"
                ? (ru ? "Проверка отправления недоступна. Новый запрос не отправлен." : "Versandprüfung nicht verfügbar. Keine Anfrage gesendet.")
                : result.error === "DHL_RESULT_UNCONFIRMED"
                  ? (ru ? "Создание не подтверждено. Проверь кабинет DHL; повтор заблокирован до сверки." : "Sendung nicht bestätigt. Bitte DHL-Portal prüfen; erneuter Versuch bis zur Klärung gesperrt.")
                  : (ru ? "DHL отклонил запрос или создание недоступно." : "DHL hat die Anfrage abgelehnt oder das Erstellen ist nicht verfügbar.")
    : null;

  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-lg border bg-white p-4", className)}>
      <h2 className="text-sm font-semibold">{ru ? "Отправление DHL" : "DHL-Sendung"}</h2>
      {result?.ok || hasShipment ? (
        <>
          <p className="text-sm">{ru ? "Отправление создано" : "Sendung erstellt"}</p>
          {trackingCode && (
            <p className="break-all text-xs text-neutral-600">
              {ru ? "Трек-номер" : "Sendungsnummer"}: <span className="font-medium">{trackingCode}</span>
            </p>
          )}
          {savedLabel ? (
            <Button asChild className="mt-auto h-10 w-full gap-2" variant="outline">
              <a href={savedLabel} target="_blank" rel="noopener noreferrer">
                <File size={16} aria-hidden="true" />
                {ru ? "Скачать этикетку" : "Versandetikett herunterladen"}
              </a>
            </Button>
          ) : (
            <p className="text-xs text-neutral-600">{ru ? "PDF этикетки недоступен. Доступ к печати ограничен." : "Das Versandetikett ist nicht verfügbar. Der Druckzugriff ist eingeschränkt."}</p>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${fieldId}-small`}
              checked={small}
              onCheckedChange={(checked) => setSmall(checked === true)}
              disabled={props.country !== "DEU"}
            />
            <Label htmlFor={`${fieldId}-small`}>Kleinpaket</Label>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${fieldId}-weight`}>{ru ? "Вес, кг" : "Gewicht, kg"}</Label>
            <Input
              id={`${fieldId}-weight`}
              inputMode="decimal"
              className="h-10 w-full"
              onChange={(e) => setWeight(Number(e.target.value.replace(",", ".")))}
            />
          </div>
          <Button
            type="button"
            className="mt-auto h-10 w-full"
            disabled={pending}
            onClick={() =>
              start(async () => {
                try {
                  setResult(await dhlCreateOrder(props, weight, small));
                } catch {
                  setResult({ ok: false, status: 500, error: "DHL_RESULT_UNCONFIRMED" });
                }
              })
            }
          >
            {pending
              ? (ru ? "Создаю…" : "Wird erstellt…")
              : (ru ? "Создать отправление DHL" : "DHL-Sendung erstellen")}
          </Button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </>
      )}
    </section>
  );
};
