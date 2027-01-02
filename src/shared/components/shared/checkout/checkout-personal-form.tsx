"use client"
import React, { FC } from "react";
import {
  FormInput,
  RadioInput,
  Title,
  WhiteBlock,
} from "..";
import { cn } from "@/src/shared/lib/utils";
import { contactForms } from "@/../../prisma/constants";
import { useLocale, useTranslations } from "next-intl";
import { AddressInput } from "../address-input";
import { useController } from "react-hook-form";
import { ContactPhoneFields } from "../contact-phone-fields";
interface Props {
  totalAmount: number;
  className?: string;
}
export const CheckoutPersonalForm: FC<Props> = ({ className, totalAmount }) => {
  const t = useTranslations("Checkout.personal");
  const locale = useLocale();
  const ru = locale==="ru";
  const { field: phone, fieldState } = useController({ name: "phone" });
  const { field: phoneCountry } = useController({ name: "phoneCountry" });
  return (
    <WhiteBlock
      title={t("stepTitle")}
      className={cn(
        "rounded-md border-[#e5e5e5] shadow-none",
        className,
        !totalAmount ? "opacity-50 pointer-events-none" : ""
      )}
      contentClassName="p-5 md:p-7"
    >
      <p className="mb-5 text-xs leading-5 text-[#6d6d6d]">{ru?"Мы свяжемся с вами после отправки заявки удобным для вас способом.":"Wir kontaktieren dich nach deiner Anfrage auf dem gewählten Weg."}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        <FormInput
          name="firstName"
          className="text-base"
          placeholder={t("firstName")}
        />
        <FormInput
          name="lastName"
          className="text-base"
          placeholder={t("lastName")}
        />
        <FormInput
          name="email"
          className="text-base"
          placeholder={t("email")}
        />
        <ContactPhoneFields locale={locale} country={phoneCountry.value || ""} phone={phone.value || ""}
          onCountryChange={phoneCountry.onChange} onPhoneChange={phone.onChange} onBlur={phone.onBlur} inputRef={phone.ref}
          error={fieldState.error ? (ru ? "Проверьте код страны и номер телефона." : "Bitte prüfe Ländervorwahl und Telefonnummer.") : undefined} />
        <AddressInput className="md:col-span-2" name="address" />
        
        <div>
          <Title text={t("contactForm")} size="xs" className="mb-3" />
          <RadioInput name="contactForm" items={contactForms} />
        </div>
      </div>
    </WhiteBlock>
  );
};
