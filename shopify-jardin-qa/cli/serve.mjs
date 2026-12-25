/* Dedicated Shopify CLI preview listener; never serve EuroPerfume storefront routes. */
import {createServer} from 'node:http';
const shop='euro-perfume-jardin-qa.myshopify.com';
const path='/api/shopify-jardin/proxy';
const port=Number(process.env.PORT||process.env.BACKEND_PORT||process.env.SERVER_PORT||4317);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid dev port');
if(process.env.VERCEL_ENV||process.env.NODE_ENV==='production')throw new Error('QA runtime only');
if(process.env.EP_SHOPIFY_JARDIN_SHOP && process.env.EP_SHOPIFY_JARDIN_SHOP!==shop)throw new Error('Wrong shop');
if(process.env.EP_SHOPIFY_JARDIN_MODE && process.env.EP_SHOPIFY_JARDIN_MODE!=='test')throw new Error('Wrong mode');
const db=new URL(process.env.DATABASE_URL||'postgresql://qa:qa@127.0.0.1:65432/ep_jardin_qa');
if(db.protocol!=='postgresql:'||db.hostname!=='127.0.0.1'||db.pathname!=='/ep_jardin_qa')throw new Error('Dedicated loopback QA database required');
Object.assign(process.env,{NODE_ENV:'development',DATABASE_URL:db.href,EP_SHOPIFY_JARDIN_MODE:'test',EP_SHOPIFY_JARDIN_SHOP:shop,EP_SHOPIFY_JARDIN_ORIGIN:'https://'+shop});
if(process.env.SHOPIFY_API_KEY)process.env.EP_SHOPIFY_JARDIN_CLIENT_ID=process.env.SHOPIFY_API_KEY;
if(process.env.SHOPIFY_API_SECRET)process.env.EP_SHOPIFY_JARDIN_CLIENT_SECRET=process.env.SHOPIFY_API_SECRET;
if(process.env.EP_SHOPIFY_JARDIN_ENABLED==='yes' && (!process.env.SHOPIFY_API_KEY||!process.env.SHOPIFY_API_SECRET||process.env.EP_SHOPIFY_JARDIN_BOOTSTRAP!=='yes'))throw new Error('QA-only bootstrap prerequisites missing');
const handlers=await import('../../src/app/api/shopify-jardin/proxy/route.ts');
const server=createServer(async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(body))};
 try{
  const url=new URL(req.url||'/', 'http://127.0.0.1:'+port);
  if(url.pathname==='/'&&req.method==='GET')return send(200,{stage:'isolated-qa',publicClaims:false});
  if(url.pathname!==path||!['GET','POST'].includes(req.method))return send(404,{state:'inactive'});
  const chunks=[];let n=0;
  if(req.method==='POST')for await(const chunk of req){n+=chunk.length;if(n>1536)return send(413,{state:'inactive'});chunks.push(chunk);}
  const headers=new Headers();for(const name of ['origin','content-type','content-length'])if(typeof req.headers[name]==='string')headers.set(name,req.headers[name]);
  const request=new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
  const response=await handlers[req.method](request);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{return send(503,{state:'inactive'});}
});
server.listen(port,'127.0.0.1',()=>console.log('Isolated Jardin QA listener ready on loopback'));
