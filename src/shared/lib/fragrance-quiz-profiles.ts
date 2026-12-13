import { quizOptions, type Profile } from "./fragrance-quiz";

type FragranceFacts = {
  name: string; brand: string;
  notes: readonly { ru: string; de: string; stage: string }[];
  families: readonly { ru: string; de: string }[];
};
type Note = Profile["notes"][number];
const patterns: Record<Note, RegExp> = {
  musk:/мускус|moschus|\bmusk\b/iu, vanilla:/ванил|vanill/iu,
  citrus:/цитрус|бергамот|грейпфрут|лимон|мандарин|юзу|citrus|zitrus|bergamott|grapefruit|zitrone|mandarine|yuzu/iu,
  woods:/древес|кедр|сандал|ветивер|гуаяк|гваяк|holz|zed[e]?r|vetiver|wood/iu,
  oud:/\boud\b|\baoud\b|agarholz|(?:^|\s)уд(?:$|\s)|удов|агар/iu,
  rose:/(?:^|\s)роз[аыеу]?(?:$|\s)|\brosen?\b/iu,
  "white-floral":/жасмин|тубероз|гардени|самбак|флердоранж|лили|белоцвет|белые цвет|jasmin|tuberose|gardenie|orangenbl[uü]te|lilie|wei[sß]se? bl[uü]ten/iu,
  amber:/амбр(?!окс)|лабданум|бензоин|\bamber\b|labdanum|benzoe/iu,
  incense:/ладан|олибанум|дым|weihrauch|olibanum|rauch|incense/iu,
  fruit:/фрукт|ягод|инжир|яблок|груш|персик|манго|смород|вишн|frucht|fr[uü]cht|beeren|feige|apfel|birne|pfirsich|mango|kirsche/iu,
  spice:/прян|перец|кардамон|кориц|шафран|гвоздик|имбир|w[uü]rz|pfeffer|kardamom|zimt|safran|nelke|ingwer/iu,
  tonka:/тонк[аи]|tonka/iu,
};
const normalize = (s:string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const trailHints: Record<string, NonNullable<Profile["trail"]>> = {
  "essential parfums|the musc": "soft",
  "essential parfums|bois imperial": "bold",
  "byredo|blanche": "soft",
  "byredo|mojave ghost": "soft",
  "vilhelm parfumerie|dear polly": "balanced",
  "amouage|guidance": "bold",
  "maison francis kurkdjian|aqua universalis": "soft",
  "maison francis kurkdjian|grand soir": "bold",
  "initio parfums prives|atomic rose": "bold",
  "nishane|wulong cha": "balanced",
};
export function quizProfile(p: FragranceFacts): Profile | null {
  const hasPyramid = ["TOP","HEART","BASE"].every(stage => p.notes.some(n => n.stage === stage && (n.ru.trim() || n.de.trim())));
  const evidence = [...p.notes, ...p.families].map(l => l.ru + " " + l.de);
  if (!evidence.length) return null;
  const notes = quizOptions.notes.filter(n => evidence.some(x => patterns[n].test(x)));
  const families = p.families.map(x => x.ru+" "+x.de).join(" ");
  const character: Profile["character"][number][] = [];
  if (/свеж|цитрус|водн|зелен|зелён|альдегид|frisch|zitr|aquat|gr[uü]n/i.test(families) || notes.includes("citrus") || notes.includes("musk") && !notes.includes("oud")) character.push("clean");
  if (/гурман|амбров|восточ|gourmand|oriental|amber/i.test(families) || notes.some(n => n==="vanilla" || n==="amber" || n==="tonka")) character.push("warm");
  if (/древес|holz|wood/i.test(families) || notes.some(n=>n==="woods" || n==="oud")) character.push("woody");
  if (/цветоч|floral|blum/i.test(families) || notes.some(n=>n==="rose" || n==="white-floral")) character.push("floral");
  if (!character.length && !notes.length) return null;
  const trail = trailHints[normalize(p.brand)+"|"+normalize(p.name)];
  const occasions: Profile["occasions"][number][] = [];
  if (character.includes("clean") || trail==="soft") occasions.push("daily");
  if (trail==="bold" || character.includes("warm") || notes.includes("incense")) occasions.push("evening");
  if (trail==="balanced" || character.includes("floral") || character.includes("clean")) occasions.push("gift");
  return { character, occasions, trail, notes,
    // These are NOT ingredients: only exclude listed notes from documented pyramids.
    reviewedAbsent: hasPyramid ? quizOptions.notes.filter(n => !notes.includes(n)) : [],
    discovery: notes.includes("incense") || notes.includes("oud"),
  };
}
