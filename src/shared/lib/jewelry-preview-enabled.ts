// Demo fixtures must never be exposed by a Vercel production deployment,
// including if somebody mistakenly leaves the preview override enabled.
export function canShowJewelryDemo(nodeEnv:string|undefined, vercelEnv:string|undefined, override:string|undefined) {
  if (vercelEnv==="production") return false;
  return nodeEnv==="development" || vercelEnv==="preview" || override==="1";
}

export const jewelryPreviewEnabled = canShowJewelryDemo(
  process.env.NODE_ENV,
  process.env.NEXT_PUBLIC_VERCEL_ENV,
  process.env.NEXT_PUBLIC_JEWELRY_PREVIEW,
);
