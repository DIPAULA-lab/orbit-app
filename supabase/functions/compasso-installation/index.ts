import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

// O ticket de instalação vive no cookie do app (origem própria), não nesta função.
// Fase F1: o cliente emite __Host-orbit-install, lê esse nome com fallback para
// __Host-compasso-install e, no logout/revogação, limpa os dois. A pasta da função
// permanece com o nome atual até um PR separado.

const BASE=Deno.env.get('SUPABASE_URL')!;
const SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const hash=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const problem=(status:number,code:string,message:string)=>Object.assign(new Error(message),{status,code});
const check=(r:any)=>{if(r.error)throw problem(503,'server_unavailable','Não foi possível preparar o acesso. Tente novamente.');return r.data;};
const ticketValid=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

Deno.serve(async(req:Request)=>{
  const db=createClient(BASE,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
  const origin=req.headers.get('Origin');
  const headers:any={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  const json=(value:any,status=200)=>new Response(JSON.stringify(value),{status,headers});
  try {
    const settings=check(await db.from('compasso_runtime').select('value').eq('key','app_origins').maybeSingle());
    if(!origin||!origin.startsWith('https://')||!settings?.value?.includes(origin))throw problem(403,'not_granted','Endereço do aplicativo não autorizado.');
    headers['Access-Control-Allow-Origin']=origin;
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(req.method!=='POST')throw problem(405,'invalid_argument','Método inválido.');
    const path=new URL(req.url).pathname.split('/compasso-installation')[1]||'/';
    if(!['/issue','/consume','/revoke'].includes(path))throw problem(404,'not_found','Recurso não encontrado.');
    const raw=await req.text();if(raw.length>2000)throw problem(413,'invalid_argument','Solicitação muito grande.');
    let input:any;try{input=JSON.parse(raw||'{}');}catch{throw problem(400,'invalid_argument','Solicitação inválida.');}
    if(!input||typeof input!=='object'||Array.isArray(input))throw problem(400,'invalid_argument','Solicitação inválida.');

    if(path==='/consume') {
      if(!ticketValid(input.ticket))throw problem(401,'install_expired','Prepare novamente o acesso pelo Safari.');
      // A exclusão com retorno é atômica: o ticket autoriza uma única sessão.
      const rows=check(await db.from('compasso_install_tickets').delete().match({hash:await hash(input.ticket),origin}).gt('expires_at',new Date().toISOString()).select('user_id'));
      if(rows.length!==1)throw problem(401,'install_expired','A autorização expirou ou já foi usada. Prepare novamente pelo Safari.');
      const uid=rows[0].user_id;
      const member=check(await db.from('app_members').select('user_id').eq('user_id',uid).maybeSingle());
      const {data:account,error:accountError}=await db.auth.admin.getUserById(uid);
      if(!member||accountError||!account.user?.email_confirmed_at||!account.user?.email)throw problem(403,'not_granted','Esta conta não tem acesso.');
      // Emissão só ocorre após comprovação da sessão no Safari em /issue.
      // O Supabase verifica esse hash e cria uma sessão independente no PWA.
      const {data,error}=await db.auth.admin.generateLink({type:'magiclink',email:account.user.email});
      if(error||data.user?.id!==uid||!data.properties?.hashed_token)throw problem(503,'server_unavailable','Não foi possível preparar a sessão. Prepare novamente no Safari.');
      return json({tokenHash:data.properties.hashed_token});
    }

    const token=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
    if(!token)throw problem(401,'not_authenticated','Entre no Orbit pelo Safari primeiro.');
    const {data:auth,error:authError}=await db.auth.getUser(token);
    if(authError||!auth.user?.email_confirmed_at)throw problem(401,'not_authenticated','Sua sessão expirou. Entre novamente no Safari.');
    const uid=auth.user.id;
    const member=check(await db.from('app_members').select('user_id').eq('user_id',uid).maybeSingle());
    if(!member)throw problem(403,'not_granted','Esta conta não tem acesso ao Orbit.');
    if(path==='/revoke') {
      if(ticketValid(input.ticket))check(await db.from('compasso_install_tickets').delete().match({hash:await hash(input.ticket),user_id:uid}));
      return json({revoked:true});
    }
    check(await db.from('compasso_install_tickets').delete().eq('user_id',uid).lt('expires_at',new Date().toISOString()));
    if(ticketValid(input.ticket)) {
      const current=check(await db.from('compasso_install_tickets').select('expires_at').match({hash:await hash(input.ticket),user_id:uid,origin}).gt('expires_at',new Date(Date.now()+60000).toISOString()).maybeSingle());
      if(current)return json({ticket:input.ticket,expiresAt:current.expires_at});
    }
    const recent=check(await db.from('compasso_install_tickets').select('hash').eq('user_id',uid).gt('created_at',new Date(Date.now()-600000).toISOString()).limit(20));
    if(recent.length>=20)throw problem(429,'rate_limited','Aguarde alguns minutos para preparar outra instalação.');
    const ticket=Array.from(crypto.getRandomValues(new Uint8Array(32))).map(x=>x.toString(16).padStart(2,'0')).join('');
    const expiresAt=new Date(Date.now()+600000).toISOString();
    check(await db.from('compasso_install_tickets').insert({hash:await hash(ticket),user_id:uid,origin,expires_at:expiresAt}));
    return json({ticket,expiresAt});
  }catch(e:any){
    console.error(JSON.stringify({code:e.code||'internal_error'}));
    return json({code:e.code||'server_unavailable',message:e.code?e.message:'Não foi possível retomar o acesso. Tente novamente.'},e.status||503);
  }
});
