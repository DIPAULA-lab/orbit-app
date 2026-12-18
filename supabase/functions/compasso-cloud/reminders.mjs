// Regras puras: o mesmo fuso e as mesmas recorrências usados pelo Compasso.
export const DEFAULTS = Object.freeze({
  enabled: true, timeZone: 'America/Sao_Paulo', tasks: true, habits: true,
  events: true, summary: true, pendingHabits: true,
  taskLeadMinutes: [1440, 60], taskTime: '18:00', eventLeadMinutes: 15,
  habitTime: '09:00', summaryTime: '08:00', pendingHabitsTime: '20:00',
});
export const validTime = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
export function preferences(input = {}) {
  const p = {...DEFAULTS, ...input};
  for (const k of ['enabled','tasks','habits','events','summary','pendingHabits']) p[k] = typeof p[k] === 'boolean' ? p[k] : DEFAULTS[k];
  for (const k of ['taskTime','habitTime','summaryTime','pendingHabitsTime']) if (!validTime(p[k])) p[k] = DEFAULTS[k];
  try { new Intl.DateTimeFormat('en',{timeZone:p.timeZone}).format(); } catch { p.timeZone = DEFAULTS.timeZone; }
  p.taskLeadMinutes = [...new Set((Array.isArray(p.taskLeadMinutes) ? p.taskLeadMinutes : DEFAULTS.taskLeadMinutes).map(Number).filter(n=>Number.isFinite(n)&&n>=0&&n<=43200))].slice(0,4);
  p.eventLeadMinutes = Number.isFinite(+p.eventLeadMinutes) ? Math.max(0,Math.min(10080,+p.eventLeadMinutes)) : 15;
  return p;
}
export function localParts(ms, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
  return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};
}
const parse = key => new Date(`${key}T12:00:00Z`);
const dateKey = d => d.toISOString().slice(0,10);
const dayDiff = (a,b) => Math.round((parse(b)-parse(a))/864e5);
const addDays = (key,n) => {const d=parse(key);d.setUTCDate(d.getUTCDate()+n);return dateKey(d)};
const monday = key => addDays(key,-((parse(key).getUTCDay()+6)%7));
export function instant(date,time,timeZone) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date||'') || !validTime(time)) return NaN;
  const target = Date.parse(`${date}T${time}:00Z`);
  let guess = target;
  for(let i=0;i<4;i++) {
    const p=localParts(guess,timeZone), represented=Date.parse(`${p.date}T${p.time}:00Z`);
    if(represented===target) return guess;
    guess += target-represented;
  }
  const p=localParts(guess,timeZone);
  return p.date===date&&p.time===time ? guess : NaN; // horário inexistente na mudança de fuso
}
export function occursOn(r,key) {
  if(!r||!r.freq||r.freq==='none'||!r.start||key<r.start||(r.until&&key>r.until))return false;
  const every=Math.max(1,+r.every||1),d=parse(key),s=parse(r.start);
  if(r.freq==='daily')return dayDiff(r.start,key)%every===0;
  if(r.freq==='weekly') {
    const days=r.days?.length?r.days:[(s.getUTCDay()+6)%7];
    return days.includes((d.getUTCDay()+6)%7)&&Math.round(dayDiff(monday(r.start),monday(key))/7)%every===0;
  }
  if(r.freq==='monthly') {
    const months=(d.getUTCFullYear()-s.getUTCFullYear())*12+d.getUTCMonth()-s.getUTCMonth();
    const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
    return months%every===0&&d.getUTCDate()===Math.min(s.getUTCDate(),last);
  }
  return false;
}
export function reminders(rows, now=Date.now()) {
  const collections={};
  for(const r of rows)(collections[r.collection]??=[]).push({id:r.id,...r.data});
  const settings=collections.meta?.find(d=>d.id==='settings')||{},p=preferences(settings.notifications);
  if(!p.enabled)return [];
  const today=localParts(now,p.timeZone).date,output=[];
  const done=(h,key)=>{
    const logged=collections.habitlog?.find(d=>d.id===key.slice(0,7))?.days?.[key]?.includes(h.id);
    return logged || (h.autoW&&key<=today&&key>=String(h.createdAt||'2000-01-01').slice(0,10)&&collections.workouts?.some(w=>w.date===key&&(h.autoW==='any'||w.type===h.autoW)));
  };
  const pending=(h,key)=>{
    if(h.archived||key<String(h.createdAt||'2000-01-01').slice(0,10)||done(h,key))return false;
    if(h.freq==='weekly') {
      let count=0;for(let i=0;i<7;i++)if(done(h,addDays(monday(key),i)))count++;
      return count<(+h.target||1);
    }
    return h.freq==='sched'?occursOn(h.rec,key):true;
  };
  // Recupera até 10 minutos de atraso do agendador; nunca despeja alertas antigos.
  const add=(key,title,body,at,view,expiry=3600)=>{
    if(Number.isFinite(at)&&at<=now&&at>now-600e3)
      output.push({key,title,body,url:`/#${view}`,at,expiresAt:at+expiry*1000});
  };
  if(p.tasks)for(const t of collections.tasks||[]) {
    if(t.done||!t.due||t.reminderEnabled===false)continue;
    const due=instant(t.due,validTime(t.dueTime)?t.dueTime:p.taskTime,p.timeZone);
    for(const lead of p.taskLeadMinutes) {
      const when=lead===0?'agora':lead>=1440?`em ${Math.round(lead/1440)} dia(s)`:`em ${lead>=60?`${Math.round(lead/60)} hora(s)`:`${lead} minutos`}`;
      add(`task:${t.id}:${t.due}:${t.dueTime||p.taskTime}:${lead}`,t.title,`Prazo ${when}.`,due-lead*60000,'tarefas');
    }
  }
  if(p.events)for(const e of collections.events||[]) {
    if(!e.start||e.reminderEnabled===false)continue;
    const lead=Number.isFinite(+e.reminderMinutes)&&e.reminderMinutes!=null?Math.max(0,Math.min(10080,+e.reminderMinutes)):p.eventLeadMinutes;
    add(`event:${e.id}:${e.date}:${e.start}:${lead}`,e.title,lead?`Começa em ${lead} minutos.`:'Seu compromisso começa agora.',instant(e.date,e.start,p.timeZone)-lead*60000,'calendario');
  }
  // Considera ontem para recuperar avisos próximos à meia-noite.
  for(const key of [addDays(today,-1),today]) {
    const hs=(collections.habits||[]).filter(h=>pending(h,key));
    if(p.habits)for(const h of hs)if(h.reminderEnabled!==false)
      add(`habit:${h.id}:${key}:${h.reminderTime||p.habitTime}`,h.name,'Hora de cuidar deste hábito.',instant(key,validTime(h.reminderTime)?h.reminderTime:p.habitTime,p.timeZone),'habitos');
    const toRemind=hs.filter(h=>h.reminderEnabled!==false);
    if(p.pendingHabits&&toRemind.length)
      add(`pending:${key}:${p.pendingHabitsTime}`,'Hábitos pendentes',`${toRemind.length} hábito(s) para completar: ${toRemind.map(h=>h.name).join(', ')}.`,instant(key,p.pendingHabitsTime,p.timeZone),'habitos');
    if(p.summary) {
      const ts=(collections.tasks||[]).filter(t=>!t.done&&(!t.due||t.due<=key)),es=(collections.events||[]).filter(e=>e.date===key);
      if(ts.length||hs.length||es.length)
        add(`summary:${key}:${p.summaryTime}`,'Seu dia no Orbit',`${ts.length} tarefa(s) com prazo até hoje · ${hs.length} hábito(s) pendente(s) · ${es.length} compromisso(s).`,instant(key,p.summaryTime,p.timeZone),'hoje');
    }
  }
  return output;
}
