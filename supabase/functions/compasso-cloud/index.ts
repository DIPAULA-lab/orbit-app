import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import webpush from 'npm:web-push@3.6.7';
import { preferences, reminders } from './reminders.mjs';
import { deleteAccount } from './account-delete.mjs';

const BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const sb = () => createClient(BASE, SERVICE, {auth:{persistSession:false,autoRefreshToken:false}});
const endpoint = `${BASE}/functions/v1/compasso-cloud`;
const problem = (status:number,code:string,message:string) => Object.assign(new Error(message),{status,code});
const hash = async (text:string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const check = (result:any) => {if(result.error)throw problem(503,'server_unavailable','Não foi possível acessar os dados na nuvem.');return result.data;};
async function runtime(db:any,key:string) {return check(await db.from('compasso_runtime').select('value').eq('key',key).maybeSingle())?.value;}
async function body(req:Request) {
  const text=await req.text();if(text.length>16000)throw problem(413,'invalid_argument','Solicitação muito grande.');
  try{return text?JSON.parse(text):{};}catch{throw problem(400,'invalid_argument','Solicitação inválida.');}
}
async function sessionUser(req:Request,db:any) {
  const token=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  if(!token)throw problem(401,'not_authenticated','Entre no Orbit.');
  const {data,error}=await db.auth.getUser(token);
  if(error||!data.user)throw problem(401,'not_authenticated','Sua sessão expirou. Entre novamente.');
  return data.user;
}
async function user(req:Request,db:any) {
  const account=await sessionUser(req,db);
  const member=check(await db.from('app_members').select('user_id').eq('user_id',account.id).maybeSingle());
  if(!member)throw problem(403,'not_granted','Esta conta ainda não tem acesso ao Orbit.');
  return account;
}
async function jobAuthorized(req:Request,db:any) {
  const candidate=req.headers.get('X-Compasso-Job');
  if(!candidate||candidate.length>200)return false;
  const secret=await runtime(db,'cron_token');
  // Compara hashes de tamanho fixo sem interromper no primeiro caractere.
  const a=await hash(candidate),b=await hash(secret||'');let diff=0;
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
async function vapid(db:any) {
  let keys=await runtime(db,'vapid');
  if(!keys) {
    const generated=webpush.generateVAPIDKeys();
    check(await db.from('compasso_runtime').upsert({key:'vapid',value:generated},{onConflict:'key',ignoreDuplicates:true}));
    keys=await runtime(db,'vapid');
  }
  return keys;
}
async function docs(db:any,uid:string) {
  const rows=[];
  for(let from=0;;from+=1000) {
    const batch=check(await db.from('docs').select('collection,id,data').eq('user_id',uid).in('collection',['meta','tasks','habits','habitlog','events','workouts']).order('collection').order('id').range(from,from+999));
    rows.push(...batch);if(batch.length<1000)break;
  }
  return rows;
}
function pushEndpoint(value:string) {
  try {
    const url=new URL(value),h=url.hostname;
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&
      (h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h==='fcm.googleapis.com'||h.endsWith('.notify.windows.com')||h==='updates.push.services.mozilla.com'||h.endsWith('.push.services.mozilla.com'));
  }catch{return false;}
}
async function deliver(db:any,device:any,message:any,keys:any) {
  const target=new URL(message.url,device.app_url).href;
  const payload=JSON.stringify({title:String(message.title).slice(0,120),body:String(message.body).slice(0,500),url:target,tag:message.key});
  try {
    await webpush.sendNotification(device.subscription,payload,{
      vapidDetails:{subject:'mailto:matheusdepaula7323@gmail.com',publicKey:keys.publicKey,privateKey:keys.privateKey},
      TTL:Math.max(1,Math.min(3600,Math.ceil((message.expiresAt-Date.now())/1000))),urgency:'normal',timeout:12000,
    });
    return 'sent';
  } catch(e:any) {
    if(e.statusCode===404||e.statusCode===410) {
      check(await db.from('compasso_push_devices').delete().eq('id',device.id));return 'expired';
    }
    throw problem(502,'push_unavailable','O serviço de notificações não aceitou o aviso. Tente novamente em instantes.');
  }
}

async function connection(db:any,uid:string) {return check(await db.from('compasso_connections').select('*').eq('user_id',uid).maybeSingle());}
async function stravaFetch(path:string,token:string) {
  const res=await fetch(`https://www.strava.com/api/v3${path}`,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15000)});
  if(res.status===429)throw problem(429,'rate_limited','O limite do Strava foi atingido. A sincronização será retomada automaticamente.');
  if(res.status===401||res.status===403)throw problem(409,'needs_reauth','Autorize novamente o Strava nos Ajustes.');
  if(res.status===404)throw problem(404,'activity_not_found','Atividade removida do Strava.');
  if(!res.ok)throw problem(502,'strava_unavailable','O Strava está indisponível. Tentaremos novamente.');
  return await res.json();
}
async function stravaToken(db:any,uid:string,data:any,app:any) {
  if(data.access_token&&data.expires_at>Date.now()/1000+180)return data;
  const response=await fetch('https://www.strava.com/oauth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_id:app.client_id,client_secret:app.client_secret,grant_type:'refresh_token',refresh_token:data.refresh_token}),signal:AbortSignal.timeout(15000)});
  if(response.status===429)throw problem(429,'rate_limited','Limite temporário do Strava. Tentaremos novamente.');
  if(response.status===400||response.status===401)throw problem(409,'needs_reauth','Autorize novamente o Strava nos Ajustes.');
  if(!response.ok)throw problem(502,'strava_unavailable','Não foi possível renovar a conexão do Strava.');
  const token=await response.json();
  if(!token.access_token||!token.refresh_token)throw problem(502,'strava_unavailable','O Strava retornou uma autorização incompleta.');
  data={...data,access_token:token.access_token,refresh_token:token.refresh_token,expires_at:token.expires_at};
  check(await db.from('compasso_connections').update({data}).eq('user_id',uid));return data;
}
function workout(activity:any,existing:any={}) {
  // mesmos tipos de public/index.html (sportType)
  const sport=activity.sport_type||activity.type||'',type=/Run$/.test(sport)?'run':sport==='WeightTraining'?'strength':sport==='Swim'?'swim':/Ride$|^Handcycle$|^Velomobile$/.test(sport)?'ride':/^(Walk|Hike)$/.test(sport)?'walk':'other';
  const start=String(activity.start_date_local||'');
  return {...existing,type,title:activity.name||sport,date:start.slice(0,10),startTime:start.slice(11,16),durMin:Math.round((activity.moving_time||0)/60),
    km:Math.round((activity.distance||0)/10)/100,timeSec:activity.moving_time||0,calories:Math.round(activity.calories||existing.calories||0),
    effort:activity.suffer_score||existing.effort||0,
    avgHr:Math.round(activity.average_heartrate||existing.avgHr||0),maxHr:Math.round(activity.max_heartrate||existing.maxHr||0),elev:Math.round(activity.total_elevation_gain||existing.elev||0),
    sport,source:'strava',stravaId:String(activity.id),exercises:existing.exercises||[],notes:existing.notes||''};
}
async function saveActivity(db:any,uid:string,activity:any) {
  const id=`strava-${activity.id}`;
  const previous=check(await db.from('docs').select('data').match({user_id:uid,collection:'workouts',id}).maybeSingle());
  const data=workout(activity,previous?.data);
  if(!data.date)return;
  if(JSON.stringify(data)!==JSON.stringify(previous?.data))check(await db.from('docs').upsert({user_id:uid,collection:'workouts',id,data,updated_at:new Date().toISOString()},{onConflict:'user_id,collection,id'}));
}
async function syncStrava(db:any,uid:string,force=false,activityId?:number,deleted=false) {
  let row=await connection(db,uid);
  if(!row?.data?.refresh_token)throw problem(409,'not_configured','Conecte o Strava nos Ajustes.');
  if(!activityId&&!force&&row.last_sync&&Date.now()-Date.parse(row.last_sync)<15*60000)return;
  const locked=check(await db.from('compasso_connections').update({lease_until:new Date(Date.now()+90000).toISOString()}).eq('user_id',uid).or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`).select('user_id'));
  if(!locked.length)return;
  try {
    const app=await runtime(db,'strava_app');
    if(!app)throw problem(409,'not_configured','A conexão do Strava ainda está sendo preparada.');
    let data=await stravaToken(db,uid,row.data,app);
    if(!data.athlete_id) {
      const athlete=await stravaFetch('/athlete',data.access_token);
      data={...data,athlete_id:athlete.id,athlete:[athlete.firstname,athlete.lastname].filter(Boolean).join(' ')};
      check(await db.from('compasso_connections').update({data}).eq('user_id',uid));
    }
    if(activityId) {
      // Confirma exclusões na API: o webhook do Strava não tem assinatura.
      try {await saveActivity(db,uid,await stravaFetch(`/activities/${activityId}`,data.access_token));}
      catch(e:any) {
        if(deleted&&e.code==='activity_not_found')check(await db.from('docs').delete().match({user_id:uid,collection:'workouts',id:`strava-${activityId}`}));
        else throw e;
      }
    } else {
      const activities=await stravaFetch('/athlete/activities?per_page=200&page=1',data.access_token);
      let details=0;
      for(let activity of activities) {
        const known=check(await db.from('docs').select('id').match({user_id:uid,collection:'workouts',id:`strava-${activity.id}`}).maybeSingle());
        if(!known&&details<4) {activity=await stravaFetch(`/activities/${activity.id}`,data.access_token);details++;}
        await saveActivity(db,uid,activity);
      }
      // Histórico maior que 200 atividades é trazido em páginas, sem bloquear a tela.
      if(activities.length===200&&data.backfill_page!==0) {
        const page=data.backfill_page||2,older=await stravaFetch(`/athlete/activities?per_page=200&page=${page}`,data.access_token);
        for(const activity of older)await saveActivity(db,uid,activity);
        data={...data,backfill_page:older.length===200?page+1:0};
        check(await db.from('compasso_connections').update({data}).eq('user_id',uid));
      }
    }
    check(await db.from('compasso_connections').update({last_sync:new Date().toISOString(),last_error:null}).eq('user_id',uid));
  } catch(e:any) {
    check(await db.from('compasso_connections').update({last_error:e.code||'strava_unavailable',last_sync:new Date().toISOString()}).eq('user_id',uid));throw e;
  } finally {check(await db.from('compasso_connections').update({lease_until:null}).eq('user_id',uid));}
}

async function scheduler(db:any) {
  const now=new Date().toISOString();
  check(await db.from('compasso_cloud_jobs').upsert({name:'minute',lease_until:now},{onConflict:'name',ignoreDuplicates:true}));
  const lock=check(await db.from('compasso_cloud_jobs').update({lease_until:new Date(Date.now()+55000).toISOString()}).eq('name','minute').lte('lease_until',now).select('name'));
  if(!lock.length)return {busy:true};
  let sent=0,failed=0;
  try {
    const keys=await vapid(db),devices=check(await db.from('compasso_push_devices').select('*').order('id').limit(500));
    const users=[...new Set(devices.map((d:any)=>d.user_id))];
    for(const uid of users) {
      const member=check(await db.from('app_members').select('user_id').eq('user_id',uid).maybeSingle());if(!member)continue;
      const messages=reminders(await docs(db,uid));
      for(const device of devices.filter((d:any)=>d.user_id===uid))for(const message of messages) {
        check(await db.from('compasso_push_deliveries').upsert({device_id:device.id,event_key:message.key,expires_at:new Date(message.expiresAt).toISOString()},{onConflict:'device_id,event_key',ignoreDuplicates:true}));
        const claim=check(await db.from('compasso_push_deliveries').update({lease_until:new Date(Date.now()+60000).toISOString()}).match({device_id:device.id,event_key:message.key,state:'pending'}).or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`).select('attempts'));
        if(!claim.length)continue;
        try {
          const state=await deliver(db,device,message,keys);
          check(await db.from('compasso_push_deliveries').update({state,sent_at:new Date().toISOString(),attempts:claim[0].attempts+1}).match({device_id:device.id,event_key:message.key}));sent++;
        }catch {failed++;check(await db.from('compasso_push_deliveries').update({attempts:claim[0].attempts+1}).match({device_id:device.id,event_key:message.key}));}
      }
    }
    check(await db.from('compasso_oauth_states').delete().lt('expires_at',now));
    check(await db.from('compasso_push_deliveries').delete().lt('created_at',new Date(Date.now()-7*864e5).toISOString()));
    check(await db.from('compasso_cloud_jobs').update({last_success:now,last_error:failed?'push_retry':null}).eq('name','minute'));
    return {sent,failed};
  } finally {check(await db.from('compasso_cloud_jobs').update({lease_until:new Date().toISOString()}).eq('name','minute'));}
}
async function registerWebhook(db:any) {
  const app=await runtime(db,'strava_app'),verify=await runtime(db,'webhook_verify');
  if(!app)return {configured:false};
  const q=new URLSearchParams({client_id:app.client_id,client_secret:app.client_secret});
  const response=await fetch(`https://www.strava.com/api/v3/push_subscriptions?${q}`,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw problem(502,'strava_unavailable','Não foi possível consultar os avisos do Strava.');
  const existing=await response.json(),callback=`${endpoint}/strava/webhook`;
  const same=existing.find((s:any)=>s.callback_url===callback);
  if(same){check(await db.from('compasso_runtime').upsert({key:'webhook_id',value:same.id}));return {registered:true};}
  if(existing.length)return {registered:false,reason:'existing_other_callback'};
  const created=await fetch('https://www.strava.com/api/v3/push_subscriptions',{method:'POST',body:new URLSearchParams({...Object.fromEntries(q),callback_url:callback,verify_token:verify}),signal:AbortSignal.timeout(12000)});
  if(!created.ok)throw problem(502,'strava_unavailable','Não foi possível registrar os avisos do Strava.');
  const result=await created.json();check(await db.from('compasso_runtime').upsert({key:'webhook_id',value:result.id}));return {registered:true};
}

async function refreshStravaAccess(db:any,uid:string,row:any) {
  try {
    const app=await runtime(db,'strava_app');
    if(!app?.client_id||!row?.data?.refresh_token)return null;
    const data=await stravaToken(db,uid,{...row.data,expires_at:0},app);
    return data?.access_token||null;
  } catch {
    console.error(JSON.stringify({path:'/account/delete',code:'strava_refresh_failed'}));
    return null;
  }
}

Deno.serve(async req=>{
  const db=sb(),url=new URL(req.url),path=url.pathname.split('/compasso-cloud')[1]||'/';
  const origin=req.headers.get('Origin'),origins=await runtime(db,'app_origins')||[];
  const headers:any={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS'};
  if(origin&&origins.includes(origin))headers['Access-Control-Allow-Origin']=origin;
  const json=(value:any,status=200)=>new Response(JSON.stringify(value),{status,headers});
  try {
    if(origin&&!origins.includes(origin))throw problem(403,'not_granted','Endereço do aplicativo não autorizado.');
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(path==='/jobs'||path==='/maintenance') {
      if(req.method!=='POST'||!await jobAuthorized(req,db))throw problem(401,'not_authenticated','Acesso restrito.');
      if(path==='/maintenance') {
        const input=await body(req);
        if(input.action==='register-webhook')return json(await registerWebhook(db));
        if(input.action==='strava-sync') {
          const list=check(await db.from('compasso_connections').select('user_id'));
          for(const c of list)await syncStrava(db,c.user_id,true);
          return json({synced:list.length});
        }
        throw problem(400,'invalid_argument','Operação desconhecida.');
      }
      EdgeRuntime.waitUntil((async()=>{
        await scheduler(db);
        // Sincronizar após os avisos evita atrasar os lembretes com chamadas do Strava.
        const connections=check(await db.from('compasso_connections').select('user_id').or(`last_sync.is.null,last_sync.lt.${new Date(Date.now()-15*60000).toISOString()}`).limit(20));
        for(const c of connections)try{await syncStrava(db,c.user_id);}catch(e:any){console.error(JSON.stringify({job:'strava',code:e.code||'error'}));}
      })().catch(e=>console.error(JSON.stringify({job:'minute',code:e.code||'error'}))));
      return json({accepted:true},202);
    }
    if(path==='/strava/webhook') {
      if(req.method==='GET') {
        if(url.searchParams.get('hub.mode')!=='subscribe'||url.searchParams.get('hub.verify_token')!==await runtime(db,'webhook_verify'))throw problem(403,'not_granted','Verificação inválida.');
        return json({'hub.challenge':url.searchParams.get('hub.challenge')});
      }
      if(req.method!=='POST')throw problem(405,'invalid_argument','Método inválido.');
      const ev=await body(req),subscriptionId=await runtime(db,'webhook_id');
      if(!subscriptionId||ev.subscription_id!==subscriptionId)throw problem(403,'not_granted','Assinatura inválida.');
      const rows=check(await db.from('compasso_connections').select('user_id,data').contains('data',{athlete_id:ev.owner_id}));
      // O evento só determina qual atividade buscar; os dados vêm da API autenticada.
      for(const c of rows) {
        if(ev.object_type==='athlete'&&ev.updates?.authorized==='false') {
          const app=await runtime(db,'strava_app');
          try{await stravaToken(db,c.user_id,{...c.data,expires_at:0},app);}
          catch(e:any){if(e.code==='needs_reauth')check(await db.from('compasso_connections').delete().eq('user_id',c.user_id));else throw e;}
        }
        else if(ev.object_type==='activity'&&Number.isSafeInteger(ev.object_id)) {
          try{await syncStrava(db,c.user_id,true,ev.object_id,ev.aspect_type==='delete');}catch{ return json({retry:true},503); }
        }
      }
      return json({received:true});
    }
    if(path==='/strava/callback'&&req.method==='GET') {
      const state=url.searchParams.get('state')||'',stateHash=await hash(state);
      const rows=check(await db.from('compasso_oauth_states').delete().eq('hash',stateHash).gt('expires_at',new Date().toISOString()).select('*'));
      if(!rows.length)throw problem(400,'needs_reauth','Esta autorização expirou. Abra os Ajustes do Orbit e tente novamente.');
      const row=rows[0],target=new URL(row.return_url),scope=url.searchParams.get('scope')||'';
      if(!origins.includes(target.origin))throw problem(403,'not_granted','Destino inválido.');
      if(url.searchParams.has('error')||!scope.split(',').includes('activity:read_all')) {
        target.searchParams.set('strava','cancelado');return Response.redirect(target.href,303);
      }
      const app=await runtime(db,'strava_app');
      const response=await fetch('https://www.strava.com/oauth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_id:app.client_id,client_secret:app.client_secret,grant_type:'authorization_code',code:url.searchParams.get('code')}),signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw problem(409,'needs_reauth','O Strava recusou a autorização. Tente novamente nos Ajustes.');
      const token=await response.json();if(!token.refresh_token)throw problem(409,'needs_reauth','Autorização incompleta.');
      const data={access_token:token.access_token,refresh_token:token.refresh_token,expires_at:token.expires_at,scope,athlete_id:token.athlete.id,athlete:[token.athlete.firstname,token.athlete.lastname].filter(Boolean).join(' ')};
      check(await db.from('compasso_connections').upsert({user_id:row.user_id,data,last_sync:null,last_error:null,lease_until:null}));
      target.searchParams.set('strava','conectado');return Response.redirect(target.href,303);
    }
    // O id é o do JWT. O corpo não escolhe outra conta.
    if(path==='/account/delete'&&req.method==='POST') {
      const session=await sessionUser(req,db);
      const input=await body(req);
      const result=await deleteAccount({
        db,
        user:{id:session.id,email:session.email||''},
        confirm:input&&input.confirm,
        googleAccessToken:input&&input.googleAccessToken,
        fetchImpl:fetch,
        log:(code:string)=>console.error(JSON.stringify({path,code})),
        refreshStrava:(row:any)=>refreshStravaAccess(db,session.id,row),
      });
      return json(result);
    }
    const me=await user(req,db);
    if(path==='/status'&&req.method==='GET') {
      const [c,app,keys]=await Promise.all([connection(db,me.id),runtime(db,'strava_app'),vapid(db)]);
      const count=check(await db.from('compasso_push_devices').select('id').eq('user_id',me.id));
      return json({strava:{configured:!!app,connected:!!c?.data?.refresh_token,athlete:c?.data?.athlete||'',lastSync:c?.last_sync||null,error:c?.last_error||null},vapidPublicKey:keys.publicKey,devices:count.length});
    }
    if(path==='/strava/authorize'&&req.method==='POST') {
      const app=await runtime(db,'strava_app');if(!app)throw problem(409,'not_configured','Strava ainda não configurado.');
      const input=await body(req),returnUrl=new URL(input.returnUrl||origin);
      if(!origins.includes(returnUrl.origin))throw problem(400,'invalid_argument','Destino inválido.');
      returnUrl.search='';returnUrl.hash='treinos';
      const state=crypto.randomUUID()+crypto.randomUUID();
      check(await db.from('compasso_oauth_states').insert({hash:await hash(state),user_id:me.id,return_url:returnUrl.href,expires_at:new Date(Date.now()+900000).toISOString()}));
      const q=new URLSearchParams({client_id:app.client_id,response_type:'code',approval_prompt:'auto',scope:'read,activity:read_all',redirect_uri:`${endpoint}/strava/callback`,state});
      return json({url:`https://www.strava.com/oauth/authorize?${q}`});
    }
    if(path==='/strava/disconnect'&&req.method==='POST') {
      const c=await connection(db,me.id);
      if(c?.data?.access_token)await fetch('https://www.strava.com/oauth/deauthorize',{method:'POST',body:new URLSearchParams({access_token:c.data.access_token}),signal:AbortSignal.timeout(10000)});
      check(await db.from('compasso_connections').delete().eq('user_id',me.id));return json({disconnected:true});
    }
    if(path==='/strava'&&req.method==='GET') {
      const c=await connection(db,me.id);
      // O botão pode ser usado em vários dispositivos sem repetir chamadas à API.
      await syncStrava(db,me.id,!c?.last_sync||Date.now()-Date.parse(c.last_sync)>60000);
      const rows=check(await db.from('docs').select('id,data').match({user_id:me.id,collection:'workouts'}).order('id').limit(1000));
      const activities=rows.filter((r:any)=>r.data.source==='strava').map((r:any)=>({id:r.data.stravaId||r.id.replace('strava-',''),name:r.data.title,sport_type:r.data.sport,start_local:`${r.data.date}T${r.data.startTime||'00:00'}:00`,summary:{moving_time:r.data.timeSec,distance:(r.data.km||0)*1000,total_calories:r.data.calories,relative_effort:r.data.effort,average_heartrate:r.data.avgHr||0,max_heartrate:r.data.maxHr||0,total_elevation_gain:r.data.elev||0}}));
      return json({activities});
    }
    if(path==='/push/subscribe'&&req.method==='POST') {
      const input=await body(req),subscription=input.subscription;
      if(!subscription||!pushEndpoint(subscription.endpoint)||!subscription.keys||!/^[\w-]{80,100}=?$/.test(subscription.keys.p256dh||'')||!/^[\w-]{20,30}=?$/.test(subscription.keys.auth||''))throw problem(400,'invalid_argument','Assinatura de notificações inválida.');
      const appUrl=new URL(input.appUrl||origin);if(!origins.includes(appUrl.origin))throw problem(400,'invalid_argument','Endereço inválido.');
      const existing=check(await db.from('compasso_push_devices').select('user_id').eq('endpoint',subscription.endpoint).maybeSingle());
      if(existing&&existing.user_id!==me.id)throw problem(409,'device_in_use','Desative os avisos da conta anterior neste aparelho antes de trocar.');
      const devices=check(await db.from('compasso_push_devices').select('id').eq('user_id',me.id));
      if(!existing&&devices.length>=10)throw problem(409,'device_limit','Limite de 10 aparelhos. Remova um aparelho antigo.');
      check(await db.from('compasso_push_devices').upsert({user_id:me.id,endpoint:subscription.endpoint,subscription,app_url:appUrl.origin+'/',label:String(input.label||'Aparelho').slice(0,80),updated_at:new Date().toISOString()},{onConflict:'endpoint'}));
      return json({subscribed:true});
    }
    if(path==='/push/unsubscribe'&&req.method==='POST') {
      const input=await body(req);check(await db.from('compasso_push_devices').delete().match({user_id:me.id,endpoint:input.endpoint}));return json({unsubscribed:true});
    }
    if(path==='/push/test'&&req.method==='POST') {
      const input=await body(req),device=check(await db.from('compasso_push_devices').select('*').match({user_id:me.id,endpoint:input.endpoint}).maybeSingle());
      if(!device)throw problem(409,'not_configured','Ative as notificações neste aparelho primeiro.');
      const key=`test:${Math.floor(Date.now()/30000)}`;
      const claimed=await db.from('compasso_push_deliveries').insert({device_id:device.id,event_key:key,expires_at:new Date(Date.now()+300000).toISOString()});
      if(claimed.error?.code==='23505')throw problem(429,'rate_limited','Aguarde 30 segundos para enviar outro aviso de teste.');check(claimed);
      await deliver(db,device,{title:'Orbit',body:'As notificações estão prontas neste aparelho.',url:'/#hoje',key:`test:${crypto.randomUUID()}`,expiresAt:Date.now()+300000},await vapid(db));return json({sent:true});
    }
    throw problem(404,'not_found','Recurso não encontrado.');
  } catch(e:any) {
    console.error(JSON.stringify({path,code:e.code||'internal_error'}));
    return json({code:e.code||'server_unavailable',message:e.code?e.message:'Não foi possível concluir. Tente novamente em instantes.'},e.status||503);
  }
});
