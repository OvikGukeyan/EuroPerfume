import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/prisma-client";

type ArchiveRow = {
  key: string;
  number: string;
  issuedAt: Date;
  orderId: number | null;
  standaloneId: string | null;
  customer: string | null;
  manual: boolean;
  hasPdf: boolean;
};

export function archivePeriods() {
  return prisma.$queryRaw<{ period: string; count: number }[]>`
    SELECT to_char(issued_at AT TIME ZONE 'Europe/Berlin', 'YYYY-MM') AS period, count(*)::int AS count
    FROM (
      SELECT "issuedAt" AT TIME ZONE 'UTC' AS issued_at FROM public."Invoice"
      UNION ALL SELECT issued_at FROM europerfume_internal.small_invoice
    ) AS combined GROUP BY 1 ORDER BY 1 DESC
  `;
}

export function archiveRows({ range, search, offset, limit }: {
  range?: { gte: Date; lt: Date }; search: string; offset?: number; limit?: number;
}) {
  const ordinaryDate = range ? Prisma.sql`AND i."issuedAt" >= (${range.gte.toISOString()}::timestamptz AT TIME ZONE 'UTC')
    AND i."issuedAt" < (${range.lt.toISOString()}::timestamptz AT TIME ZONE 'UTC')` : Prisma.empty;
  const smallDate = range ? Prisma.sql`AND s.issued_at >= ${range.gte.toISOString()}::timestamptz
    AND s.issued_at < ${range.lt.toISOString()}::timestamptz` : Prisma.empty;
  const ordinaryNumber = search ? Prisma.sql`AND strpos(lower(i."invoiceNumber"), lower(${search})) > 0` : Prisma.empty;
  const smallNumber = search ? Prisma.sql`AND strpos(lower(s.reference), lower(${search})) > 0` : Prisma.empty;
  const pagination = limit !== undefined ? Prisma.sql`LIMIT ${limit} OFFSET ${offset ?? 0}` : Prisma.empty;
  return prisma.$queryRaw<ArchiveRow[]>`
    SELECT * FROM (
      SELECT 'original:' || i.id::text AS key, i."invoiceNumber" AS number, i."issuedAt" AT TIME ZONE 'UTC' AS "issuedAt",
        i."orderId", NULL::text AS "standaloneId", o."fullName" AS customer, o.token LIKE 'manual-invoice:%' AS manual,
        EXISTS(SELECT 1 FROM public."InvoiceDocument" d WHERE d."invoiceId" = i.id) AS "hasPdf",
        i.id AS ordinary_id
      FROM public."Invoice" i JOIN public."Order" o ON o.id = i."orderId"
      WHERE TRUE ${ordinaryDate} ${ordinaryNumber}
      UNION ALL
      SELECT 'small:' || s.id::text, s.reference, s.issued_at, NULL::int, s.id::text, NULL::text, TRUE, TRUE, NULL::int
      FROM europerfume_internal.small_invoice s
      WHERE TRUE ${smallDate} ${smallNumber}
    ) AS merged ORDER BY "issuedAt" DESC, ordinary_id DESC NULLS LAST, key DESC
    ${pagination}
  `;
}
