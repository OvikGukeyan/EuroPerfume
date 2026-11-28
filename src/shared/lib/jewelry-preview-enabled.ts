export const jewelryPreviewEnabled = process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" ||
  process.env.NEXT_PUBLIC_JEWELRY_PREVIEW === "1";
