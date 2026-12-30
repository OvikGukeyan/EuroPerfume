import { createHash, randomBytes } from "node:crypto";

// A narrow interface also allows testing the actual parameterized SQL with a
// disposable PostgreSQL implementation, without opening the real database.
type Query = { $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T> };
const tokenFormat = /^reset_[a-f0-9]{64}$/;
export const newResetToken = () => `reset_${randomBytes(32).toString("hex")}`;
export const isResetToken = (token: unknown): token is string => typeof token === "string" && tokenFormat.test(token);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export const validResetPassword = (password: unknown): password is string =>
  typeof password === "string" && password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72;

// One token per verified account, separately from its signup token. Atomic
// conflict handling also places a two-minute cooldown on repeated requests.
export async function issuePasswordReset(db: Query, email: string, token: string) {
  if (!isResetToken(token)) throw new Error("Invalid reset token");
  const issued = await db.$queryRaw<{ email: string }[]>`
    WITH candidate AS (
      SELECT id, email, password FROM public."User"
      WHERE email = ${email} AND verified IS NOT NULL
    ), issued AS (
      INSERT INTO europerfume_internal.password_reset AS r
        (user_id, token_hash, password_fingerprint, created_at, expires_at)
      SELECT id, ${digest(token)}, encode(sha256(convert_to(password,'UTF8')),'hex'), now(), now()+interval '1 hour'
      FROM candidate
      ON CONFLICT (user_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,
        password_fingerprint=EXCLUDED.password_fingerprint, created_at=EXCLUDED.created_at, expires_at=EXCLUDED.expires_at
      WHERE r.created_at <= now()-interval '2 minutes'
      RETURNING user_id
    ) SELECT candidate.email FROM issued JOIN candidate ON candidate.id=issued.user_id`;
  return issued[0]?.email ?? null;
}

export async function isUsablePasswordReset(db: Query, token: unknown) {
  if (!isResetToken(token)) return false;
  const rows = await db.$queryRaw<{ valid: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM europerfume_internal.password_reset r JOIN public."User" u ON u.id=r.user_id
      WHERE r.token_hash=${digest(token)} AND r.expires_at>now() AND u.verified IS NOT NULL
        AND r.password_fingerprint=encode(sha256(convert_to(u.password,'UTF8')),'hex')
    ) AS valid`;
  return rows[0]?.valid === true;
}

export async function consumePasswordReset(db: Query, token: unknown, passwordHash: string) {
  if (!isResetToken(token)) return false;
  // Single statement: concurrent retries cannot claim a token twice, and an
  // intervening password change invalidates this token. Never change verified.
  const rows = await db.$queryRaw<{ id: number }[]>`
    WITH claimed AS (
      DELETE FROM europerfume_internal.password_reset
      WHERE token_hash=${digest(token)} AND expires_at>now()
      RETURNING user_id, password_fingerprint
    ) UPDATE public."User" u SET password=${passwordHash}, "updatedAt"=now()
      FROM claimed WHERE u.id=claimed.user_id AND u.verified IS NOT NULL
        AND claimed.password_fingerprint=encode(sha256(convert_to(u.password,'UTF8')),'hex')
      RETURNING u.id`;
  return rows.length === 1;
}
