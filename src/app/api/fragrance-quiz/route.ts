import { NextResponse } from "next/server";
import { parseAnswers, recommendFragrances, type Profile } from "@/src/shared/lib/fragrance-quiz";
import { quizProfile } from "@/src/shared/lib/fragrance-quiz-profiles";
import { storeAssistantCatalog } from "@/src/shared/server-lib/store-assistant-catalog";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({status:"invalid"}, { status:400, headers }); }
  const answers = parseAnswers(input);
  if (!answers) return NextResponse.json({status:"invalid"}, { status:400, headers });
  try {
    const catalog = await storeAssistantCatalog();
    const profiles = new Map<number, Profile>();
    for (const product of catalog) {
      const p = quizProfile(product);
      if (p) profiles.set(product.id, p);
    }
    const summarized = catalog.map(p => ({id:p.id, name:p.name, brand:p.brand, image:p.image,
      formats:p.formats.flatMap(f => f.purchaseProductId === p.id ? [{...f,purchaseProductId:p.id}] : []),
    }));
    return NextResponse.json(recommendFragrances(answers,summarized,profiles), { headers });
  } catch {
    return NextResponse.json({status:"unavailable"}, { status:503, headers });
  }
}
