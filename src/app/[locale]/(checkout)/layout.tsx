import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import {
  Container,
  Footer,
  Header,
} from "@/src/shared/components";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Checkout",
};

export default function CheckoutLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main className="min-h-screen bg-white">
      <Suspense fallback={<div aria-hidden="true" className="h-24 border-b border-[#ededed]" />}>
        <Header
          accessoryCategories={[...new Set(publicJewelryStyles.map(s=>s.category))]}
          hasSearch={false}
          hasCart={false}
          className="border-b-gray-200"
        />
      </Suspense>
      <Container>
        {children}
        <Footer className="checkout-compact-footer" />
      </Container>
    </main>
  );
}
