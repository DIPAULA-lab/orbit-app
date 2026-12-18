/* Início · visão geral: faixa da semana com o anel de cada dia e o cartão em três páginas
   (o dia, os hábitos da semana, metas e treinos). Reaproveita dayData, dayStrip, doneOn, goalProg,
   o gráfico de barras (drawBars) e os componentes .card, .fchip, .area-pill e o enchimento dos anéis. */
let hubPage=0,hubFilled='';
const HUB_R=19,HUB_C=2*Math.PI*HUB_R;
function hubDay(k){
  if(k>today())return null;
  const D=dayData(k),tasks=[...D.late,...D.open,...D.done],// hábitos do dia: os diários e programados, e os semanais que ainda faltam na semana (ou que foram feitos hoje);
  // antes os semanais ("3x por semana") ficavam fora e o resumo mostrava menos hábitos que o plano do dia
  habs=D.habits.filter(x=>x.freq!=='weekly'||doneOn(x.id,k)||weekCount(x,monOf(pd(k)))<(x.target||1));
  const tDone=tasks.filter(x=>x.done).length,hDone=habs.filter(x=>doneOn(x.id,k)).length,wDone=S.workouts.filter(w=>w.date===k).length;
  return {total:tasks.length+habs.length+wDone,done:tDone+hDone+wDone,tasks:[tDone,tasks.length],habs:[hDone,habs.length]};
}
// número do dia com um anel fino na cor do texto; pontilhado nos dias que ainda vão chegar
function hubDayRing(k,n){
  let ring='';
  if(k>today())ring=`<circle cx="22" cy="22" r="${HUB_R}" class="hb-fut"/>`;
  else{const d=hubDay(k);if(d&&d.total){const p=d.done/d.total;ring=`<circle cx="22" cy="22" r="${HUB_R}" class="hb-tr"/><circle cx="22" cy="22" r="${HUB_R}" class="hb-arc" stroke-dasharray="${HUB_C.toFixed(2)}" style="stroke-dashoffset:${(HUB_C*(1-p)).toFixed(2)}"/>`}}
  return `<span class="hb-num"><svg class="hb-dr" viewBox="0 0 44 44" aria-hidden="true">${ring}</svg><b>${n}</b></span>`;
}
const hubDayAria=k=>{const d=hubDay(k);return d&&d.total?`, ${Math.round(d.done/d.total*100)}% concluído`:''};
const hubStrip=k=>`<div class="hb-strip" data-key="strip">${dayStrip(k,{ring:hubDayRing,aria:hubDayAria})}</div>`;
// anel com o conteúdo no centro exato (ícone ou marca), na mesma construção em todas as páginas
function hubRing(p,stroke,inner,size,w){
  const r=size/2-w/2-1,c=2*Math.PI*r;
  return `<span class="hb-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size/2}" cy="${size/2}" r="${r}" class="hb-tr" style="stroke-width:${w}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" class="hb-arc" stroke="${stroke}" stroke-dasharray="${c.toFixed(2)}" style="stroke-width:${w};stroke-dashoffset:${(c*(1-clamp(p,0,1))).toFixed(2)}"/></svg><span class="hb-ctr">${inner}</span></span>`;
}
const hubCount=(a,b)=>`<span class="hb-n"><b>${a}</b><span>/${b}</span></span>`;
// a página que não está na tela sai do foco e da árvore de acessibilidade (o leitor só anuncia a visível)
const hubPageAttrs=i=>i===hubPage?'':' inert aria-hidden="true"';
function hubMini(label,icon,done,total,go){
  return `<button type="button" class="card hb-mini" data-act="bf-go" data-t="${go}" aria-label="${label}: ${done} de ${total}">${hubCount(done,total)}<span class="hb-l">${label}</span>${hubRing(total?done/total:0,'var(--ink)',ic(icon),56,5)}</button>`;
}
/* 1 · o dia: tudo o que foi concluído (tarefas, hábitos e treinos), em uma cor só */
function hubPageDay(k){
  const d=hubDay(k)||{total:0,done:0,tasks:[0,0],habs:[0,0]},tk=today();
  const tLeft=d.tasks[1]-d.tasks[0],hLeft=d.habs[1]-d.habs[0];
  const left=[tLeft?`<b>${tLeft} ${tLeft===1?'tarefa':'tarefas'}</b>`:'',hLeft?`<b>${hLeft} ${hLeft===1?'hábito':'hábitos'}</b>`:''].filter(Boolean).join(' e ');
  const line=k>tk?'Ainda não chegou. Planeje o que quiser.':!d.total?'Nada marcado para este dia.':!left?'Tudo feito neste dia.':`Faltam ${left} para fechar ${k===tk?'o dia':'este dia'}.`;
  const ww=S.workouts.filter(w=>w.date>=dk(monOf(pd(k)))&&w.date<=k&&w.date<=tk).length;
  return `<div class="hb-page" aria-label="Visão geral"${hubPageAttrs(0)}>
   <section class="card hb-day"><div class="hb-day-t"><p class="hb-big-n">${hubCount(d.done,d.total)}</p><p class="hb-cap">${k===tk?'Concluídos hoje':'Concluídos no dia'}</p><p class="hb-line">${line}</p></div>${hubRing(d.total?d.done/d.total:0,'var(--ink)','<img class="hb-mark" src="inicio-mark.svg" alt="">',128,12)}</section>
   <div class="hb-minis">${hubMini('Tarefas','checks',d.tasks[0],d.tasks[1],'Tarefas')}${hubMini('Hábitos','habits',d.habs[0],d.habs[1],'Hábitos')}${hubMini('Treinos','work',ww,weekTarget(),'__treinos')}</div></div>`;
}
/* 2 · hábitos: quanto falta para o mínimo que a pessoa definiu para cada um nesta semana */
function hubHabitGoal(x,mon){
  const tk=today(),days=[...Array(7)].map((_,i)=>dk(addD(mon,i))).filter(d=>d>=hStart(x));
  const done=days.filter(d=>d<=tk&&doneOn(x.id,d)).length;
  const target=x.freq==='weekly'?(+x.target||1):x.freq==='sched'?days.filter(d=>isSched(x,d)).length:days.length;
  return {done,target:Math.max(target,1)};
}
function hubPageHabits(k){
  const mon=monOf(pd(k)),hs=activeHabits();
  const cards=hs.map(x=>{const c=catOf(x.cat),g=hubHabitGoal(x,mon),col=areaVar(c,'graphic');
    return `<button type="button" class="card hb-hab" data-act="bf-go" data-t="Hábitos" aria-label="${esc(x.name)}: ${g.done} de ${g.target} nesta semana">${hubCount(g.done,g.target)}<span class="hb-l">${tn(x.name)}</span>${hubRing(g.done/g.target,col,`<span style="color:${col}">${lucide(areaIconOf(c),20)}</span>`,56,5)}</button>`}).join('');
  return `<div class="hb-page" aria-label="Hábitos da semana"${hubPageAttrs(1)}>${cards?`<div class="hb-habs">${cards}</div>`:'<section class="card hb-empty"><p class="hb-line">Nenhum hábito ainda. Use o + para criar um.</p></section>'}</div>`;
}
/* 3 · metas (as mais próximas do prazo, com a pílula da área) e treinos (gráfico neutro) */
function hubPageGoals(){
  const gs=[...S.goals].filter(g=>!g.done).sort((a,b)=>(gDeadline(a)||'9').localeCompare(gDeadline(b)||'9')).slice(0,3);
  const rows=gs.map(g=>{const p=goalProg(g)||0,c=catOf(g.cat);
    return `<div class="hb-goal"><span class="area-pill" style="--ap:${areaVar(c,'pill')};--ai:${areaVar(c,'ink')}">${lucide(areaIconOf(c))}</span><div class="hb-gb"><div class="hb-gt"><span class="hb-ga" style="color:${areaVar(c,'tone')}">${esc(c.name)}</span><span class="hb-gp" style="color:${areaVar(c,'tone')}">${Math.round(p*100)}%</span></div><button class="hb-gn" data-act="goal-edit" data-id="${g.id}">${tn(g.title)}</button><span class="hb-bar" style="background:${areaVar(c,'pill')}"><i style="width:${p*100}%;background:${areaVar(c,'graphic')}"></i></span></div></div>`}).join('');
  const types=Object.keys(WT).filter(t=>S.workouts.some(w=>w.type===t)),typ=types.includes(UI.stType)?UI.stType:'all';
  const weeks=[...Array(12)].map((_,i)=>addD(monOf(new Date()),(i-11)*7)),inW=(d,m)=>d>=dk(m)&&d<=dk(addD(m,6));
  CH.hubw={labels:weeks.map(m=>fmtD(dk(m))),series:(typ==='all'?types:[typ]).map(t=>({name:WT[t].n,color:cv(WT[t].g),values:weeks.map(m=>S.workouts.filter(w=>w.type===t&&inW(w.date,m)).length)})),fmt:v=>nf(v),target:typ==='all'?weekTarget():0,int:true};
  const chips=types.length?`<div class="hb-chips" role="group" aria-label="Tipo de treino">${[['all','Todos'],...types.map(t=>[t,WT[t].n])].map(([t,l])=>`<button class="fchip" aria-pressed="${t===typ}" data-act="st-type" data-v="${t}">${t==='all'?'':`<i style="background:${cv(WT[t].g)}"></i>`}${l}</button>`).join('')}</div>`:'';
  return `<div class="hb-page" aria-label="Metas e treinos"${hubPageAttrs(2)}>
   <section class="card hb-goals">${rows||'<p class="hb-line">Nenhuma meta ativa. Use o + para criar uma.</p>'}</section>
   <section class="card hb-wk">${types.length?`${chips}<div class="chart" data-chart="hubw" aria-label="Treinos por semana, últimas 12 semanas"></div>`:'<p class="hb-line">Os treinos aparecem aqui quando forem registrados.</p>'}</section></div>`;
}
function hubCard(k){
  const names=['Visão geral','Hábitos','Metas e treinos'];
  return `<section class="hub" data-key="hub" aria-label="Visão geral"><div class="hb-pages"${hubLastH?` style="height:${hubLastH}px"`:''}>${hubPageDay(k)}${hubPageHabits(k)}${hubPageGoals()}</div>
   <div class="hb-dots" role="tablist" aria-label="Páginas da visão geral">${names.map((n,i)=>`<button type="button" role="tab" aria-selected="${i===hubPage}" aria-label="${n}" data-act="hb-page" data-i="${i}"><i></i></button>`).join('')}</div></section>`;
}
// o carrossel ocupa a altura da página visível (sem animar altura: troca instantânea)
// a altura do carrossel é a da página visível; a marcação já sai com a última altura medida, para o render
// nunca soltar o carrossel na altura da página mais alta (isso empurrava o plano do dia 205px por um quadro)
let hubLastH=0;
function hubFit(){const el=document.querySelector('.hb-pages');if(!el)return;const p=el.children[hubPage];if(p){hubLastH=p.offsetHeight;el.style.height=hubLastH+'px'}}
function hubDots(){document.querySelectorAll('.hb-dots button').forEach((b,j)=>b.setAttribute('aria-selected',j===hubPage));hubFit()}
/* Carrossel controlado pelo app (sem rolagem nativa): cada gesto move no máximo UMA página, não importa a força;
   pular várias páginas só pela bolinha. O dedo arrasta as páginas e a altura acompanha; ao soltar, passa para a
   vizinha se arrastou 20% da largura (ou foi um gesto rápido), senão volta. Movimento: selection 300 ms, standard.
   Movimento reduzido: troca instantânea. Toques que viraram arraste não disparam botões nem a dica do gráfico. */
const hubN=()=>document.querySelectorAll('.hb-pages>.hb-page').length;
let hubAnim=[],hubDrag=null,hubSwallow=false;
// páginas fora da tela não recebem Tab nem o leitor: focar um botão delas fazia o navegador rolar
// .hb-pages (overflow:hidden) e o translateX não acompanhava — o cartão ficava cortado até recarregar
function hubA11y(el){
  [...el.children].forEach((p,i)=>{const on=i===hubPage;p.inert=!on;if(on)p.removeAttribute('aria-hidden');else p.setAttribute('aria-hidden','true')});
}
function hubPin(el){if(el.scrollLeft)el.scrollLeft=0}
function hubSet(offsetPx,animate,fromH){
  const el=document.querySelector('.hb-pages');if(!el)return;const w=el.clientWidth,pages=[...el.children];
  hubAnim.forEach(a=>a.cancel());hubAnim=[];
  const x=-hubPage*w+offsetPx,tf=`translateX(${x}px)`;
  const M=COMPASSO_MOTION.duration.selection,E=COMPASSO_MOTION.easing.standard,anim=animate&&motionOK();
  pages.forEach(p=>{const from=getComputedStyle(p).transform;p.style.transform=tf;
    if(anim&&from&&from!=='none')hubAnim.push(p.animate([{transform:from},{transform:tf}],{duration:M,easing:E}))});
  if(offsetPx===0){const p=pages[hubPage];if(p){const h=p.offsetHeight;
    if(anim&&fromH&&Math.abs(fromH-h)>1)hubAnim.push(el.animate([{height:fromH+'px'},{height:h+'px'}],{duration:M,easing:E}));
    hubLastH=h;el.style.height=h+'px'}}
  hubA11y(el);
}
function hubGo(i,fromH){
  const el=document.querySelector('.hb-pages');const h0=fromH||(el?el.getBoundingClientRect().height:0);
  hubPage=clamp(i,0,hubN()-1);document.querySelectorAll('.hb-dots button').forEach((b,j)=>b.setAttribute('aria-selected',j===hubPage));
  hubSet(0,true,h0);requestAnimationFrame(hubFill);
}
function hubFit(){hubSet(0,false)}
function hubDots(){hubGo(hubPage)}
A['hb-page']=d=>hubGo(+d.i);
function hubKeep(){
  const el=document.querySelector('.hb-pages');if(!el)return;
  // a posição é só o transform; se o foco (ou o navegador) rolar o trilho, devolve scrollLeft a 0
  if(!el._hubPin){el._hubPin=1;const pin=()=>hubPin(el);
    // o navegador rola o trilho depois do focusin (e o scroll pode chegar no quadro seguinte)
    el.addEventListener('focusin',()=>{pin();requestAnimationFrame(pin)});
    el.addEventListener('scroll',pin,{passive:true});
  }
  hubPin(el);hubA11y(el);
  // o render apaga o style das páginas: devolve a posição final; se a troca está animando, não a interrompe
  if(!hubDrag){if(hubAnim.some(x=>x.playState==='running')){const w=el.clientWidth;[...el.children].forEach(p=>p.style.transform=`translateX(${-hubPage*w}px)`);el.style.height=hubLastH+'px'}else hubSet(0,false)}
  if(el.dataset.on)return;el.dataset.on=1;
  el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;hubDrag={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,on:false,h:el.getBoundingClientRect().height}});
  el.addEventListener('pointermove',e=>{const d=hubDrag;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.on){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.2){if(Math.abs(dy)>10)hubDrag=null;return}d.on=true;el.setPointerCapture(e.pointerId);const tip=document.getElementById('tip');if(tip)tip.hidden=true}
    const w=el.clientWidth,edge=(hubPage===0&&dx>0)||(hubPage===hubN()-1&&dx<0),off=edge?dx/3:clamp(dx,-w,w);
    hubSet(off,false);
    // altura misturada entre a página atual e a vizinha, pelo quanto já foi arrastado
    const a=el.children[hubPage],b=el.children[hubPage+(dx<0?1:-1)];if(a&&b&&!edge){const f=Math.min(1,Math.abs(dx)/w);el.style.height=Math.round(a.offsetHeight+(b.offsetHeight-a.offsetHeight)*f)+'px'}});
  const end=e=>{const d=hubDrag;hubDrag=null;if(!d||!d.on)return;hubSwallow=true;setTimeout(()=>{hubSwallow=false},350);
    const dx=e.clientX-d.x,v=Math.abs(dx)/Math.max(1,performance.now()-d.t),w=el.clientWidth;
    const step=(Math.abs(dx)>w*.2||v>.35)?(dx<0?1:-1):0;hubGo(hubPage+step,el.getBoundingClientRect().height)};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('click',e=>{if(hubSwallow){e.stopPropagation();e.preventDefault()}},true);
  el.addEventListener('pointerover',e=>{if(hubDrag&&hubDrag.on)e.stopPropagation()},true);
}
// anéis: o mesmo enchimento aprovado do Início (fillRings: 900 ms, curva padrão), na primeira vez que o dia aparece
function hubFill(){
  const key=UI.view+UI.calSel;if(hubFilled===key)return;hubFilled=key;if(!motionOK())return;
  document.querySelectorAll('.hb-strip .hb-arc,.hub .hb-page:nth-child('+(hubPage+1)+') .hb-arc').forEach((c,i)=>{
    const C0=parseFloat(c.getAttribute('stroke-dasharray')),to=parseFloat(c.style.strokeDashoffset);
    if(C0&&to<C0)c.animate([{strokeDashoffset:C0},{strokeDashoffset:to}],{duration:900,delay:120+Math.min(i,6)*90,easing:EZ,fill:'backwards'})});
}
{const r0=render;render=function(){r0.apply(this,arguments);if(UI.view==='hoje'){hubKeep();requestAnimationFrame(hubFill)}}}
window.addEventListener('resize',()=>requestAnimationFrame(hubKeep));
