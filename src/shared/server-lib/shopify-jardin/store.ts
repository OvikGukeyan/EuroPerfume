import "server-only";
import {prisma} from "@/prisma/prisma-client";
import {Prisma} from "@prisma/client";
import {randomBytes,randomUUID} from "node:crypto";
import {chooseTier,HOLD_MINUTES,type Tier,type Locale} from "./rules";

export type Row={token:string;client_id:string;customer_id:string|null;locale:Locale;percentage:Tier;
 phase:"held"|"minting"|"awarded";delivery:"waiting"|"dispatching"|"accepted"|"unknown"|"rejected";
 expires_at:Date;bound_at:Date|null;lease_until:Date|null;code:string|null;discount_id:string|null};
type Control={active:boolean;window_starts_at:Date;window_ends_at:Date|null;email_window_limit:number;db_now:Date;window_open:boolean|null};

export async function active(shop:string){
 const r=await prisma.$queryRaw<{active:boolean}[]>`SELECT active AND email_window_limit>0 AND now()>=window_starts_at AND now()<window_ends_at AND current_setting('europerfume.jardin_shop',true)=${shop} AS active FROM europerfume_shopify_jardin.control WHERE singleton`;
 return r[0]?.active===true;
}

export async function hold(clientId:string,customerId:string|null,locale:Locale):Promise<{row:Row|null;reason?:"inactive"|"sold_out";prior?:boolean}>{
 return prisma.$transaction(async tx=>{
  const [settings]=await tx.$queryRaw<Control[]>`SELECT *, now() AS db_now, (now()>=window_starts_at AND now()<window_ends_at) AS window_open FROM europerfume_shopify_jardin.control WHERE singleton FOR UPDATE`;
  if(!settings?.active||settings.window_open!==true||!settings.email_window_limit)return {row:null,reason:"inactive"};
  if(customerId){
   const [prior]=await tx.$queryRaw<Row[]>`SELECT * FROM europerfume_shopify_jardin.claims WHERE customer_id=${customerId} AND phase<>'held' LIMIT 1`;
   if(prior)return {row:prior,prior:true};
  }
  const [previous]=await tx.$queryRaw<Row[]>`SELECT * FROM europerfume_shopify_jardin.claims WHERE phase='held' AND expires_at>now() AND (
     (client_id=${clientId}::uuid AND (customer_id IS NULL OR customer_id=${customerId})) OR
     (customer_id IS NOT NULL AND customer_id=${customerId})
   ) ORDER BY created_at ASC LIMIT 1`;
  if(previous)return {row:previous};
  const [cap]=await tx.$queryRaw<{pending:number;window_count:number}[]>`SELECT
   count(*) FILTER(WHERE phase='held' AND expires_at>now())::int AS pending,
   count(*) FILTER(WHERE bound_at>=${settings.window_starts_at}
     OR (phase='held' AND expires_at>now()))::int AS window_count
   FROM europerfume_shopify_jardin.claims`;
  if(cap.pending>=60||cap.window_count>=settings.email_window_limit)return {row:null,reason:"sold_out"};
  const totals=await tx.$queryRaw<{percentage:Tier;count:number}[]>`SELECT percentage,count(*)::int AS count
   FROM europerfume_shopify_jardin.claims WHERE phase<>'held' OR expires_at>now() GROUP BY percentage`;
  const tier=chooseTier(Object.fromEntries(totals.map(x=>[x.percentage,x.count])));
  if(tier===null)return {row:null,reason:"sold_out"};
  const [row]=await tx.$queryRaw<Row[]>`INSERT INTO europerfume_shopify_jardin.claims
   (token,client_id,customer_id,locale,percentage,expires_at)
   VALUES (${randomUUID()}::uuid,${clientId}::uuid,${customerId},${locale},${tier},now()+make_interval(mins=>${HOLD_MINUTES}))
   RETURNING *`;
  return {row};
 },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted,timeout:6500});
}

export async function reservation(token:string,customerId:string|null){
 const [row]=await prisma.$queryRaw<Row[]>`SELECT * FROM europerfume_shopify_jardin.claims WHERE token=${token}::uuid
   AND (customer_id IS NULL OR customer_id=${customerId}) AND (phase<>'held' OR expires_at>now())`;
 return row??null;
}

export async function bind(token:string,customerId:string,locale:Locale):Promise<{row:Row|null;prior?:boolean;work?:boolean}>{
 return prisma.$transaction(async tx=>{
  const [control]=await tx.$queryRaw<Control[]>`SELECT *, now() AS db_now, (now()>=window_starts_at AND now()<window_ends_at) AS window_open FROM europerfume_shopify_jardin.control WHERE singleton FOR UPDATE`;
  if(!control?.active)return {row:null};
  const [prior]=await tx.$queryRaw<Row[]>`SELECT * FROM europerfume_shopify_jardin.claims WHERE customer_id=${customerId} AND phase<>'held' LIMIT 1`;
  if(prior&&prior.token!==token)return {row:prior,prior:true};
  const [row]=await tx.$queryRaw<Row[]>`SELECT * FROM europerfume_shopify_jardin.claims WHERE token=${token}::uuid AND (customer_id IS NULL OR customer_id=${customerId}) FOR UPDATE`;
  if(!row)return {row:null};
  if(row.phase==="awarded")return {row};
  if(row.phase==="held"&&(row.expires_at.getTime()<=control.db_now.getTime()||control.window_open!==true))return {row:null};
  if(row.phase==="minting"&&row.lease_until&&row.lease_until.getTime()>control.db_now.getTime())return {row,work:false};
  const [bound]=await tx.$queryRaw<Row[]>`UPDATE europerfume_shopify_jardin.claims SET
    customer_id=${customerId},locale=CASE WHEN phase='held' THEN ${locale} ELSE locale END,
    phase='minting',code=COALESCE(code,${"EP-SHOP-"+randomBytes(16).toString("hex").toUpperCase()}),
    bound_at=COALESCE(bound_at,now()),lease_until=now()+interval '60 seconds'
   WHERE token=${token}::uuid RETURNING *`;
  return {row:bound,work:true};
 },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted,timeout:6500});
}

export async function recordUniqueDiscount(token:string,customerId:string,id:string){
 const [row]=await prisma.$queryRaw<Row[]>`UPDATE europerfume_shopify_jardin.claims SET phase='awarded',discount_id=${id},lease_until=NULL
  WHERE token=${token}::uuid AND customer_id=${customerId} AND phase='minting' RETURNING *`;
 return row??await reservation(token,customerId);
}

export async function beginEmail(token:string,customerId:string){
 const count=await prisma.$executeRaw`UPDATE europerfume_shopify_jardin.claims SET delivery='dispatching'
  WHERE token=${token}::uuid AND customer_id=${customerId} AND phase='awarded' AND delivery='waiting'`;
 return count===1;
}

export async function finishEmail(token:string,customerId:string,delivery:"accepted"|"unknown"|"rejected"){
 await prisma.$executeRaw`UPDATE europerfume_shopify_jardin.claims SET delivery=${delivery}
  WHERE token=${token}::uuid AND customer_id=${customerId} AND delivery='dispatching'`;
}


export async function activeBootstrap(shop:string,proof:{customerId:string;openedAt:Date;expiresAt:Date}){
 const result=await prisma.$queryRaw<{active:boolean}[]>`
  SELECT c.active AND c.email_window_limit=1 AND now()>=c.window_starts_at AND now()<c.window_ends_at
   AND c.window_starts_at>=${proof.openedAt} AND c.window_ends_at<=${proof.expiresAt}
   AND current_setting('europerfume.jardin_shop',true)=${shop}
   AND current_setting('europerfume.jardin_bootstrap_fixture',true)='separate-qa-db-v1'
   AND NOT EXISTS(SELECT 1 FROM europerfume_shopify_jardin.claims
     WHERE (phase<>'held' OR expires_at>now())
       AND (customer_id IS DISTINCT FROM ${proof.customerId} OR created_at<${proof.openedAt}))
   AND (SELECT count(*) FROM europerfume_shopify_jardin.claims WHERE phase<>'held')<=1 AS active
   FROM europerfume_shopify_jardin.control c WHERE singleton`;
 return result[0]?.active===true;
}
