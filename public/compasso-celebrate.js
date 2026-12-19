/* Confete do dia: quando a pessoa conclui o último item do plano de hoje.
   Uma vez por dia (orbit:celebrated), só por ação da pessoa; nunca ao abrir, recarregar, sincronizar,
   ver outro dia ou remarcar. Começa depois do risco (celebrateDelay = strike) e dura celebrate ms.
   Uma única canvas fixa, sem eventos e fora da árvore de acessibilidade; removida ao terminar.
   Movimento reduzido: nenhuma partícula; o resumo aparece com fade e o anúncio acontece igual. */
const CELEBRATED='orbit:celebrated';
let compassoConfettiRun=null,compassoCelebrateFade=false;
// a mesma condição do plano do dia (dayPlanner): nada pendente nem atrasado, nenhum hábito a marcar e algo feito
function compassoDayComplete(){
  const k=today(),D=dayData(k),hDone=D.habits.filter(x=>doneOn(x.id,k)).length;
  return !(D.late.length+D.open.length)&&D.habits.length===hDone&&(D.done.length+hDone)>0;
}
function compassoCelebrateColors(){
  const k=today(),D=dayData(k),cs=getComputedStyle(document.documentElement);
  const ids=[...new Set([...D.done.map(x=>catOf(x.cat)),...D.habits.filter(x=>doneOn(x.id,k)).map(x=>catOf(x.cat))].map(c=>areaColorId(c)).filter(Boolean))];
  for(const id of ['azul','laranja','verde','violeta','rosa','ambar'])if(ids.length<3&&!ids.includes(id))ids.push(id);
  return ids.map(id=>cs.getPropertyValue(`--area-${id}-graphic`).trim()).filter(Boolean);
}
function compassoAnnounce(text){
  const live=document.getElementById('sr-live');if(!live)return;
  live.textContent='';setTimeout(()=>{live.textContent=text;setTimeout(()=>{if(live.textContent===text)live.textContent=''},4000)},60);
}
/* física: no centro do leque as partículas sobem 23–33% da altura da tela, com o pico perto de 0,6 s, e caem até o fim.
   g = 1,67·H px/s² e v0 = 1,0·H px/s × [0,88; 1,05] → pico de v²/2g = 0,3·f²·H (H = altura da janela).
   Nas bordas do leque (±55°) sobem menos. Aos 1600 ms estão abaixo da origem e já sumiram pelo fade. */
function compassoConfetti(x,y,colors){
  const M=COMPASSO_MOTION.duration,D=M.celebrate,F=M.celebrateFade,n=(navigator.hardwareConcurrency||8)<=4?40:M.celebrateParticles;
  const dpr=Math.min(2,window.devicePixelRatio||1),W=innerWidth,H=innerHeight,g=1.67*H,v0=1*H;
  const canvas=document.createElement('canvas');canvas.className='confetti';canvas.setAttribute('aria-hidden','true');
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);document.body.append(canvas);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const parts=[...Array(n)].map((_,i)=>{const a=(-90+(Math.random()*2-1)*55)*Math.PI/180,s=v0*(.88+Math.random()*.17);
    return {vx:Math.cos(a)*s*.9,vy:Math.sin(a)*s,r:Math.random()*Math.PI*2,vr:(Math.random()*2-1)*12,c:colors[i%colors.length],rect:i%3!==0}});
  let t0=0,raf=0,out=0,stop=0;
  // o fim não depende só dos quadros: com a aba em segundo plano o navegador desacelera requestAnimationFrame
  const run={active:true,dismiss(){if(run.active&&!out){out=performance.now();clearTimeout(stop);stop=setTimeout(run.end,M.tap+20)}},end(){if(!run.active)return;run.active=false;cancelAnimationFrame(raf);clearTimeout(stop);canvas.remove();if(compassoConfettiRun===run)compassoConfettiRun=null}};
  stop=setTimeout(run.end,D+100);
  const frame=now=>{
    if(!t0)t0=now;const t=now-t0,ts=t/1000;
    let alpha=t<D-F?1:Math.max(0,(D-t)/F);
    if(out)alpha*=Math.max(0,1-(now-out)/M.tap);
    if(t>=D||alpha<=0)return run.end();
    ctx.clearRect(0,0,W,H);ctx.globalAlpha=alpha;
    for(const p of parts){
      const px=x+p.vx*ts,py=y+p.vy*ts+.5*g*ts*ts;if(py>H+20)continue;
      ctx.save();ctx.translate(px,py);ctx.rotate(p.r+p.vr*ts);ctx.fillStyle=p.c;
      if(p.rect)ctx.fillRect(-3,-5,6,10);else{ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill()}
      ctx.restore();
    }
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return run;
}
function compassoCelebrate(el){
  const k=today();
  try{if(localStorage.getItem(CELEBRATED)===k)return;localStorage.setItem(CELEBRATED,k)}catch{return}
  compassoCelebrateFade=true;compassoAnnounce('Plano de hoje concluído');
  if(document.hidden||!motionOK())return;
  const box=el?.getBoundingClientRect(),x=box?box.left+box.width/2:innerWidth/2,y=box?box.top+box.height/2:innerHeight*.6;
  const colors=compassoCelebrateColors();
  setTimeout(()=>{if(compassoDayComplete()&&!document.hidden)compassoConfettiRun=compassoConfetti(x,y,colors)},COMPASSO_MOTION.duration.celebrateDelay);
}
// conclusão por toque: compara o plano de hoje antes e depois da ação da pessoa
for(const act of ['task-toggle','habit-toggle']){
  const base=A[act];
  A[act]=(d,el)=>{
    const before=compassoDayComplete();base(d,el);const after=compassoDayComplete();
    if(!after&&compassoConfettiRun)compassoConfettiRun.dismiss();
    if(!before&&after)compassoCelebrate(el);
  };
}
// o resumo ("Tudo feito neste dia.") aparece junto com o confete, depois do risco
{const r0=render;render=function(){r0.apply(this,arguments);if(!compassoCelebrateFade)return;compassoCelebrateFade=false;
  document.querySelectorAll('.dp-sum span,.hb-day .hb-line').forEach(el=>{if(motionOK())el.animate([{opacity:0},{opacity:1}],{duration:COMPASSO_MOTION.duration.state,delay:COMPASSO_MOTION.duration.celebrateDelay,easing:COMPASSO_MOTION.easing.standard,fill:'backwards'})})}}
