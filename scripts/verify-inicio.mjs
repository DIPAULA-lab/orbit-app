// Contraste das pílulas de hábito da trilha e os ajustes da revisão da trilha de início.
// A pílula desmarcada usa o graphic misturado a 50% com o fundo e o texto na cor da página.
// Aceite: pelo menos 3:1 nas 16 cores da paleta v4, no claro e no escuro.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const css=read('../public/inicio.css');
const trail=read('../public/inicio.js');
const areas=read('../public/compasso-areas.js');
const ux=read('../public/compasso-ux.js');
const html=read('../public/index.html');
const NAMES=['vermelho','salmao','laranja','ambar','lima','oliva','verde','menta','turquesa','azul','indigo','violeta','lilas','ameixa','rosa','carmesim'];
const LABEL={vermelho:'Vermelho',salmao:'Salmão',laranja:'Laranja',ambar:'Âmbar',lima:'Lima',oliva:'Oliva',verde:'Verde',menta:'Menta',turquesa:'Turquesa',azul:'Azul',indigo:'Índigo',violeta:'Violeta',lilas:'Lilás',ameixa:'Ameixa',rosa:'Rosa',carmesim:'Carmesim'};

function blocks(source,re){
  const out=[];
  for(const m of source.matchAll(re)){
    let i=source.indexOf('{',m.index),depth=0;
    for(let j=i;j<source.length;j++){
      if(source[j]==='{')depth++;
      else if(source[j]==='}'){if(--depth===0){out.push(source.slice(i+1,j));break}}
    }
  }
  return out;
}
function varsIn(source){
  const out={};
  for(const m of source.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g))out[m[1]]=m[2].toLowerCase();
  return out;
}
const light=varsIn(css.slice(0,css.indexOf('@media (prefers-color-scheme: dark)')));
const scheme=Object.assign({},light,...blocks(css,/@media \(prefers-color-scheme: dark\)/g).map(varsIn));
const forced=Object.assign({},light,...blocks(css,/:root\[data-theme="dark"\]/g).map(varsIn));
for(const name of NAMES){
  assert.equal(scheme[`area-${name}-graphic`],forced[`area-${name}-graphic`],name+' graphic claro/forçado');
  assert.equal(scheme[`area-${name}-ink`],forced[`area-${name}-ink`],name+' ink');
}
assert.equal(scheme.bg,forced.bg);assert.equal(scheme.ink,forced.ink);assert.equal(scheme['on-a'],forced['on-a']);

const hex=h=>{let s=h.slice(1);if(s.length===3)s=[...s].map(c=>c+c).join('');const n=parseInt(s,16);return[(n>>16)&255,(n>>8)&255,n&255]};
const lin=c=>{const x=c/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4};
const lum=([r,g,b])=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);
const ratio=(a,b)=>{const [hi,lo]=lum(a)>lum(b)?[lum(a),lum(b)]:[lum(b),lum(a)];return (hi+0.05)/(lo+0.05)};
const mix=(a,b,p)=>a.map((v,i)=>v*p+b[i]*(1-p));
const mixes=[...trail.matchAll(/color-mix\(in srgb,var\(--area-\$\{[^}]+\}-graphic\) (\d+)%,var\(--bg\)\)/g)].map(m=>+m[1]);
assert.deepEqual(mixes,[50,50],'a pílula desmarcada mistura o graphic a 50% com o fundo');
const hp=css.match(/\.hp\{([^}]*)\}/)[1];
assert.equal(hp.match(/color:([^;]+)/)[1].trim(),'var(--ink)','texto da pílula desmarcada segue a cor da página');
const on=css.match(/\.hp\.on\{([^}]*)\}/)[1];
assert.equal(on.match(/color:([^;]+)/)[1].trim(),'var(--on-a)');
assert.match(on,/background:var\(--ink-a\)/);

const rows=[];
for(const [theme,tok] of [['claro',light],['escuro',forced]]){
  for(const name of NAMES){
    const bg=mix(hex(tok[`area-${name}-graphic`]),hex(tok.bg),0.5);
    const fg=hex(tok.ink);
    const marked=ratio(hex(tok['on-a']),hex(tok[`area-${name}-ink`]));
    const open=ratio(fg,bg);
    rows.push({theme,name,open,marked});
    assert.ok(open>=3,`${LABEL[name]} ${theme} desmarcada ${open.toFixed(2)}:1`);
    assert.ok(marked>=3,`${LABEL[name]} ${theme} marcada ${marked.toFixed(2)}:1`);
  }
}
const fmt=n=>n.toFixed(2).replace('.',',');
console.log('Pílula desmarcada (texto sobre graphic 50% + fundo), razão de contraste:');
console.log('cor'.padEnd(12)+'claro'.padStart(8)+'escuro'.padStart(8));
for(const name of NAMES){
  const a=rows.find(r=>r.theme==='claro'&&r.name===name).open;
  const b=rows.find(r=>r.theme==='escuro'&&r.name===name).open;
  console.log(LABEL[name].padEnd(12)+fmt(a).padStart(8)+fmt(b).padStart(8));
}
const min=theme=>Math.min(...rows.filter(r=>r.theme===theme).map(r=>r.open));
console.log('mínimo'.padEnd(12)+fmt(min('claro')).padStart(8)+fmt(min('escuro')).padStart(8));
console.log('Marcada (on-a sobre ink): mínimo claro '+fmt(Math.min(...rows.filter(r=>r.theme==='claro').map(r=>r.marked)))+' · escuro '+fmt(Math.min(...rows.filter(r=>r.theme==='escuro').map(r=>r.marked))));

const normDef=[...areas.matchAll(/const normName=/g)];
assert.equal(normDef.length,1,'uma só definição de normName');
assert.equal([...trail.matchAll(/const normName=/g)].length,0,'a trilha não copia a função');
assert.equal([...ux.matchAll(/const normName=/g)].length,0);
assert.match(trail,/normName\(a\.name\)===normName\(name\)/);
assert.match(ux,/normName\(category\.name\)===normName\(name\)/);
assert.doesNotMatch(ux,/normalize\('NFC'\)/);
const hint=trail.slice(trail.indexOf('function sheetHint'),trail.indexOf('function closeSheet'));
assert.match(hint,/setAttribute\('aria-invalid','true'\)/);
assert.match(hint,/removeAttribute\('aria-invalid'\)/);

const apply=html.slice(html.indexOf('function applyInicio()'),html.indexOf('let inicioChecked'));
assert.match(apply,/Object\.hasOwn\(INICIO_COR,o\.pal\)\?INICIO_COR\[o\.pal\]/);
assert.match(apply,/Object\.hasOwn\(INICIO_ICONE,o\.pal\)\?INICIO_ICONE\[o\.pal\]/);
assert.match(apply,/normName\(x\.name\)===normName\(name\)/);
assert.match(apply,/else if\(criadas\)toast\('Suas áreas da trilha de início foram criadas\.'\)/);
const normLine=areas.slice(areas.indexOf('const normName='),areas.indexOf('const AREA_BY_COLOR'));
const prelude=html.slice(html.indexOf('const AREA_COLORS='),html.indexOf('const AREA_OLD'));
const maps=html.slice(html.indexOf('const INICIO_COR='),html.indexOf('function applyInicio()'));
const src=normLine+prelude+maps+apply;
function run(payload,cats,habits=[]){
  const messages=[],meta=[],puts=[];let n=0;
  const S={cats:cats.map(c=>({...c})),habits:[...habits]};
  const localStorage={data:{'orbit:inicio:escolhas':JSON.stringify(payload)},getItem(k){return this.data[k]??null},removeItem(k){delete this.data[k]},setItem(k,v){this.data[k]=String(v)}};
  vm.runInNewContext(src+'\napplyInicio()',{S,localStorage,LUCIDE:{wallet:1,layers:1,book:1,'heart-pulse':1,user:1,briefcase:1,house:1,football:1},today:()=>'2026-12-02',uid:()=>'c'+(++n),put:(col,id,data)=>puts.push({col,id,data}),putMeta:(name,data)=>meta.push(data.items),toast:msg=>messages.push(msg)});
  return {messages,meta,puts,gone:localStorage.data['orbit:inicio:escolhas']};
}
const none=run({v:2,areas:[{nome:'Saude',pal:'saude'}],habitos:[]},[{id:'1',name:'Saúde',c:'azul'}]);
assert.deepEqual(none.messages,[]);assert.deepEqual(none.meta,[]);assert.equal(none.gone,undefined);
const created=run({v:2,areas:[{nome:'Casa',pal:'casa'},{nome:'  MINHA   SAÚDE ',pal:'saude'}],habitos:[]},[{id:'1',name:'Minha Saúde'}]);
assert.deepEqual(created.messages,['Suas áreas da trilha de início foram criadas.']);
assert.equal(created.meta.length,1);assert.equal(created.meta[0].length,2);assert.equal(created.meta[0][1].name,'Casa');assert.equal(created.meta[0][1].c,'vermelho');
const bad=run({v:2,areas:[{nome:'X',pal:'constructor'},{nome:'Y',pal:'__proto__'},{nome:'Z',pal:'toString'}],habitos:[]},[]);
assert.deepEqual(bad.meta[0].map(c=>c.c),['azul','azul','azul']);
assert.deepEqual(bad.meta[0].map(c=>c.icon),['layers','layers','layers']);
const own=run({v:2,areas:[{nome:'Fin',pal:'fin',cor:'lima',icone:'book'}],habitos:[]},[]);
assert.equal(own.meta[0][0].c,'lima');assert.equal(own.meta[0][0].icon,'book');
const habits=run({v:2,areas:[{nome:'Saúde',pal:'saude'}],habitos:[{nome:'Água',area:'Saúde',horario:'09:00',pal:'saude'}]},[{id:'1',name:'Saúde',c:'azul'}]);
assert.deepEqual(habits.messages,['Seus hábitos da trilha de início foram criados.']);
assert.deepEqual(habits.meta,[]);assert.equal(habits.puts[0].data.cat,'1');
const both=run({v:2,areas:[],habitos:[{nome:'Água',area:'Casa Nova',pal:'casa',horario:'09:00'}]},[]);
assert.deepEqual(both.messages,['Seus hábitos da trilha de início foram criados.']);
assert.equal(both.meta[0][0].c,'vermelho');assert.equal(both.puts.length,1);
console.log('OK: contraste ≥ 3:1, normName compartilhada, paleta própria, aria-invalid e toast só quando cria área.');

const inicioHtml=read('../public/inicio.html');
const shim=read('../public/compasso-shim.js');
const cfg=read('../public/config.js');
assert.match(cfg,/authAllowSignup:\s*false/);
assert.match(inicioHtml,/id="mail"[^>]*type="email"/);
assert.match(inicioHtml,/>Enviar código</);
assert.match(inicioHtml,/<summary>Entrar com senha<\/summary>/);
assert.match(inicioHtml,/id="pw-mail"[^>]*type="email"[^>]*autocomplete="email"/);
assert.match(inicioHtml,/id="pw-pass"[^>]*type="password"[^>]*autocomplete="current-password"/);
assert.match(inicioHtml,/id="pw-go"[^>]*>Entrar</);
assert.match(trail,/compasso-inicio:senha',email,password/);
assert.match(trail,/compasso-inicio:enviar',email:v/);
assert.match(trail,/compasso-inicio:verificar',email:st\.sent,code/);
assert.doesNotMatch(inicioHtml,/signUp\(|resetPasswordForEmail\(|Criar conta com senha|Esqueci/);
assert.doesNotMatch(trail,/signUp\(|resetPasswordForEmail\(|password\s*:\s*['"`]/);
assert.equal([...shim.matchAll(/signInWithOtp\(/g)].length,2,'o código e o link de acesso continuam os dois únicos envios');
assert.match(shim,/shouldCreateUser: CFG\.authAllowSignup === true/);
assert.match(shim,/await waitForAccess\(this\.sb, user\.id\)/);
assert.match(shim,/id="lg-paste"/);
assert.match(shim,/\$\('#lg-paste'\)/);
assert.match(shim,/<summary>Entrar com senha<\/summary>/);
assert.match(shim,/id="lg-pe"[^>]*type="email"[^>]*autocomplete="email"/);
assert.match(shim,/id="lg-pp"[^>]*type="password"[^>]*autocomplete="current-password"/);
const senha=shim.slice(shim.indexOf("e.data.type === 'compasso-inicio:senha'"),shim.indexOf("e.data.type !== 'compasso-inicio:enviar'"));
assert.match(senha,/signInWithPassword\(\{ email, password \}\)/);
assert.match(senha,/if \(!finished\) \{ close\(\); resolve\(data\.session\); \}/);
assert.doesNotMatch(senha,/shouldCreateUser|signUp\(|resetPasswordForEmail\(/);
const pwForm=shim.slice(shim.indexOf("$('#lg-pw').addEventListener"),shim.indexOf('if (opts.email)'));
assert.match(pwForm,/signInWithPassword\(\{ email, password \}\)/);
assert.match(pwForm,/done\(data\.session\)/);
assert.doesNotMatch(pwForm,/shouldCreateUser|signUp\(|resetPasswordForEmail\(/);
assert.doesNotMatch(shim,/password\s*:\s*['"`]/);
const passwordLoginFailure=vm.runInNewContext(shim.slice(shim.indexOf('function passwordLoginFailure'),shim.indexOf('function inicioOverlay'))+'\npasswordLoginFailure');
const invalid='E-mail ou senha incorretos.';
assert.equal(passwordLoginFailure({code:'invalid_credentials',message:'Invalid login credentials',status:400}),invalid);
assert.equal(passwordLoginFailure({code:'user_not_found',message:'User not found'}),invalid);
assert.equal(passwordLoginFailure({code:'email_not_confirmed',message:'Email not confirmed'}),invalid);
assert.equal(passwordLoginFailure(null),invalid);
assert.equal(passwordLoginFailure({code:'over_request_rate_limit',message:'Request rate limit reached',status:429}),'Muitas tentativas. Aguarde um pouco e tente de novo.');
assert.equal(passwordLoginFailure({message:'Failed to fetch'}),'Sem conexão. Confira sua internet e tente de novo.');
assert.equal(passwordLoginFailure({message:'Load failed'}),'Sem conexão. Confira sua internet e tente de novo.');
const pwSummary=css.match(/\.pw summary\{[^}]*\}/);
assert.ok(pwSummary,'o atalho Entrar com senha tem regra própria');
assert.match(pwSummary[0],/min-height:\s*44px/);
assert.match(pwSummary[0],/box-sizing:\s*border-box/);
assert.match(pwSummary[0],/padding:\s*14px 12px/);
console.log('OK: entrar com senha discreto, magic link intacto, sem cadastro e sem vazar se o e-mail existe.');

const inicioTrail=read('../public/inicio.html');
assert.match(trail,/const BASE=\[\{id:'saude',name:'Minha Saúde',pal:'saude'\},\{id:'vida',name:'Minha Vida Pessoal',pal:'vida'\},\{id:'trab',name:'Meu Trabalho',pal:'trab'\}\]/);
assert.doesNotMatch(trail,/name:'Minhas Finanças'/);
assert.doesNotMatch(inicioTrail,/Minhas Finanças/);
assert.match(inicioTrail,/id="skip-areas"[^>]*>Pular por enquanto</);
assert.match(css,/#skip-areas\.btn\.ghost\{[^}]*min-height:\s*calc\(44px \/ var\(--s\)\)/);
assert.match(trail,/\$\('#skip-areas'\)\.addEventListener\('click'/);
assert.match(trail,/if\(!st\.sel\.size\)go\('f'\)/);
assert.match(trail,/if\(c==='a'\)go\('b'\)/);
assert.match(trail,/else if\(c==='b'\)go\('c'\)/);
assert.match(trail,/else if\(c==='c'\)\{commitEdits\(\);go\(chosen\(\)\.length\?'d':'e'\)\}/);
assert.match(trail,/else if\(c==='d'\)go\('e'\)/);
assert.match(trail,/const PROVA=false/);
assert.doesNotMatch(trail,/Q\.get\('prova'\)/);
assert.doesNotMatch(inicioTrail,/id="s-p"|data-screen="p"|prova=1|Harkin et al/);
assert.doesNotMatch(inicioTrail,/Quem registra o próprio progresso/);
assert.match(trail,/placeholder="Buscar ícone"/);
assert.match(trail,/type="search" id="ai-q"/);
assert.match(trail,/lucideSearch\(q\)/);
assert.match(trail,/Nenhum ícone encontrado\./);
assert.match(trail,/role="status">Nenhum ícone encontrado/);
assert.match(trail,/scrollIntoView\(\{block:'start'\}\)/);
assert.match(css,/\.sheet input\[type=search\]\{[^}]*min-height:\s*50px/);
assert.match(html,/catList=\(\)=>S\.cats\.length\?S\.cats:\[\{id:'geral',name:'Geral'/);
const skipEmpty=run({v:2,areas:[],habitos:[]},[]);
assert.deepEqual(skipEmpty.messages,[]);assert.deepEqual(skipEmpty.meta,[]);assert.equal(skipEmpty.gone,undefined);
const skipKeepsHabits=run({v:2,areas:[],habitos:[]},[],[{id:'h1',name:'Água'}]);
assert.deepEqual(skipKeepsHabits.messages,[]);assert.deepEqual(skipKeepsHabits.meta,[]);assert.equal(skipKeepsHabits.puts.length,0);
const areasCtx={};
vm.runInNewContext(areas+'\nthis.lucideSearch=lucideSearch;this.LUCIDE=LUCIDE;this.AREA_CATALOG=AREA_CATALOG;this.areaPlain=areaPlain',areasCtx);
assert.equal(areasCtx.lucideSearch(''),null);
assert.ok(areasCtx.lucideSearch('musica').includes('music-2'),'busca sem acento encontra Música');
assert.ok(areasCtx.lucideSearch('financas').includes('wallet'),'busca sem acento encontra Finanças');
assert.equal(areasCtx.lucideSearch('zzzznaoexiste').length,0);
assert.equal(areasCtx.AREA_CATALOG.length,9);
assert.equal(areasCtx.AREA_CATALOG.reduce((n,g)=>n+g.itens.length,0),56);
assert.ok(Object.keys(areasCtx.LUCIDE).length>=140);
console.log('OK: onboarding v4 sem Minhas Finanças nem prova social, Pular por enquanto, busca de ícones e Geral padrão.');

const migrateSrc=read('../public/orbit-migrate.js');
const inicioHtmlTheme=inicioHtml;
const FIXED=['data:v1','google-token','google-consented','strava-key','health-link','theme','rhythm-hide','tarefas:recolhidas','taskgroup','celebrated','inicio:escolhas','inicio:feito','inicio:codigo'];
function memoryStorage(initial){
  const data=Object.assign({},initial);
  return {
    data,
    get length(){return Object.keys(data).length},
    key(i){return Object.keys(data)[i]||null},
    getItem(k){return Object.prototype.hasOwnProperty.call(data,k)?data[k]:null},
    setItem(k,v){data[k]=String(v)},
    removeItem(k){delete data[k]}
  };
}
function runMigrate(store,userId){
  const sandbox={localStorage:store,window:{},globalThis:{}};
  sandbox.window=sandbox;sandbox.globalThis=sandbox;
  vm.runInNewContext(migrateSrc,sandbox,{filename:'orbit-migrate.js'});
  if(userId&&sandbox.ORBIT_STORAGE&&typeof sandbox.ORBIT_STORAGE.migrateLedger==='function')sandbox.ORBIT_STORAGE.migrateLedger(userId);
  return sandbox.ORBIT_STORAGE;
}
assert.match(html,/src="orbit-migrate\.js"/);
assert.ok(html.indexOf('src="orbit-migrate.js"')<html.indexOf('compasso:theme')||html.indexOf('src="orbit-migrate.js"')<html.indexOf('orbit:theme'),'a migração corre antes da leitura do tema em index.html');
assert.ok(html.indexOf('src="orbit-migrate.js"')<html.indexOf('src="compasso-shim.js"'),'a migração corre antes do shim');
assert.ok(html.indexOf('src="orbit-migrate.js"')<html.indexOf('src="health-sync.js"'),'a migração corre antes da saúde');
assert.match(inicioHtmlTheme,/src="orbit-migrate\.js"/);
assert.ok(inicioHtmlTheme.indexOf('src="orbit-migrate.js"')<inicioHtmlTheme.indexOf('orbit:theme')||inicioHtmlTheme.indexOf('src="orbit-migrate.js"')<inicioHtmlTheme.indexOf('compasso:theme'),'a migração corre antes do tema da trilha');
assert.ok(inicioHtmlTheme.indexOf('src="orbit-migrate.js"')<inicioHtmlTheme.indexOf('src="inicio.js'),'a migração corre antes de inicio.js');
assert.match(html,/orbit:theme/);
assert.match(html,/orbit:inicio:escolhas/);
assert.match(html,/orbit:rhythm-hide/);
assert.match(html,/orbit:tarefas:recolhidas/);
assert.doesNotMatch(html,/localStorage\.(get|set)Item\(['"]compasso:/);
assert.match(trail,/orbit:inicio:escolhas/);
assert.match(trail,/orbit:inicio:feito/);
assert.match(trail,/orbit:inicio:codigo/);
assert.match(shim,/orbit:data:v1/);
assert.match(shim,/orbit:inicio:feito/);
assert.match(shim,/orbit:inicio:codigo/);
assert.match(read('../public/compasso-tasks.js'),/orbit:tarefas:recolhidas/);
assert.match(read('../public/compasso-tasks.js'),/orbit:taskgroup/);
assert.match(read('../public/compasso-celebrate.js'),/orbit:celebrated/);
assert.match(inicioHtmlTheme,/orbit:theme/);

const seed={};
for(const suffix of FIXED)seed['compasso:'+suffix]='valor-'+suffix;
seed['compasso:health-ledger']='legado-sem-dono';
seed['compasso:health-ledger:user-a']='ledger-a';
seed['orbit:theme']='dark';
const migratedStore=memoryStorage(seed);
runMigrate(migratedStore);
for(const suffix of FIXED){
  if(suffix==='theme'){
    assert.equal(migratedStore.getItem('orbit:theme'),'dark','não sobrescreve orbit:theme já existente');
  }else{
    assert.equal(migratedStore.getItem('orbit:'+suffix),'valor-'+suffix,'copia '+suffix);
  }
  assert.equal(migratedStore.getItem('compasso:'+suffix),'valor-'+suffix,'não apaga a chave antiga '+suffix);
}
assert.equal(migratedStore.getItem('orbit:health-ledger'),null,'não copia a chave legada sem dono');
assert.equal(migratedStore.getItem('orbit:health-ledger:user-a'),null,'sem sessão o ledger por usuário ainda não migra');
assert.equal(migratedStore.getItem('compasso:health-ledger'),'legado-sem-dono');
runMigrate(migratedStore,'user-a');
assert.equal(migratedStore.getItem('orbit:health-ledger:user-a'),'ledger-a','com sessão copia só o sufixo do usuário');
assert.equal(migratedStore.getItem('compasso:health-ledger:user-a'),'ledger-a');
assert.equal(migratedStore.getItem('orbit:health-ledger'),null);
runMigrate(migratedStore,'user-b');
assert.equal(migratedStore.getItem('orbit:health-ledger:user-b'),null,'não herda o ledger de outro usuário');
assert.equal(migratedStore.getItem('orbit:health-ledger:user-a'),'ledger-a');

const again=memoryStorage({'compasso:theme':'light','orbit:theme':'dark'});
runMigrate(again);
runMigrate(again);
assert.equal(again.getItem('orbit:theme'),'dark');
assert.equal(again.getItem('compasso:theme'),'light');

assert.match(shim,/__Host-orbit-install/);
assert.match(shim,/__Host-compasso-install/);
assert.match(read('../public/account-delete.js'),/__Host-orbit-install/);
assert.match(read('../public/account-delete.js'),/__Host-compasso-install/);
console.log('OK: migração suave compasso:* → orbit:*, ledger por usuário e cookie de instalação.');
