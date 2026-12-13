export const quizOptions = {
  character: ['clean', 'warm', 'woody', 'floral', 'surprise'],
  occasion: ['daily', 'evening', 'gift'],
  trail: ['soft', 'balanced', 'bold'],
  notes: ['musk', 'vanilla', 'citrus', 'woods', 'oud', 'rose', 'white-floral', 'amber', 'incense', 'fruit', 'spice', 'tonka'],
} as const;

type Value<K extends keyof typeof quizOptions> = typeof quizOptions[K][number];
type Character = Exclude<Value<'character'>, 'surprise'>;
type Occasion = Value<'occasion'>;
type Trail = Value<'trail'>;
type Note = Value<'notes'>;
type Id = number;

export type Answers = {
  character: Value<'character'>;
  occasion: Occasion;
  trail: Trail;
  likes?: readonly Note[];
  avoids?: readonly Note[];
};

export type Profile = {
  character: readonly Character[];
  occasions: readonly Occasion[];
  trail?: Trail;
  notes: readonly Note[];
  // Explicit per group: an omitted group is unknown, not absent.
  reviewedAbsent?: readonly Note[];
  discovery?: boolean;
};

type CatalogFormat = { kind: 'decant' | 'bottle'; ml: number; cents: number; purchaseProductId: Id };
export type CatalogFragrance = { id: Id; brand: string; name: string; image?: string; formats: readonly CatalogFormat[] };
type Reason = 'character' | 'occasion' | 'trail' | 'favorite-note' | 'lighter' | 'discovery';
type Role = 'best' | 'lighter' | 'discovery' | 'alternative';

export type Pick = {
  role: Role; id: Id; purchaseProductId: Id; ml: 2; cents: number; brand: string; name: string;
  image?: string; reasons: Reason[]; matchedNotes: Note[];
};

const isValid = <T>(value: unknown, options: readonly T[]): value is T => options.includes(value as T);
const validNotes = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.length <= 3 && value.every(n => isValid(n, quizOptions.notes)));
const trailLevel: Record<Trail, number> = { soft: 0, balanced: 1, bold: 2 };

export function parseAnswers(input: unknown): Answers | null {
  if (!input || typeof input !== 'object') return null;
  const { character, occasion, trail, likes, avoids } = input as Record<string, unknown>;
  if (!isValid(character, quizOptions.character) || !isValid(occasion, quizOptions.occasion) ||
      !isValid(trail, quizOptions.trail) || !validNotes(likes) || !validNotes(avoids)) return null;
  const avoidList = [...new Set(avoids as Note[] | undefined)];
  const likeList = [...new Set(likes as Note[] | undefined)].filter(n => !avoidList.includes(n));
  return { character, occasion, trail, likes: likeList, avoids: avoidList };
}

export function recommendFragrances(input: unknown, catalog: readonly CatalogFragrance[], profiles: ReadonlyMap<Id, Profile>) {
  const a = parseAnswers(input);
  if (!a) return { status: 'invalid' as const, picks: [], totalCents: null };
  const ranked = catalog.flatMap(p => {
    const f = profiles.get(p.id);
    // Format list comes from the current public, server-authorized catalog.
    const buy = p.formats.find(x => x.kind === 'decant' && x.ml === 2 &&
      Number.isSafeInteger(x.cents) && x.cents > 0 && x.purchaseProductId === p.id);
    if (!f || !buy || a.avoids?.some(n => f.notes.includes(n) || !f.reviewedAbsent?.includes(n))) return [];
    const matchedNotes = (a.likes ?? []).filter(n => f.notes.includes(n));
    const character = a.character !== 'surprise' && f.character.includes(a.character);
    const occasion = f.occasions.includes(a.occasion);
    const delta = f.trail ? Math.abs(trailLevel[a.trail] - trailLevel[f.trail]) : null;
    const reasons: Reason[] = [];
    if (character) reasons.push('character');
    if (occasion) reasons.push('occasion');
    if (delta === 0) reasons.push('trail');
    if (matchedNotes.length) reasons.push('favorite-note');
    // No filler if the fragrance shares neither the requested character nor a favorite note.
    if (!(character || matchedNotes.length || a.character === 'surprise')) return [];
    const score = 7 * Number(character) + 3 * matchedNotes.length + 3 * Number(occasion) + (delta === null ? 0 : 2 - 2 * delta) + Number(a.character === 'surprise');
    return score > 0 ? [{ p, buy, f, score, matchedNotes, reasons }] : [];
  }).sort((x, y) => y.score - x.score || x.p.id - y.p.id);

  if (!ranked.length) return { status: 'no-match' as const, picks: [], totalCents: null };
  type Candidate = typeof ranked[number];
  const picks: Pick[] = [];
  function add(row: Candidate, role: Role, reason?: Reason) {
    picks.push({ role, id: row.p.id, purchaseProductId: row.buy.purchaseProductId, ml: 2, cents: row.buy.cents,
      brand: row.p.brand, name: row.p.name, image: row.p.image,
      reasons: reason ? [...row.reasons, reason] : row.reasons, matchedNotes: row.matchedNotes });
  }
  const best = ranked[0];
  add(best, 'best');
  const lighter = ranked.find(row => row.p.id !== best.p.id && row.f.trail && best.f.trail && trailLevel[row.f.trail] < trailLevel[best.f.trail]);
  if (lighter) add(lighter, 'lighter', 'lighter');
  const discovery = ranked.find(row => !picks.some(p => p.id === row.p.id) && row.f.discovery);
  if (discovery) add(discovery, 'discovery', 'discovery');
  for (const row of ranked) {
    if (picks.length === 3) break;
    if (!picks.some(p => p.id === row.p.id)) add(row, 'alternative');
  }
  return { status: 'ok' as const, picks, totalCents: picks.reduce((sum, p) => sum + p.cents, 0) };
}
