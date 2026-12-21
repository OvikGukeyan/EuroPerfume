# Shopify Omnisend email monitoring (read only)

The production-only cron uses the existing project `CRON_SECRET` and an encrypted
production `OMNISEND_ANALYTICS_API_KEY` with **analytics.read only**. Never use a
general-purpose key, paste the key into chat, or run the collector from preview.
Apply the private schema migration with the existing Prisma-role access pattern
before deploying the cron; no direct access is granted to API roles. When the key
is absent, the authorized route returns `not_configured` without database or API access.

The [Omnisend Reports API](https://api-docs.omnisend.com/reference/reports) returns
aggregates by **send** hour, not by event time. The cron requests the last 48
completed UTC hours, every 30 minutes at :12/:42. A database-backed claim prevents
replay or overlap using more than 48 report calls per 24 hours, below the
55-call brand-wide rate limit. Other integrations can consume that same quota.
A timeout or failure is not retried within the same slot. Stored counts have no
recipients, subjects, coupon values, URLs or provider identifiers, are limited to
the four known live workflow IDs, and are pruned after 31 days. The unpublished
Jardin workflow is not part of this allowlist.

Read only the newest two complete snapshots via an authorized database reader:

```sql
SELECT slot, completed_at, status, hour_from, hour_to, counts
FROM europerfume_internal.omnisend_report_snapshot
ORDER BY slot DESC LIMIT 2;
```

Retry the read on the next scheduled check, rather than calling Omnisend twice.
A current `claimed` row can still be in flight; treat one older than 10 minutes
as interrupted. More than 75 minutes without a completed snapshot is loss of
coverage, not a clean bill of health. `credentials`, `limited`, `request`,
`provider`, `network`, and `invalid_response` are acquisition failures,
not email failures. `ok` + no rows means Omnisend reported no activity in
the checked window, not that any send was validated. Compare the same workflow
and overlapping UTC send hour, not rolling totals; old hours dropping out
are not negative delivery changes. Do not equate reported `sent` with inbox
delivery or `clickedUnique` with copying a coupon. Skips, recipients and
individual event details are intentionally out of scope; inspect Omnisend's
authorized dashboard separately when needed. This collector cannot confirm
which draft or published design produced a send.

Mock verification (no live key or messages):
`node --import tsx --test tests/omnisend-analytics.test.ts`
