import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const original=read('../public/index.html');
for(const file of readdirSync(new URL('../public/',import.meta.url)).filter(x=>x.endsWith('.js'))){
 const source=read('../public/'+file);new vm.Script(source,{filename:file});
 assert(!/Dados fictícios|Salvo apenas na prévia|preview-view|preview-status/.test(source),file+': no demo substitutions');
}
for(const [i,match] of [...original.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].entries())new vm.Script(match[1],{filename:'index-inline-'+i});
assert(original.includes('src="config.js"')&&original.includes('src="compasso-shim.js"'),'retain real data adapter');
assert(original.indexOf('src="compasso-interactions.js"')<original.indexOf('/* ============ boot ============ */'),'install behaviors before boot');
// Urgência direção B: a função pura getUrgency, nos mesmos limites 5/7/8, em dias de calendário locais.
const urgencySource=original.slice(original.indexOf('/* ===== urgência de prazo'),original.indexOf('/* ===== fim da urgência ===== */'));
const urgency=vm.runInNewContext(urgencySource+';getUrgency');
const T='2026-12-01';
for(const [due,time,estado,rotulo] of [
 ['2026-10-02','','atrasada','desde 2 out'],['2026-10-03','','atrasada','há 8 semanas'],['2026-11-17','','atrasada','há 2 semanas'],
 ['2026-11-18','','atrasada','há 13 dias'],['2026-11-27','','atrasada','há 4 dias'],['2026-11-30','','atrasada','ontem'],
 ['2026-12-01','','hoje','Hoje'],['2026-12-01','14:00','hoje','Hoje 14h'],['2026-12-01','14:30','hoje','Hoje 14h30'],
 ['2026-12-02','','proxima','Amanhã'],['2026-12-03','','proxima','Qui'],['2026-12-06','','proxima','Dom'],
 ['2026-12-07','','semana','em 6 dias'],['2026-12-08','','semana','em 7 dias'],['2026-12-09','','futura','9 dez'],
 ['2027-01-01','','futura','1 jan'],['2028-01-12','','futura','12 jan 2028'],['2025-09-12','','atrasada','desde 12 set 2025'],
]){const u=urgency(due,T,time);assert.equal(u.estado,estado,`urgency state ${due}`);assert.equal(u.rotulo,rotulo,`urgency label ${due}`);}
assert.equal(urgency('',T),null,'no deadline, no pill');
assert.equal(urgency('2026-11-27',T).ariaLabel,'Atrasada há 4 dias, desde sexta, 27 de novembro');
assert.equal(urgency('2026-12-01',T,'14:00').ariaLabel,'Vence hoje às 14h');
assert.equal(urgency('2026-12-07',T).ariaLabel,'Vence em 6 dias, segunda, 7 de dezembro');
assert(!/há 1 dia\b|em 1 dia\b/.test(['2026-11-30','2026-12-02'].map(k=>urgency(k,T).rotulo).join()),'ontem/Amanhã, never 1 dia');
assert(!/--due-(?:red|yellow|green)|home-dot/.test(original),'deadline color tokens and the red home dot are gone');
// Atraso, Reagendar e prioridade nunca em vermelho de sistema.
for(const name of ['index.html','compasso-tasks.css','compasso-day.css']){const css=read('../public/'+name);
 assert(!/\.due-(?:red|yellow|green)\b|dueLvl|\.late-all\{[^}]*--bad|\.prio\.p1\{color:var\(--(?:bad|due-red)\)/.test(css),name+': no red/yellow/green deadline classes');}
const behavioralCss=read('../public/compasso-motion.css');
assert(!/#[0-9a-f]{3,8}\b/i.test(behavioralCss),'no new literal colors');
assert(!/(?:font-family|font-size|border-radius|box-shadow)\s*:/.test(behavioralCss),'no component redesign');
assert(!/--(?:due-red|due-yellow|due-green|ink|bg|surface)\s*:/.test(behavioralCss),'preserve original palette');
const motionContext=vm.createContext({});vm.runInContext(read('../public/compasso-motion.js'),motionContext);
const segments=(rects,host={left:0,top:0,width:300,height:100})=>JSON.parse(JSON.stringify(motionContext.compassoStrikeSegments(rects,host)));
const short=segments([{left:0,top:0,width:82,height:18}]);
assert.equal(short[0].width,82,'short phrase must not expand to the 300px container');
const wrapped=segments([{left:0,top:0,width:170,height:18},{left:0,top:24,width:68,height:18}]);
assert.deepEqual(wrapped.map(line=>line.width),[170,68],'each wrapped line keeps its own text length');
const inline=segments([{left:0,top:0,width:35,height:18},{left:35,top:-1,width:24,height:20},{left:59,top:0,width:62,height:18}]);
assert.equal(inline.length,1,'nested number spans must not create duplicate strokes');assert.equal(inline[0].width,121);
assert.deepEqual(segments([{left:80,top:50,width:300,height:18}],{left:100,top:50,width:160,height:50}).map(line=>({x:line.x,width:line.width})),[{x:0,width:160}],'clip long text to the visible title');
assert.equal(segments([{left:0,top:0,width:0,height:18}]).length,0,'ignore empty fragments');
// ajustes do protótipo (1/12/2026): Helvetica Neue em tudo, cabeçalho só com ícones, sem a data ao lado de "Hoje"
for(const name of readdirSync(new URL('../public/',import.meta.url)).filter(f=>/\.(?:html|css|js)$/.test(f)))
 assert(!/Raleway|fonts\.googleapis/.test(read('../public/'+name)),name+': no Raleway, no Google Fonts');
assert(read('../AGENTS.md').includes('Tipografia: Helvetica Neue em tudo, inclusive no logo.'),'AGENTS.md typography sentence');
assert(!/logo\.svg|>Ajustes<\/button>|home-dt|gl-dot|hábitos feitos no dia/.test(original),'header icons only, no date block, no goal dot, no habit legend');
assert(!/esc\(cs\.t\)\}<\/p>/.test(original),'no calendar status footer ("Agenda do Compasso")');
const dayJs=read('../public/compasso-day.js');assert(/DOW_TITULO=\['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'\]/.test(dayJs)&&!/'Ontem':dayCap\(DOWF/.test(dayJs),'day title without -feira');
assert(/\.hb-habs\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:12px\}/.test(read('../public/compasso-hub.css')),'habit cards two per row');
// o seletor de cor e ícone tem caminho: Ajustes › Categorias (editar e criar) e o menu do +
assert(/data-act="category-edit"/.test(original)&&/data-act="category-new" data-from="settings"/.test(original)&&/it\('category-new'/.test(original),'category picker reachable from Ajustes and the + menu');
console.log('OK: production scripts, real adapter, deadline urgency (direção B), measured strike fragments, original appearance tokens, ajustes de 1/12.');
