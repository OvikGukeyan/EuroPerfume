import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/prisma-client";
import { outsideCatalogArchive } from "@/src/shared/lib/catalog-archive";
import { catalogDraftProductIds } from "@/src/shared/lib/full-bottle";
import {
  buildLifecycleMail, physicalLifecycleStock, type LifecycleKind, type LifecycleLocale, type LifecycleProduct,
} from "@/src/shared/lib/lifecycle-email";
import { canOrderQuantity } from "@/src/shared/lib/orderability";

const sender = "Euro Perfume <info@euro-perfume.com>"; // Existing verified Vercel sender, not Shopify's address.
const day = 86_400_000;
const productSelect = {
  id:true, name:true, imageUrl:true, available:true, bottleParentId:true,
  stockMl:true, stockPieces:true, allowBackorder:true,
  brand:{select:{name:true}}, productGroup:{select:{onTap:true}},
} satisfies Prisma.ProductSelect;
type Product = Prisma.ProductGetPayload<{select:typeof productSelect}>;
type DB = typeof prisma | Prisma.TransactionClient;
type Kind = LifecycleKind;
type Job = {
  id:string; user_id:number; kind:Kind; cart_id:number|null; product_id:number|null;
  cart_revision:string|null; locale:LifecycleLocale; requested_at:Date;
};
type Policy = { mode:"capture" | "live"; since:Date; providerKey?:string };
type Outcome = "accepted" | "captured" | "cancelled" | "failed" | "uncertain" | "deferred";
type Failure = "rate-limited" | "provider-rejected" | "provider-unavailable" | "invalid-receipt" | "transport-unknown" | "worker-interrupted" | "internal";
type Delivery = [Outcome, string?, Failure?];
const noDeployment = new Date(0);

function policy(): Policy | null {
  if(process.env.EP_LIFECYCLE_MODE === "capture") {
    const db=process.env.DATABASE_URL;
    const fingerprint=process.env.EP_LIFECYCLE_CAPTURE_DB_SHA256;
    if(process.env.VERCEL_ENV !== "preview" || !db || !fingerprint || createHash("sha256").update(db).digest("hex")!==fingerprint) return null;
    return {mode:"capture",since:noDeployment};
  }
  if(process.env.EP_LIFECYCLE_MODE !== "live" || process.env.VERCEL_ENV !== "production") return null;
  const raw = process.env.EP_LIFECYCLE_LIVE_SINCE ?? "";
  const since = new Date(raw);
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw) || !Number.isFinite(since.getTime()) || !process.env.RESEND_API_KEY) return null;
  return {mode:"live",since,providerKey:process.env.RESEND_API_KEY};
}

const validCartToken = (token?:string) => !!token && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token);
const productWhere = { ...outsideCatalogArchive, id:{ notIn:catalogDraftProductIds }} satisfies Prisma.ProductWhereInput;

async function getCart(db:DB, cartId:number) {
  return db.cart.findUnique({where:{id:cartId},select:{
    id:true,userId:true,items:{orderBy:{id:"asc"},take:51,select:{
      id:true,quantity:true,packMl:true,secretBoxDirection:true,variationId:true,productId:true,updatedAt:true,
      variation:{select:{available:true,imageUrl:true}},
      product:{select:productSelect},
    }},
  }});
}
type ObservedCart = NonNullable<Awaited<ReturnType<typeof getCart>>>;

function cartRevision(cart:ObservedCart) {
  if(!cart.items.length || cart.items.length>50) return null;
  const shape=cart.items.map(i=>[i.id,i.productId,i.quantity,i.packMl,i.variationId,i.secretBoxDirection,i.updatedAt.toISOString()]);
  return createHash("sha256").update(JSON.stringify(shape)).digest("hex");
}

function mailProduct(p:Product, image?:string):LifecycleProduct {
  return {id:p.bottleParentId ?? p.id, bottleId:p.bottleParentId ? p.id : undefined, brand:p.brand.name, name:p.name, image:image || p.imageUrl[0]};
}

async function currentCartProducts(job:Pick<Job,"user_id"|"cart_id"|"cart_revision"|"requested_at">) {
  if(!job.cart_id) return [];
  const cart = await getCart(prisma,job.cart_id);
  if(!cart || (cart.userId !== null && cart.userId !== job.user_id) || cartRevision(cart) !== job.cart_revision) return [];
  // A checkout enquiry counts as completed for reminders, even before payment.
  if(await prisma.order.findFirst({where:{userId:job.user_id,createdAt:{gte:job.requested_at}},select:{id:true}})) return [];
  const eligible = await prisma.product.findMany({where:{AND:[
    productWhere,{id:{in:cart.items.map(i=>i.productId)}},
  ]},select:{id:true}});
  const allowed = new Set(eligible.map(p=>p.id));
  const distinct = new Map<number,LifecycleProduct>();
  for(const item of cart.items) {
    if(!allowed.has(item.productId) || !canOrderQuantity(item.product,item.quantity,item.variationId)
        || (item.variationId && !item.variation?.available)) continue;
    const product = mailProduct(item.product,item.variation?.imageUrl);
    if(!distinct.has(product.id)) distinct.set(product.id,product);
    if(distinct.size===4) break;
  }
  return [...distinct.values()];
}

type Request = {userId:number;kind:Kind; locale:LifecycleLocale; token?:string; productId?:number};

export async function lifecycleRequestState(userId:number,kind:Kind,productId?:number) {
  if(!policy()) return "disabled";
  const [record] = await prisma.$queryRaw<{status:string}[]>`
    SELECT status FROM europerfume_internal.lifecycle_email
    WHERE user_id=${userId} AND kind=${kind}
      AND (${kind}='cart' OR product_id=${productId ?? null})
      AND status IN ('waiting','leased','sending') AND expires_at>now() LIMIT 1`;
  return record ? "requested" : "ready";
}

export async function requestLifecycleMail(r:Request) {
  const cfg=policy();
  if(!cfg) return "disabled";
  return prisma.$transaction(async tx => {
    const [user] = await tx.$queryRaw<{id:number}[]>`SELECT id FROM public."User" WHERE id=${r.userId} AND verified IS NOT NULL FOR UPDATE`;
    if(!user) return "no-account";
    const now = new Date();
    if(now < cfg.since) return "disabled";
    // A repeat click never resets the requested-at or delay.
    const [prior] = await tx.$queryRaw<{status:string}[]>`
      SELECT status FROM europerfume_internal.lifecycle_email
      WHERE user_id=${r.userId} AND kind=${r.kind}
        AND (${r.kind}='cart' OR product_id=${r.productId ?? null})
        AND (status IN ('waiting','leased','sending') OR (status IN ('accepted','uncertain','captured') AND requested_at>now()-interval '24 hours'))
      ORDER BY requested_at DESC LIMIT 1`;
    if(prior) return ["waiting","leased","sending"].includes(prior.status) ? "requested" : "cooldown";
    const id=randomUUID();
    if(r.kind==="cart") {
      if(!validCartToken(r.token)) return "unavailable";
      const pointer = await tx.cart.findFirst({where:{token:r.token},select:{id:true}});
      if(!pointer) return "unavailable";
      const cart = await getCart(tx,pointer.id);
      if(!cart || (cart.userId !== null && cart.userId !== r.userId)) return "unavailable";
      const revision=cartRevision(cart);
      if(!revision) return "unavailable";
      const count = await tx.$executeRaw`
        INSERT INTO europerfume_internal.lifecycle_email(id,user_id,kind,locale,cart_id,cart_revision,eligible_at,expires_at)
        VALUES (${id}::uuid,${r.userId},'cart',${r.locale},${cart.id},${revision},${new Date(now.getTime()+day)},${new Date(now.getTime()+3*day)})
        ON CONFLICT DO NOTHING`;
      return count ? "requested" : "unavailable";
    }
    const p = await tx.product.findFirst({where:{AND:[productWhere,{id:r.productId}]},select:productSelect});
    if(!p || physicalLifecycleStock(p)) return "unavailable";
    const [budget] = await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM europerfume_internal.lifecycle_email
      WHERE user_id=${r.userId} AND kind='restock' AND status IN ('waiting','leased','sending')`;
    if(budget?.n >= 15) return "limit";
    const count = await tx.$executeRaw`
      INSERT INTO europerfume_internal.lifecycle_email(id,user_id,kind,locale,product_id,eligible_at,expires_at)
      VALUES (${id}::uuid,${r.userId},'restock',${r.locale},${p.id},${now},${new Date(now.getTime()+90*day)})
      ON CONFLICT DO NOTHING`;
    return count ? "requested" : "unavailable";
  });
}

export async function cancelLifecycleRequest(userId:number,kind:Kind,productId?:number) {
  if(!policy()) return "disabled";
  const changed=await prisma.$executeRaw`
    UPDATE europerfume_internal.lifecycle_email SET status='cancelled',completed_at=now(),cart_revision=NULL
    WHERE user_id=${userId} AND kind=${kind} AND status IN ('waiting','leased') AND (${kind}='cart' OR product_id=${productId ?? null})`;
  if(changed) return "ready";
  return await lifecycleRequestState(userId,kind,productId)==="requested" ? "too-late" : "ready";
}

async function deliver(job:Job,cfg:Policy):Promise<Delivery> {
  const user = await prisma.user.findUnique({where:{id:job.user_id},select:{verified:true,email:true}});
  if(!user?.verified) return ["cancelled"];
  let products:LifecycleProduct[];
  if(job.kind==="cart") products=await currentCartProducts(job);
  else {
    if(!job.product_id) return ["cancelled"];
    const p=await prisma.product.findFirst({where:{AND:[productWhere,{id:job.product_id}]},select:productSelect});
    if(!p) return ["cancelled"];
    if(!physicalLifecycleStock(p)) return ["deferred"];
    products=[mailProduct(p)];
  }
  if(!products.length) return ["cancelled"];
  const mail=buildLifecycleMail(job.kind,job.locale,products);
  // A listener can revoke a queued/leased request up to this atomic transition.
  // Expiry, account verification, and cart checkout are checked again at dispatch.
  const allowed=await prisma.$executeRaw`
    UPDATE europerfume_internal.lifecycle_email l SET status='sending',attempt_at=now()
    FROM public."User" u WHERE l.id=${job.id}::uuid AND l.status='leased' AND l.expires_at>now() AND u.id=l.user_id
      AND u.verified IS NOT NULL AND u.email=${user.email}
      AND (l.kind='restock' OR NOT EXISTS (SELECT 1 FROM public."Order" o WHERE o."userId"=l.user_id AND o."createdAt">=l.requested_at))`;
  if(!allowed) return ["cancelled"];
  if(cfg.mode==="capture") return ["captured"];
  try {
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST", headers:{Authorization:`Bearer ${cfg.providerKey}`,"Content-Type":"application/json","Idempotency-Key":`ep-lifecycle-${job.id}-v1`},
      body:JSON.stringify({from:sender,to:[user.email],...mail}), signal:AbortSignal.timeout(6000),
    });
    if(!response.ok) return response.status >= 500 ? ["uncertain",undefined,"provider-unavailable"]
      : ["failed",undefined,response.status === 429 ? "rate-limited" : "provider-rejected"];
    const receipt:unknown=await response.json();
    if(!receipt || typeof receipt!=="object" || !("id" in receipt) || typeof receipt.id!=="string" || !receipt.id || receipt.id.length>128) return ["uncertain",undefined,"invalid-receipt"];
    return ["accepted",receipt.id];
  } catch { return ["uncertain",undefined,"transport-unknown"]; }
}

export async function lifecycleMailReport() {
  const result = await prisma.$queryRaw<{kind:Kind;status:string;failure_code:Failure|null;count:number}[]>`
    SELECT kind,status,failure_code,count(*)::int AS count FROM europerfume_internal.lifecycle_email
    WHERE COALESCE(completed_at,attempt_at,requested_at)>now()-interval '24 hours' OR status IN ('waiting','leased','sending') GROUP BY kind,status,failure_code ORDER BY kind,status,failure_code`;
  return {status:policy() ? "configured" : "disabled",counts:result};
}

export async function runLifecycleMail() {
  const cfg=policy();
  if(!cfg || new Date() < cfg.since) return {status:"disabled",counts:{}};
  const jobs = await prisma.$transaction(async tx=>{
    // Serialize the global send budget and the state transition; no duplicate worker leases.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(270251623)`;
    await tx.$executeRaw`UPDATE europerfume_internal.lifecycle_email SET status='waiting',lease_at=NULL
      WHERE status='leased' AND lease_at<now()-interval '5 minutes'`;
    await tx.$executeRaw`UPDATE europerfume_internal.lifecycle_email SET status='expired',completed_at=now(),cart_revision=NULL
      WHERE status='waiting' AND (expires_at<=now() OR requested_at<${cfg.since})`;
    await tx.$executeRaw`UPDATE europerfume_internal.lifecycle_email SET status='uncertain',failure_code='worker-interrupted',completed_at=now(),cart_revision=NULL
      WHERE status='sending' AND attempt_at<now()-interval '5 minutes'`;
    await tx.$executeRaw`DELETE FROM europerfume_internal.lifecycle_email WHERE completed_at<now()-interval '30 days'`;
    const [budget]=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM europerfume_internal.lifecycle_email WHERE attempt_at>now()-interval '24 hours' OR status='leased'`;
    const limit=Math.max(0,Math.min(6,24-(budget?.n??0)));
    // A restock is eligible only after it genuinely has physical stock.
    return tx.$queryRaw<Job[]>`
      WITH due AS (
        SELECT l.id FROM europerfume_internal.lifecycle_email l
        JOIN public."User" u ON u.id=l.user_id AND u.verified IS NOT NULL
        WHERE l.status='waiting' AND l.eligible_at<=now() AND l.expires_at>now() AND l.requested_at>=${cfg.since}
          AND (l.kind='cart' OR EXISTS (
            SELECT 1 FROM public."Product" p JOIN public."ProductGroup" g ON g.id=p."productGroupId"
            WHERE p.id=l.product_id AND p.available AND
              CASE WHEN p."bottleParentId" IS NULL AND g."onTap" THEN p."stockMl">=2 ELSE p."stockPieces">0 END))
        ORDER BY l.eligible_at,l.id LIMIT ${limit} FOR UPDATE OF l SKIP LOCKED
      )
      UPDATE europerfume_internal.lifecycle_email l SET status='leased',lease_at=now()
      FROM due WHERE l.id=due.id
      RETURNING l.id,l.user_id,l.kind,l.cart_id,l.product_id,l.cart_revision,l.locale,l.requested_at`;
  });
  const counts:Record<Kind,Partial<Record<Outcome,number>>>={cart:{},restock:{}};
  for(const job of jobs) {
    // When transport or final recording is ambiguous, don't resend automatically.
    const [status,id,reason] = await deliver(job,cfg).catch(()=>["failed",undefined,"internal"] as Delivery);
    if(status === "deferred") {
      await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_email SET status='waiting',lease_at=NULL WHERE id=${job.id}::uuid AND status='leased'`;
      counts[job.kind].deferred=(counts[job.kind].deferred??0)+1;
      continue;
    }
    await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_email
      SET status=${status}, provider_id=${id??null}, failure_code=${reason??null}, completed_at=now(),cart_revision=NULL
      WHERE id=${job.id}::uuid AND status IN ('leased','sending')`;
    counts[job.kind][status]=(counts[job.kind][status]??0)+1;
  }
  return {status:"ok",counts};
}
