/* Trilha de início do Compasso (prévia). Nada é salvo nem enviado: tudo fica em memória. */
(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const MO=window.COMPASSO_MOTION||{duration:{tap:120,state:240,selection:300,check:360,strike:420,collapse:280,confirmationHold:520},easing:{standard:'cubic-bezier(.2,.8,.2,1)',exit:'cubic-bezier(.4,0,1,1)',check:'cubic-bezier(.34,1.56,.64,1)'}};
const T=MO.duration,EZ=MO.easing;
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const Q=new URLSearchParams(location.search);
const STILL=Q.has('still');
// v1: prova social fica fora do fluxo (nem no padrão, nem com ?prova=1)
const PROVA=false;
// no app (public/inicio.html) a trilha envia o link de verdade pela página do Compasso; na prévia nada sai daqui
const APP=!!window.COMPASSO_INICIO;
const calm=()=>STILL||RM.matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* Molas: SPRING tem rebote (toques e "pop"), SOFT quase não tem (deslocamentos maiores). Caem nas curvas oficiais sem linear(). */
const springCurve=(z,w,n,fallback)=>{
  const wd=w*Math.sqrt(1-z*z),pts=[];
  for(let i=0;i<=n;i++){const t=i/n,x=1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t));pts.push(+x.toFixed(4))}
  pts[pts.length-1]=1;const v='linear('+pts.join(',')+')';
  return CSS.supports('animation-timing-function',v)?v:fallback;
};
const SPRING=springCurve(.42,14,48,EZ.check);
const POP=springCurve(.3,19,60,EZ.check); // mola rápida e com bastante rebote
const SOFT=springCurve(.72,11,40,EZ.standard);
const springAt=(p,z=.58,w=10)=>{const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*p)*(Math.cos(wd*p)+(z*w/wd)*Math.sin(wd*p))};
const easeInOut=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;

/* ---------- ícones Lucide (lucide-static 1.84.0, traço 2, licença ISC) ----------
   Copyright (c) 2026 Lucide Icons and Contributors. ISC: pode usar, copiar, modificar
   e distribuir, desde que este aviso permaneça. check, chevron-left e chevron-right
   derivam do Feather (MIT, Copyright (c) 2013-present Cole Bemis).
   viewBox 24, fill none, stroke currentColor, stroke-width 2, linecap e linejoin round.
   A trilha desenha as 7 áreas atuais e os controles. AREA_ICONES guarda as outras 49
   no mesmo formato, sem mostrá-las. As cores vêm dos tokens da paleta v4 (inicio.css). */
const IC={
  'x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'wallet':'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />',
  'heart-pulse':'<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" /><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />',
  'user':'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />',
  'briefcase':'<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /><rect width="20" height="14" x="2" y="6" rx="2" />',
  'house':'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  'book':'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />',
  'football':'<path d="m12 7.055-4.703 3.417-2.905-.944" /><path d="m15.651 21.312 1.051-2.84-1.795-2.471 1.797-5.53L12 7.056V4" /><path d="m16.702 18.472 3.026-.122" /><path d="m16.704 10.472 2.905-.944.819-2.915" /><path d="m19.609 9.528 2.376 1.877" /><path d="m3.573 6.612.819 2.916-2.376 1.877" /><path d="M7.297 10.472 9.094 16h5.813" /><path d="m8.35 21.312-1.052-2.84-3.026-.122" /><path d="m9.094 16-1.796 2.472" /><path d="M9.48 2.32 12 4l2.52-1.68" /><circle cx="12" cy="12" r="10" />',
  'users':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><path d="M16 3.128a4 4 0 0 1 0 7.744" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><circle cx="9" cy="7" r="4" />',
  'heart':'<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />',
  'handshake':'<path d="m11 17 2 2a1 1 0 1 0 3-3" /><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" /><path d="m21 3 1 11h-2" /><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" /><path d="M3 4h8" />',
  'baby':'<path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5" /><path d="M15 12h.01" /><path d="M19.38 6.813A9 9 0 0 1 20.8 10.2a2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1" /><path d="M9 12h.01" />',
  'paw-print':'<circle cx="11" cy="4" r="2" /><circle cx="18" cy="8" r="2" /><circle cx="20" cy="16" r="2" /><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />',
  'sparkles':'<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /><path d="M20 2v4" /><path d="M22 4h-4" /><circle cx="4" cy="20" r="2" />',
  'sparkle':'<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />',
  'moon-star':'<path d="M18 5h4" /><path d="M20 3v4" /><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />',
  'apple':'<path d="M12 6.528V3a1 1 0 0 1 1-1h0" /><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21" />',
  'dumbbell':'<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z" /><path d="m2.5 21.5 1.4-1.4" /><path d="m20.1 3.9 1.4-1.4" /><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z" /><path d="m9.6 14.4 4.8-4.8" />',
  'footprints':'<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z" /><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z" /><path d="M16 17h4" /><path d="M4 13h4" />',
  'bike':'<circle cx="18.5" cy="17.5" r="3.5" /><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="15" cy="5" r="1" /><path d="M12 17.5V14l-3-3 4-3 2 3h2" />',
  'trophy':'<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2" /><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2" /><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3" /><path d="M4 22h16" /><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" /><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" />',
  'brain':'<path d="M12 18V5" /><path d="M15 13a4.17 4.17 0 01-3-4 4.17 4.17 0 01-3 4" /><path d="M17.707 6.294A3 3 0 1012 5a3 3 0 10-5.707 1.294" /><path d="M17.996 5.125a4 4 0 012.526 5.77" /><path d="M18 18a4 4 0 002-7.465" /><path d="M19.967 17.482a4 4 0 11-7.967.517 4 4 0 11-7.967-.517" /><path d="M6 18a4 4 0 01-2-7.465" /><path d="M6.004 5.125a4 4 0 00-2.526 5.77" />',
  'message-circle-heart':'<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" /><path d="M7.828 13.07A3 3 0 0 1 12 8.764a3 3 0 0 1 5.004 2.224 3 3 0 0 1-.832 2.083l-3.447 3.62a1 1 0 0 1-1.45-.001z" />',
  'book-open':'<path d="M12 5v16" /><path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />',
  'languages':'<path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path d="M7 2h1" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" />',
  'graduation-cap':'<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" /><path d="M22 10v6" /><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />',
  'pen-line':'<path d="M13 21h8" /><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />',
  'microscope':'<path d="M6 18h8" /><path d="M3 22h18" /><path d="M14 22a7 7 0 1 0 0-14h-1" /><path d="M9 14h2" /><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z" /><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />',
  'notebook-pen':'<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" /><path d="M2 6h4" /><path d="M2 10h4" /><path d="M2 14h4" /><path d="M2 18h4" /><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />',
  'id-card':'<path d="M13 19a4 4 0 00-8 0" /><path d="M16 10h2" /><path d="M16 14h2" /><circle cx="9" cy="12" r="3" /><rect x="2" y="5" width="20" height="14" rx="2" />',
  'rocket':'<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09" /><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05" />',
  'layers':'<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" /><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" /><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />',
  'laptop':'<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z" /><path d="M20.054 15.987H3.946" />',
  'list-checks':'<path d="M13 5h8" /><path d="M13 12h8" /><path d="M13 19h8" /><path d="m3 17 2 2 4-4" /><path d="m3 7 2 2 4-4" />',
  'lightbulb':'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" />',
  'music-2':'<path d="m19 6-5.2-3.9a.5.5 0 0 0-.8.4V18" /><circle cx="9" cy="18" r="4" />',
  'palette':'<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" /><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />',
  'camera':'<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /><circle cx="12" cy="13" r="3" />',
  'pen-tool':'<path d="m18 13-.654-4.736a4 4 0 00-2.756-3.266l-9.163-2.9a2 2 0 00-2.017.493l-.82.819a2 2 0 00-.492 2.017l2.9 9.163a4 4 0 003.266 2.756L13 18" /><path d="M18.648 12.352a1.205 1.205 0 011.704 0l1.296 1.296a1.205 1.205 0 010 1.704l-6.296 6.296a1.205 1.205 0 01-1.704 0l-1.296-1.296a1.205 1.205 0 010-1.704z" /><path d="m3 3 6.586 6.586" /><circle cx="11" cy="11" r="2" />',
  'shirt':'<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />',
  'chef-hat':'<path d="M10 11v5" /><path d="M14 11v5" /><path d="M6 12.65c0-.457-.316-.844-.727-1.041A4 4 0 017.52 4.034a1.53 1.53 0 001.367-.547 4 4 0 016.225 0 1.53 1.53 0 001.367.547 4 4 0 012.248 7.575c-.411.197-.727.584-.727 1.04V19a2 2 0 01-2 2H8a2 2 0 01-2-2z" /><path d="M6 16h12" />',
  'sprout':'<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3" /><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4" /><path d="M5 21h14" />',
  'car-front':'<path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8" /><path d="M7 14h.01" /><path d="M17 14h.01" /><rect width="18" height="8" x="3" y="10" rx="2" /><path d="M5 18v2" /><path d="M19 18v2" />',
  'shopping-bag':'<path d="M16 10a4 4 0 0 1-8 0" /><path d="M3.103 6.034h17.794" /><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />',
  'clipboard-list':'<rect width="8" height="4" x="8" y="2" rx="1" ry="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M12 11h4" /><path d="M12 16h4" /><path d="M8 11h.01" /><path d="M8 16h.01" />',
  'lamp':'<path d="M12 12v6" /><path d="M4.077 10.615A1 1 0 0 0 5 12h14a1 1 0 0 0 .923-1.385l-3.077-7.384A2 2 0 0 0 15 2H9a2 2 0 0 0-1.846 1.23Z" /><path d="M8 20a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z" />',
  'trending-up':'<path d="M16 7h6v6" /><path d="m22 7-8.5 8.5-5-5L2 17" />',
  'piggy-bank':'<path d="M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z" /><path d="M16 10h.01" /><path d="M2 8v1a2 2 0 0 0 2 2h1" />',
  'plane-takeoff':'<path d="M2 22h20" /><path d="M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.41 2.41 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z" />',
  'gamepad-2':'<line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />',
  'trees':'<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z" /><path d="M7 16v6" /><path d="M13 19v3" /><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5" />',
  'users-round':'<path d="M18 21a8 8 0 0 0-16 0" /><circle cx="10" cy="8" r="5" /><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />',
  'hand-helping':'<path d="M11 12h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 14" /><path d="m7 18 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" /><path d="m2 13 6 6" />',
  'flame':'<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4" />',
  'clapperboard':'<path d="m12.296 3.464 3.02 3.956" /><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z" /><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="m6.18 5.276 3.1 3.899" />',
  'ticket':'<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M13 5v2" /><path d="M13 17v2" /><path d="M13 11v2" />',
  'recycle':'<path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5" /><path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12" /><path d="m14 16-3 3 3 3" /><path d="M8.293 13.596 7.196 9.5 3.1 10.598" /><path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843" /><path d="m13.378 9.633 4.096 1.098 1.097-4.096" />',
  'pencil':'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />',
  'check':'<path d="M20 6 9 17l-5-5" />',
  'chevron-left':'<path d="m15 18-6-6 6-6" />',
  'chevron-right':'<path d="m9 18 6-6-6-6" />',
};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||(typeof LUCIDE!=='undefined'&&LUCIDE[n])||''}</svg>`;
const AREA_ICONES={
  'financas':'wallet',
  'saude':'heart-pulse',
  'vida-pessoal':'user',
  'trabalho':'briefcase',
  'casa':'house',
  'estudo':'book',
  'lazer':'football',
  'familia':'users',
  'relacionamento':'heart',
  'amizades':'handshake',
  'filhos':'baby',
  'pets':'paw-print',
  'autocuidado':'sparkles',
  'beleza':'sparkle',
  'sono':'moon-star',
  'alimentacao':'apple',
  'treino':'dumbbell',
  'corrida':'footprints',
  'ciclismo':'bike',
  'esportes':'trophy',
  'meditacao':'brain',
  'terapia':'message-circle-heart',
  'leitura':'book-open',
  'idiomas':'languages',
  'faculdade':'graduation-cap',
  'escrita':'pen-line',
  'pesquisa':'microscope',
  'diario':'notebook-pen',
  'carreira':'id-card',
  'negocio':'rocket',
  'projetos-paralelos':'layers',
  'tecnologia':'laptop',
  'produtividade':'list-checks',
  'criatividade':'lightbulb',
  'musica':'music-2',
  'arte':'palette',
  'fotografia':'camera',
  'design':'pen-tool',
  'moda':'shirt',
  'cozinhar':'chef-hat',
  'jardim':'sprout',
  'carro':'car-front',
  'compras':'shopping-bag',
  'organizacao':'clipboard-list',
  'decoracao':'lamp',
  'investimentos':'trending-up',
  'economia':'piggy-bank',
  'viagens':'plane-takeoff',
  'games':'gamepad-2',
  'natureza':'trees',
  'comunidade':'users-round',
  'voluntariado':'hand-helping',
  'espiritualidade':'flame',
  'cinema':'clapperboard',
  'eventos':'ticket',
  'sustentabilidade':'recycle',
};

/* ---------- áreas, cores e sugestões (cores medidas nas telas do Figma) ---------- */
const PAL={
  fin:{icon:'wallet',area:'verde'},
  saude:{icon:'heart-pulse',area:'azul'},
  vida:{icon:'user',area:'carmesim'},
  trab:{icon:'briefcase',area:'ambar'},
  casa:{icon:'house',area:'vermelho'},
  estudo:{icon:'book',area:'laranja'},
  lazer:{icon:'football',area:'violeta'}
};
/* paleta v4 (inicio.css): pill = fundo tingido, ink = texto, ícone e pílula de hábito marcada; a desmarcada usa o graphic
   clareado sobre o fundo, para continuar diferente da marcada nas cores em que graphic e ink coincidem (Verde, Índigo, Carmesim) */
Object.values(PAL).forEach(p=>Object.assign(p,{pill:`var(--area-${p.area}-pill)`,ink:`var(--area-${p.area}-ink)`,inkIcon:`var(--area-${p.area}-ink)`,light:`color-mix(in srgb,var(--area-${p.area}-graphic) 50%,var(--bg))`}));
const SUG={
  fin:['Revisar gastos do dia','Guardar dinheiro','Anotar despesas'],
  saude:['Treino de Força (Superiores)','Beber 4L de água','Sessão de Alongamento','Caminhar 20 min.'],
  vida:['Planejamento Semanal','Leitura 20 minutos','Passar no Mercado'],
  trab:['Revisar a agenda','Responder e-mails','Foco sem distrações 1h'],
  casa:['Arrumar a cama','Regar as plantas','Lavar a louça'],
  estudo:['Estudar 30 minutos','Revisar anotações','Praticar um idioma'],
  lazer:['Jogar bola','Pedalar 30 min.','Tempo sem celular']
};
const BASE=[{id:'saude',name:'Minha Saúde',pal:'saude'},{id:'vida',name:'Minha Vida Pessoal',pal:'vida'},{id:'trab',name:'Meu Trabalho',pal:'trab'}];
const DAYS=['s','t','q','q','s','s','d'],DAYN=['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESN=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const st={areas:BASE.map(a=>({...a})),sel:new Set(),habits:[],cur:null,wstep:0,sent:null};
let uidN=0;const uid=p=>p+(++uidN);
const areaOf=id=>st.areas.find(a=>a.id===id);
const habit=id=>st.habits.find(h=>h.id===id);
// cada área tem cor (id da paleta v4) e ícone (nome Lucide) próprios; sem escolha, valem os do balde (pal)
const areaColor=a=>a.color||PAL[a.pal].area;
const areaIcon=a=>a.icon||PAL[a.pal].icon;
function palOf(a){
  const c=areaColor(a);
  return{icon:areaIcon(a),area:c,pill:`var(--area-${c}-pill)`,ink:`var(--area-${c}-ink)`,inkIcon:`var(--area-${c}-ink)`,
    light:`color-mix(in srgb,var(--area-${c}-graphic) 50%,var(--bg))`};
}
const iconInk=p=>p.inkIcon||p.ink;
const vars=a=>{const p=palOf(a);return `--pill:${p.pill};--ink-a:${p.ink};--ink-icon:${iconInk(p)};--light:${p.light}`};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function palFor(name){
  const n=name.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  if(/estud|curso|facul|escola|idioma|ingles|livro|leitur|aprend/.test(n))return'estudo';
  if(/casa|lar|limp|famil|filh|pet|jardim|cozinh/.test(n))return'casa';
  if(/lazer|esport|futebol|jogo|hobby|divers|music|arte|viag|amig|bike|corrida/.test(n))return'lazer';
  if(/dinheir|financ|grana|invest/.test(n))return'fin';
  if(/saude|treino|academ|corpo|medic/.test(n))return'saude';
  if(/trabalh|empresa|carreira|negoc/.test(n))return'trab';
  const used=new Set(st.areas.map(a=>a.pal));
  return['estudo','casa','lazer'].find(p=>!used.has(p))||['estudo','casa','lazer','fin','saude','vida','trab'][st.areas.length%7];
}
function habitsFor(id){
  if(!st.habits.some(h=>h.area===id)){
    const a=areaOf(id);(SUG[a.id]||SUG[a.pal]||[]).forEach(name=>st.habits.push(mkHabit(id,name,false)));
  }
  return st.habits.filter(h=>h.area===id);
}
function mkHabit(area,name,on){
  const now=new Date();
  return{id:uid('h'),area,name,on,freq:'daily',days:new Set([0,2,4]),mdays:new Set([now.getDate()]),months:new Set(MES.map((_,i)=>i)),cal:{y:now.getFullYear(),m:now.getMonth()},time:'09:00',remind:false};
}
const chosen=()=>st.habits.filter(h=>h.on&&st.sel.has(h.area));
const orderedSel=()=>st.areas.filter(a=>st.sel.has(a.id));

/* ---------- tamanho real: o quadro do Figma (402 × 874) ocupa a largura toda da tela ----------
   Quando falta altura (Safari com as barras, telas menores), nada encolhe: só o espaço vazio diminui.
   O conteúdo das telas sobe 31% do que falta, a abertura (logo e frases) sobe metade para seguir
   centralizada e o botão principal acompanha a borda de baixo (68%). Janela baixa demais (computador
   deitado) reduz tudo para caber com pelo menos 690 de altura. */
const stage=$('#stage'),MIN_H=690;let VIEW={cut:0,w:402,h:874};
function fit(){
  const s=Math.min(innerWidth/402,innerHeight/MIN_H),h=Math.min(874,innerHeight/s),cut=874-h;
  stage.style.setProperty('--s',s);stage.style.setProperty('--cut',cut.toFixed(2));
  stage.style.setProperty('--top',Math.max(0,(innerHeight-874*s)/2)+'px');
  VIEW={cut,w:innerWidth/s,h};
}
addEventListener('resize',()=>{fit();if(wanderRAF)wander()});fit();
// no app a trilha fica numa camada fixa e o Safari não a rola até o campo: quando o teclado cobre o campo
// em foco, o quadro sobe só o necessário e volta quando o teclado fecha
if(APP&&parent.visualViewport){
  const vv=parent.visualViewport;
  const lift=()=>{
    const a=document.activeElement,cur=parseFloat(stage.style.getPropertyValue('--kb'))||0;let k=0;
    if(a&&a.matches&&a.matches('input')){const r=a.getBoundingClientRect();k=Math.max(0,Math.round(r.bottom+cur+24-(vv.height+vv.offsetTop)))}
    if(k!==cur)stage.style.setProperty('--kb',k+'px');
  };
  vv.addEventListener('resize',lift);vv.addEventListener('scroll',lift);
  document.addEventListener('focusin',()=>setTimeout(lift,60));document.addEventListener('focusout',()=>setTimeout(lift,60));
}

/* ---------- animações ---------- */
let run=0;const alive=id=>id===run;
const wait=ms=>new Promise(r=>setTimeout(r,calm()?Math.min(ms,80):ms));
// telas de abertura avançam sozinhas; no modo de comparação (?still) ficam paradas
const hold=ms=>STILL?new Promise(()=>{}):wait(RM.matches?Math.max(ms*.6,900):ms);
function anim(el,kf,o){if(!el||!el.animate)return null;try{return el.animate(kf,o)}catch{return null}}
function splitText(el,chars=false){
  if(el._units)return el._units;
  const plain=el.textContent.replace(/\s+/g,' ').trim(),units=[];
  // cada palavra vira uma unidade (ou cada letra, no nome "Compasso");
  // _gap diz se havia espaço antes da palavra e _br se ela abre uma linha nova
  let gap=true,br=false;
  const walk=node=>{
    [...node.childNodes].forEach(n=>{
      if(n.nodeType===3){
        const frag=document.createDocumentFragment();
        n.data.split(/(\s+)/).forEach(part=>{
          if(!part)return;
          if(/^\s+$/.test(part)){frag.append(document.createTextNode(' '));gap=true;return}
          const w=document.createElement('span');w.className='wd';
          if(chars)[...part].forEach(c=>{const s=document.createElement('span');s.className='ch';s.textContent=c;w.append(s);units.push(s)});
          else{w.textContent=part;w._gap=gap;w._br=br;units.push(w)}
          gap=br=false;frag.append(w);
        });
        n.replaceWith(frag);
      }else if(n.nodeType===1){if(n.tagName==='BR')gap=br=true;else walk(n)}
    });
  };
  walk(el);
  const vis=document.createElement('span');vis.setAttribute('aria-hidden','true');vis.append(...el.childNodes);
  // o bloco visível é a referência das medidas das palavras e do pontinho
  if(!chars)Object.assign(vis.style,{display:'block',position:'relative'});
  const sr=document.createElement('span');sr.className='sr';sr.textContent=plain;
  el.append(sr,vis);el._units=units;el._vis=vis;return units;
}
// o nome "Orbit" continua surgindo letra a letra, como antes
function typeChars(el,{speed=52,jitter=22,delay=0}={}){
  const units=splitText(el,true);let t=delay;
  units.forEach((u,i)=>{
    u.getAnimations().forEach(a=>a.cancel());
    if(calm()){anim(u,[{opacity:0},{opacity:1}],{duration:T.tap,fill:'backwards'});return}
    anim(u,[{opacity:0,transform:'translateY(.06em)'},{opacity:1,transform:'none'}],{duration:110,delay:t,easing:'ease-out',fill:'backwards'});
    const next=units[i+1];let step=speed+Math.random()*jitter;
    if(next&&next.parentElement!==u.parentElement)step+=speed*.8;
    if(/[,.!?…]/.test(u.textContent))step+=speed*1.6;
    t+=step;
  });
  return calm()?T.tap:t+110;
}
/* Digitação no ritmo de um texto sendo gerado: o pontinho é o cursor. Ele aparece onde a frase começa e
   anda pela palavra; as letras surgem logo atrás dele (sem esmaecer), numa cadência com respiro depois
   da pontuação. Frase de uma linha cresce a partir do centro, deslizando; nas de várias linhas cada
   palavra surge no seu lugar e o cursor desce de linha. Devolve a duração em ms. */
const PUNCT=/^[^\p{L}\p{N}&]+$/u;
const DOT_LEAD=220,DOT_HOLD=140;
// o cursor anda num passo quase constante, como quem digita (as curvas oficiais concentram o movimento no começo)
const TYPE_EZ='cubic-bezier(.4,.1,.6,1)';
const CLIP=r=>`inset(-40% ${r}% -40% -20%)`;
function stopType(el){
  (el._units||[]).forEach(u=>u.getAnimations().forEach(a=>a.cancel()));
  el._vis?.getAnimations().forEach(a=>a.cancel());
  el._dot?.remove();el._dot=null;
}
function typeIn(el,{delay=0,pace=1}={}){
  const units=splitText(el);stopType(el);
  if(calm()){units.forEach(u=>anim(u,[{opacity:0},{opacity:1}],{duration:T.tap,fill:'backwards'}));return T.tap}
  // a pontuação colada chega junto com a palavra ("tarefas," aparece inteiro)
  const groups=[];units.forEach(u=>{if(groups.length&&!u._gap&&PUNCT.test(u.textContent))groups.at(-1).push(u);else groups.push([u])});
  // quando cada palavra começa (times) e quanto o cursor leva para atravessá-la (glide)
  const times=[],glide=[];let t=delay+DOT_LEAD;
  groups.forEach((g,i)=>{
    times.push(t);
    const txt=g.map(u=>u.textContent).join(''),letters=txt.replace(/[^\p{L}\p{N}]/gu,'').length;
    let step=(100+14*Math.min(letters,10)+Math.random()*30)*pace;
    glide.push(Math.min(step*.85,clamp(40+20*letters,120,320)));
    if(/[.!?…]$/.test(txt))step+=300*pace;else if(/[,;:]$/.test(txt))step+=170*pace;
    if(groups[i+1]?.[0]._br)step+=90*pace;
    t+=step;
  });
  const last=times.length-1,end=times[last]+glide[last];
  // medidas no bloco visível (sem transformações): bordas de cada palavra e linha de base do texto
  const vis=el._vis,fs=parseFloat(getComputedStyle(el).fontSize)||20,D=.46*fs,GAP=.16*fs;
  const probe=document.createElement('span');probe.style.cssText='display:inline-block;width:0;height:0';
  units[0].after(probe);const base=probe.offsetTop-units[0].offsetTop;probe.remove();
  const L=g=>g[0].offsetLeft,R=g=>g.at(-1).offsetLeft+g.at(-1).offsetWidth;
  const yOf=u=>u.offsetTop+base-.27*fs-D/2;
  // onde o cursor está quando a palavra começa (S) e onde para depois dela (E)
  const S=[],E=[];
  groups.forEach((g,i)=>{
    const y=yOf(g.at(-1)),prev=E[i-1];
    S.push(prev&&Math.abs(prev[1]-y)<1?prev:[L(g),y]);
    E.push([R(g)+GAP,y]);
  });
  // as letras aparecem logo atrás do cursor: a palavra vai sendo revelada no mesmo passo em que ele anda
  groups.forEach((g,i)=>{
    const sx=S[i][0],span=Math.max(1,E[i][0]-sx);
    g.forEach(u=>{
      const e0=clamp((u.offsetLeft+1-sx)/span,0,1),e1=clamp((u.offsetLeft+u.offsetWidth+1-sx)/span,e0,1);
      anim(u,[{offset:0,clipPath:CLIP(100)},{offset:e0,clipPath:CLIP(100)},{offset:e1,clipPath:CLIP(0)},{offset:1,clipPath:CLIP(-20)}],
        {duration:glide[i],delay:times[i],easing:TYPE_EZ,fill:'backwards'});
    });
  });
  // uma linha só: o que já foi escrito fica centralizado; a frase desliza e cresce para os dois lados
  const top=units[0].offsetTop;
  if(groups.length>1&&units.every(u=>Math.abs(u.offsetTop-top)<u.offsetHeight/2)){ // negrito pode ficar 1px acima
    const fin=R(groups[last]),X=i=>`translateX(${((fin-R(groups[i]))/2).toFixed(2)}px)`;
    const kf=[{offset:0,transform:X(0)}];
    for(let i=1;i<groups.length;i++)kf.push({offset:times[i]/end,transform:X(i-1),easing:TYPE_EZ},{offset:(times[i]+glide[i])/end,transform:X(i)});
    anim(vis,kf,{duration:end});
  }
  // o cursor: aparece onde a frase começa, atravessa cada palavra, desce de linha e some no fim
  const dot=document.createElement('span');dot.className='tdot';dot.setAttribute('aria-hidden','true');dot.append(document.createElement('i'));
  vis.append(dot);el._dot=dot;
  const TOT=end+DOT_HOLD+T.state,kf=[];
  const at=(ms,p,s,o,easing='linear')=>kf.push({offset:Math.min(1,ms/TOT),transform:`translate(${p[0].toFixed(2)}px,${p[1].toFixed(2)}px) scale(${s})`,opacity:o,easing});
  at(0,S[0],.3,0);at(delay,S[0],.3,0,EZ.standard);at(delay+200,S[0],1,1);
  groups.forEach((g,i)=>{
    const from=i?E[i-1]:S[0];
    at(times[i],from,1,1,TYPE_EZ);
    if(S[i]!==from)at(times[i],S[i],1,1,TYPE_EZ); // linha nova: o cursor vai para o começo dela
    at(times[i]+glide[i],E[i],1,1);
  });
  at(end+DOT_HOLD,E[last],1,1,EZ.exit);at(TOT,E[last],.3,0);
  const a=anim(dot,kf,{duration:TOT,fill:'forwards'});
  const done=()=>{dot.remove();if(el._dot===dot)el._dot=null};a?a.onfinish=done:done();
  return end+60;
}
// um título que já foi digitado volta pronto (ao voltar de tela, por exemplo); só os outros elementos se animam
function typeOnce(el,opts){
  if(el._typed){splitText(el);stopType(el);return 0}
  el._typed=true;return typeIn(el,opts);
}
function fadeIn(el,delay=0){
  if(!el)return;el.getAnimations().forEach(a=>a.cancel());
  if(calm())return anim(el,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'});
  return anim(el,[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:560,delay,easing:EZ.standard,fill:'backwards'});
}
function riseIn(el,delay=0){
  if(!el)return;
  if(calm())return anim(el,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'});
  return anim(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:640,delay,easing:SOFT,fill:'backwards'});
}
function popIn(el,delay=0,from=.4){
  if(calm())return anim(el,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'});
  anim(el,[{opacity:0,transform:`scale(${from})`},{opacity:1,transform:'none'}],{duration:700,delay,easing:SPRING,fill:'backwards'});
}
// toque: afunda já no aperto e volta com a mola ao soltar
stage.addEventListener('pointerdown',e=>{
  let b=e.target.closest('.cta,.acard,.aedit,.hp,.add,.fq button,.days button,.mdays button,.months button,.radio,.time,.acc-btn,.ipill.plus,#skip-areas');
  if(!b||b.getAttribute('aria-disabled')==='true'||calm())return;
  // cartão de área: afunda o cartão junto com o lápis (o .arow inteiro), para os dois se moverem juntos
  if(b.matches('.acard')&&b.parentElement.matches('.arow'))b=b.parentElement;
  b._press?.cancel();
  b._press=anim(b,[{transform:'scale(1)'},{transform:'scale(.95)'}],{duration:T.tap,easing:EZ.standard,fill:'forwards'});
  const up=()=>{removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    const p=b._press;b._press=null;anim(b,[{transform:'scale(.95)'},{transform:'scale(1)'}],{duration:560,easing:SPRING});p?.cancel()};
  addEventListener('pointerup',up);addEventListener('pointercancel',up);
});

/* ---------- energia no símbolo: um pequeno relevo percorre o traço de cada órbita ---------- */
// linhas centrais das três órbitas, medidas no próprio símbolo do Orbit (inicio-simbolo.svg, traço com ~3,7 de espessura)
const ORB=[{cx:52.254,cy:39.219,rx:50.245,ry:16.721,rot:.05},{cx:54.374,cy:39.225,rx:50.198,ry:16.762,rot:44.98},{cx:54.315,cy:39.201,rx:49.658,ry:9.695,rot:-45.01}];
const PULSES=[{o:0,d:2600,p:0},{o:0,d:2600,p:.5},{o:1,d:2900,p:.22},{o:2,d:3100,p:.68}];
// camadas empilhadas formam um inchaço suave, mais largo no centro; a sombra curta dá o volume
const SWELL=[{w:3.8,len:12},{w:4.3,len:7.5},{w:4.75,len:3.8}];
let energyAnims=[];
function buildEnergy(){
  const g=$('#orbits');if(g.childNodes.length)return;
  const ns='http://www.w3.org/2000/svg';
  const defs=document.createElementNS(ns,'defs');
  defs.innerHTML='<filter id="relief" x="-20%" y="-40%" width="140%" height="180%"><feDropShadow dx="0" dy=".7" stdDeviation=".6" flood-color="#000" flood-opacity=".3"/></filter>';
  g.ownerSVGElement.prepend(defs);
  PULSES.forEach(pu=>{
    const o=ORB[pu.o],grp=document.createElementNS(ns,'g');grp.setAttribute('filter','url(#relief)');g.append(grp);
    const mk=(len,w,color,op,shift)=>{const e=document.createElementNS(ns,'ellipse');
      Object.entries({cx:o.cx,cy:o.cy,rx:o.rx,ry:o.ry,pathLength:100,'stroke-dasharray':`${len} ${100-len}`,'stroke-width':w,stroke:color,opacity:op,fill:'none','stroke-linecap':'round',transform:`${shift?'translate(0 -.45) ':''}rotate(${o.rot} ${o.cx} ${o.cy})`}).forEach(([k,v])=>e.setAttribute(k,v));
      grp.append(e);return{e,len}};
    pu.parts=SWELL.map(l=>mk(l.len,l.w,'currentColor',1,false));
  });
}
function startEnergy(){
  buildEnergy();stopEnergy(true);
  const svg=$('.energy');svg.style.opacity=1;
  if(calm()){svg.style.opacity=0;return}
  PULSES.forEach(pu=>pu.parts.forEach(({e,len})=>{
    const off=len/2-pu.p*100; // cada camada fica centrada no mesmo ponto do traço
    energyAnims.push(anim(e,[{strokeDashoffset:off},{strokeDashoffset:off-100}],{duration:pu.d,iterations:Infinity}));
  }));
  anim(svg,[{opacity:0},{opacity:1}],{duration:700,easing:'ease-out'});
}
function stopEnergy(now){
  const svg=$('.energy');
  const end=()=>{energyAnims.forEach(a=>a?.cancel());energyAnims=[];svg.style.opacity=0};
  if(now||calm()||!energyAnims.length)return end();
  const f=anim(svg,[{opacity:1},{opacity:0}],{duration:600,easing:'ease-out'});f?f.onfinish=end:end();
}

/* ---------- navegação ---------- */
const top=$('#top'),cta=$('#cta'),skip=$('#skip'),logo=$('#logo'),pw=$('#pw');
const SCR={w:$('#s-w'),a:$('#s-a'),b:$('#s-b'),c:$('#s-c'),d:$('#s-d'),e:$('#s-e'),f:$('#s-f')};
function chrome(name){
  top.classList.toggle('on',name!=='w'&&name!=='e');
  skip.classList.toggle('off',name==='f');
  cta.classList.toggle('on',name==='w'?st.wstep===5:name!=='f'&&name!=='e');
  cta.classList.toggle('small',name==='w');
  cta.textContent=name==='w'?'Começar agora':'Próximo';
  cta.setAttribute('aria-disabled',String(name==='a'&&!st.sel.size));
  const skipAreas=$('#skip-areas');
  if(skipAreas)skipAreas.hidden=name!=='a'||!!st.sel.size;
  const pwOn=name==='w'||name==='f';
  pw.classList.toggle('off',!pwOn);
  pw.inert=!pwOn;
  if(!pwOn)pw.open=false;
}
let ctaTimer=0;
function hideCta(){clearTimeout(ctaTimer);cta.getAnimations().forEach(a=>a.cancel());cta.style.visibility='hidden'}
function revealCta(delay){
  hideCta();const id=run;
  ctaTimer=setTimeout(()=>{
    if(!alive(id))return;cta.style.visibility='';
    if(calm())anim(cta,[{opacity:0},{opacity:1}],{duration:T.state});
    else anim(cta,[{opacity:0,transform:'translateY(8px) scale(.6)'},{opacity:1,transform:'none'}],{duration:700,easing:SPRING});
  },calm()?0:Math.max(0,delay));
}
async function go(name,{dir=1,keepChips=false}={}){
  const id=++run;const prev=st.cur,from=prev&&SCR[prev];
  hideCta();
  closePop(true);commitEdits();stopOrbit();
  if(prev==='w'&&name!=='w'){stopEnergy();fadeLogo()}
  if(!keepChips){stopWander();if($('#chips').childNodes.length)clearChips()}
  const cont=prev==='b'&&name==='c'&&dir>0;
  if(cont){[$('#hab'),$('#orbit')].forEach(el=>fadeOut(el,dir));await wait(calm()?0:T.state)}
  else if(from&&prev!==name){fadeOut(from,dir);await wait(calm()?0:150)}
  if(!alive(id))return;
  st.cur=name;
  Object.entries(SCR).forEach(([k,el])=>{el.classList.toggle('on',k===name);el.getAnimations().forEach(a=>a.cancel());el.style.opacity=''});
  chrome(name);
  ENTER[name]?.(id,dir,cont);
}
function fadeOut(el,dir){
  if(calm()){el.style.opacity=0;return}
  anim(el,[{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${-18*dir}px)`}],{duration:T.state,easing:EZ.exit,fill:'forwards'});
}
// o símbolo sai só esmaecendo, no lugar em que está (sem voltar ao centro)
function fadeLogo(){
  const done=()=>{if(st.cur!=='w')logo.classList.remove('on')};
  if(calm()){logo.style.opacity=0;return done()}
  const a=anim(logo,[{opacity:1},{opacity:0}],{duration:T.state,easing:EZ.exit,fill:'forwards'});a?a.onfinish=done:done();
}

/* ---------- Welcome ---------- */
const wtext=$('#wtext'),word=$('#word'),mark=$('#mark');
/* Posições do Figma (quadro 402 × 874): o símbolo sozinho no centro (149, 398, 104,55 × 78,53); no lockup
   horizontal ele fica em (68, 399) com 100,37 de largura e o wordmark ao lado; no topo só o símbolo,
   80 × 60 com o topo em 154. MARK_LOCK leva o símbolo do centro ao lockup; LOGO_TOP leva o lockup ao topo
   (origem 0 0), deixando o símbolo centralizado com 80 de largura. */
const MARK_LOCK='translate(-83.091px,-.57px) scale(.96001)';
const LOGO_TOP='translate(106.802px,-164.06px) scale(.79703)';
// 0: símbolo no centro · 1: lockup · 2: só o símbolo no topo
function logoAt(state){
  logo.getAnimations().forEach(a=>a.cancel());mark.getAnimations().forEach(a=>a.cancel());word.getAnimations().forEach(a=>a.cancel());
  logo.style.opacity='';logo.style.transform=state===2?LOGO_TOP:'none';mark.style.transform=state?MARK_LOCK:'none';
  if(state===2)word.style.opacity=0;
  logo.classList.add('on');
}
function setWText(html,top){wtext.getAnimations().forEach(a=>a.cancel());wtext._units=null;wtext.innerHTML=html;wtext.style.top=top+'px'}
/* O wordmark é o SVG oficial, cortado em uma fatia por letra (O, r, b, i, t), nos vãos medidos entre elas.
   As fatias são as unidades do typeChars: a palavra surge letra a letra no mesmo ritmo de antes. */
const WORD_CUTS=[0,58.35,81.55,121.85,131.9,152.537];
function wordUnits(){
  if(word._units)return word._units;
  word._units=WORD_CUTS.slice(0,-1).map((x0,i)=>{
    const u=document.createElement('span');u.className='ch';u.style.left=x0+'px';u.style.width=(WORD_CUTS[i+1]-x0)+'px';
    const img=document.createElement('img');img.src='inicio-wordmark.svg';img.alt='';img.style.left=-x0+'px';
    u.append(img);word.append(u);return u;
  });
  return word._units;
}
function showWord(type,delay=0){
  const units=wordUnits();word.getAnimations().forEach(a=>a.cancel());word.style.opacity=1;
  if(type)return typeChars(word,{delay});
  units.forEach(u=>u.getAnimations().forEach(a=>a.cancel()));return 0;
}
async function wSeq(id,step,again=false){
  st.wstep=step;if(step<5)hideCta();chrome('w');
  if(step===0){
    logoAt(0);word.style.opacity=0;setWText('',430);startEnergy();
    await hold(2300);if(alive(id))wSeq(id,1);
  }else if(step===1){
    // o símbolo abre espaço para o nome: desliza até o lugar do lockup e as letras surgem ao lado
    logoAt(0);
    if(!calm())anim(mark,[{transform:'none'},{transform:MARK_LOCK}],{duration:900,easing:SOFT});
    mark.style.transform=MARK_LOCK;
    const d=showWord(true,calm()?0:380);
    await hold(Math.max(1500,d+700));if(alive(id))wSeq(id,2);
  }else if(step===2){
    if(word.style.opacity!=='1'||!word._units){logoAt(1);showWord(false)}
    stopEnergy();
    // o símbolo sobe para o topo e o nome sai esmaecendo
    if(!calm()){
      anim(logo,[{transform:getComputedStyle(logo).transform},{transform:LOGO_TOP}],{duration:900,easing:SOFT});
      anim(word,[{opacity:1},{opacity:0}],{duration:T.state,easing:EZ.exit});
    }
    logo.style.transform=LOGO_TOP;word.style.opacity=0;
    setWText('Entenda sua rotina <br><span class="w-blue">melhor</span>.',430);
    const d=typeIn(wtext,{delay:calm()?0:650,pace:1.1});
    await hold(d+1300);if(alive(id))wSeq(id,3);
  }else if(step===3){
    logoAt(2);
    await swapOut(wtext);if(!alive(id))return;
    setWText('Controle <span class="w-blue">tarefas</span>, <br><span class="w-red">compromissos</span>, <span class="w-yellow">hábitos</span> <br>&amp; <span class="w-green">fitness</span>.',415);
    const d=typeIn(wtext);
    await hold(d+1700);if(alive(id))wSeq(id,5);
  }else if(step===5){
    logoAt(2);
    if(wtext.textContent.trim())await swapOut(wtext);if(!alive(id))return;
    setWText('Pronto para começar?',427);
    const d=again?(splitText(wtext),0):typeIn(wtext);
    chrome('w');revealCta(d+150);
  }
}
function swapOut(el){
  if(calm()){el.innerHTML='';return Promise.resolve()}
  return new Promise(r=>{const a=anim(el,[{opacity:1,transform:'none',filter:'blur(0)'},{opacity:0,transform:'translateY(-8px)',filter:'blur(2px)'}],{duration:T.state,easing:EZ.exit});
    const done=()=>{el.innerHTML='';r()};a?a.onfinish=done:done()});
}
// tocar durante a abertura adianta a próxima frase
SCR.w.addEventListener('click',()=>{if(st.cur!=='w'||st.wstep>=5)return;const id=++run;wSeq(id,st.wstep===2?3:st.wstep===3?5:st.wstep+1)});

/* ---------- Áreas ---------- */
function areaCard(a){
  const p=palOf(a),on=st.sel.has(a.id);
  return `<div class="arow" data-row="${a.id}" style="${vars(a)}"><button type="button" class="acard${on?' sel':''}" data-area="${a.id}" aria-pressed="${on}" style="${vars(a)}"><span class="ipill" style="background:${p.pill};color:${iconInk(p)}">${icon(p.icon)}</span><span class="lbl">${esc(a.name)}</span></button><button type="button" class="aedit" data-edit-area="${a.id}" aria-label="Editar ${esc(a.name)}">${icon('pencil')}</button></div>`;
}
function renderAreas(){$('#areas').innerHTML=st.areas.map(areaCard).join('')}
$('#areas').addEventListener('click',e=>{
  const ed=e.target.closest('.aedit');if(ed){areaSheet({edit:areaOf(ed.dataset.editArea),from:ed});return}
  const b=e.target.closest('.acard');if(!b)return;
  const id=b.dataset.area,on=!st.sel.has(id);
  on?st.sel.add(id):st.sel.delete(id);
  b.classList.toggle('sel',on);b.setAttribute('aria-pressed',on);
  if(on)habitsFor(id);
  chrome('a');
});
$('#outra').addEventListener('submit',e=>{
  e.preventDefault();const inp=$('#outra-in');
  areaSheet({name:inp.value.trim().replace(/\s+/g,' ').slice(0,28),from:e.submitter||$('#outra .plus')});
});

/* ---------- Hábitos: criar, marcar e editar nomes ---------- */
const editBtn=a=>`<button type="button" class="add edit" data-edit="${a.id}" aria-label="Editar nomes dos hábitos de ${esc(a.name)}">${icon('pencil')}</button>`;
const addBtn=a=>`<button type="button" class="add" data-add="${a.id}" aria-label="Criar hábito em ${esc(a.name)}"></button>`;
function pillsC(a){return habitsFor(a.id).map(h=>`<button type="button" class="hp${h.on?' on':''}" data-h="${h.id}" aria-pressed="${h.on}">${esc(h.name)}</button>`).join('')+`<span class="pbtns">${addBtn(a)}${editBtn(a)}</span>`}
function pillsD(a){return chosen().filter(h=>h.area===a.id).map(h=>`<button type="button" class="hp on" data-h="${h.id}" aria-expanded="false">${esc(h.name)}</button>`).join('')}
function renderC(){
  $('#c-list').innerHTML=orderedSel().map(a=>{const p=palOf(a);return `<div class="sec" data-area="${a.id}" style="${vars(a)}">
    <div class="ah"><span class="ipill">${icon(p.icon)}</span><span class="lbl">${esc(a.name)}</span></div>
    <div class="pills">${pillsC(a)}</div></div>`}).join('')||'<p class="empty">Escolha ao menos uma área para ver sugestões de hábitos.</p>';
}
function renderD(){
  const list=orderedSel().filter(a=>chosen().some(h=>h.area===a.id));
  $('#d-list').innerHTML=list.map(a=>{const p=palOf(a);return `<div class="sec" data-area="${a.id}" style="${vars(a)}">
    <div class="ah"><span class="ipill">${icon(p.icon)}</span><span class="lbl">${esc(a.name)}</span><span class="tools">${editBtn(a)}${addBtn(a)}</span></div>
    <div class="pills">${pillsD(a)}</div></div>`}).join('')||'<p class="empty">Nenhum hábito escolhido. Volte para escolher ou siga em frente.</p>';
}
let measureCtx=null;
function textWidth(s){measureCtx??=document.createElement('canvas').getContext('2d');measureCtx.font='500 11px "Helvetica Neue",Helvetica,Arial,sans-serif';return Math.ceil(measureCtx.measureText(s).width)}
const fieldW=s=>clamp(textWidth(s||'Nome do hábito')+30,70,300);
function newHabitInput(btn,after){
  const area=btn.dataset.add;
  const inp=document.createElement('input');inp.className='hp-in';inp.placeholder='Nome do hábito';inp.maxLength=40;inp.setAttribute('enterkeyhint','done');inp.setAttribute('aria-label','Nome do novo hábito');
  inp.style.width=fieldW('')+'px';inp.addEventListener('input',()=>inp.style.width=fieldW(inp.value)+'px');
  btn.before(inp);popIn(inp,0,.8);inp.focus();
  let done=false;
  const commit=()=>{if(done)return;done=true;const name=inp.value.trim();inp.remove();
    if(!name)return;const h=mkHabit(area,name,true);st.habits.push(h);after(h)};
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit()}if(e.key==='Escape'){inp.value='';commit()}});
  inp.addEventListener('blur',commit);
}
// lápis: os nomes viram campos para corrigir; o lápis vira um visto para concluir (nome apagado remove o hábito)
function toggleEdit(sec){
  const row=$('.pills',sec),btn=$('[data-edit]',sec),add=$('[data-add]',sec),a=areaOf(sec.dataset.area),ctx=sec.closest('#c-list')?'c':'d';
  if(!sec.classList.contains('editing')){
    closePop(true);sec.classList.add('editing');btn.innerHTML=icon('check');btn.setAttribute('aria-label','Concluir edição');add.hidden=true;
    const fields=$$('.hp',row).map(p=>{
      const h=habit(p.dataset.h),i=document.createElement('input');
      i.className='hp-in hp-edit'+(p.classList.contains('on')?' on':'');i.value=h.name;i.dataset.h=h.id;i.maxLength=40;i.setAttribute('aria-label','Nome do hábito');i.setAttribute('enterkeyhint','next');
      i.style.width=fieldW(h.name)+'px';i.addEventListener('input',()=>i.style.width=fieldW(i.value)+'px');
      p.replaceWith(i);popIn(i,0,.9);return i;
    });
    fields.forEach((f,k)=>f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();fields[k+1]?fields[k+1].focus():toggleEdit(sec)}if(e.key==='Escape'){e.preventDefault();f.value=habit(f.dataset.h).name;toggleEdit(sec)}}));
    fields[0]?.focus();
  }else{
    $$('.hp-edit',row).forEach(i=>{const h=habit(i.dataset.h),v=i.value.trim();if(v)h.name=v;else st.habits.splice(st.habits.indexOf(h),1)});
    sec.classList.remove('editing');
    if(ctx==='c'){row.innerHTML=pillsC(a)}
    else if(!chosen().some(h=>h.area===a.id)){sec.remove()}
    else{btn.innerHTML=icon('pencil');btn.setAttribute('aria-label',`Editar nomes dos hábitos de ${a.name}`);add.hidden=false;row.innerHTML=pillsD(a)}
    $$('.hp',row).forEach((p,k)=>popIn(p,k*25,.85));
  }
}
function commitEdits(){$$('.sec.editing').forEach(toggleEdit)}
$('#c-list').addEventListener('click',e=>{
  const ed=e.target.closest('[data-edit]');if(ed)return toggleEdit(ed.closest('.sec'));
  const p=e.target.closest('.hp');
  if(p){const h=habit(p.dataset.h);h.on=!h.on;p.classList.toggle('on',h.on);p.setAttribute('aria-pressed',h.on);return}
  const add=e.target.closest('[data-add]');
  if(add)newHabitInput(add,h=>{add.insertAdjacentHTML('beforebegin',`<button type="button" class="hp on" data-h="${h.id}" aria-pressed="true">${esc(h.name)}</button>`);popIn(add.previousElementSibling,0,.6)});
});

/* ---------- Frequência ---------- */
let pop=null;
const pad=n=>String(n).padStart(2,'0');
function freqSummary(h){
  const t=h.remind?` · lembrete ${h.time}`:'';
  if(h.freq==='weekly')return[...h.days].sort().map(i=>DAYN[i]).join(', ')+t;
  if(h.freq==='monthly'){const ms=h.months.size===12?'todo mês':[...h.months].sort((a,b)=>a-b).map(i=>MES[i]).join(', ');return'dia '+[...h.mdays].sort((a,b)=>a-b).join(', ')+' · '+ms+t}
  return'todo dia'+t;
}
function monthHTML(h){
  const {y,m}=h.cal,first=(new Date(y,m,1).getDay()+6)%7,len=new Date(y,m+1,0).getDate(),on=h.months.has(m);
  const cells=DAYS.map(d=>`<span class="wk" aria-hidden="true">${d}</span>`).join('')+'<span></span>'.repeat(first)+
    Array.from({length:len},(_,i)=>i+1).map(n=>`<button type="button" class="${h.mdays.has(n)?'on':''}" data-mday="${n}" aria-pressed="${h.mdays.has(n)}" aria-label="dia ${n}">${n}</button>`).join('');
  return `<p class="mlabel">Meses</p>
  <div class="months" role="group" aria-label="Meses">${MES.map((x,i)=>`<button type="button" class="${h.months.has(i)?'on':''}" data-month="${i}" aria-pressed="${h.months.has(i)}" aria-label="${MESN[i]}">${x}</button>`).join('')}</div>
  <div class="calh"><button type="button" data-cal="-1" aria-label="Mês anterior">${icon('chevron-left')}</button><span>${MESN[m]} de ${y}</span><button type="button" data-cal="1" aria-label="Próximo mês">${icon('chevron-right')}</button></div>
  <div class="mdays${on?'':' off'}" role="group" aria-label="Dias de ${MESN[m]}">${cells}</div>${on?'':'<p class="mnote">Este mês não está entre os meses escolhidos.</p>'}`;
}
/* ---------- Horário: caixas fixas e régua num pop-up ----------
   No cartão o horário fica como no Figma: 09 : 30 em duas caixas. Tocar nelas abre, logo abaixo, um
   pop-up com a régua. Arraste a régua sob a marca do centro e a hora corre junto nas caixas (os dígitos
   rolam); solte com impulso e ela desliza e assenta no passo de 5 minutos mais próximo, numa só mola.
   Perto da marca os traços ficam altos e escuros e somem para as bordas, como a face de uma roda. Tocar
   num ponto da régua leva até ele; as setas do teclado andam 5 minutos e PageUp/PageDown, uma hora.
   Tocar fora, Esc ou Enter fecham o pop-up. */
const DAY=1440,STEP=5,PXM=2; // 2 px por minuto
const toMin=t=>{const [a,b]=t.split(':').map(Number);return a*60+b};
const wrapM=m=>((m%DAY)+DAY)%DAY;
const fmtM=m=>{const t=wrapM(Math.round(m/STEP)*STEP);return pad(Math.floor(t/60))+':'+pad(t%60)};
const DG=24; // altura de cada dígito, a mesma da caixa
const digitsHTML=s=>[...s].map(d=>`<span class="rc"><span class="rs" style="transform:translateY(${-d*DG}px)">${[...'0123456789'].map(n=>`<span>${n}</span>`).join('')}</span></span>`).join('');
const timeLabel=t=>`Horário: ${t}. Toque para alterar`;
function initScrub(ruler,h,btn){
  const W=ruler.clientWidth||304,HALF=W/2,cols=$$('.rs',btn);
  const ticks=[],labels=[];
  for(let i=0;i<Math.ceil(W/(PXM*STEP))+4;i++){const t=document.createElement('i');t.className='tk';ruler.append(t);ticks.push(t)}
  for(let i=0;i<4;i++){const l=document.createElement('b');l.className='hl';ruler.append(l);labels.push(l)}
  const p={x:toMin(h.time),v:0,to:toMin(h.time)};let raf=0,shown='';
  const draw=()=>{
    const x=p.x,span=HALF/PXM+STEP;let k=0,j=0;
    for(let m=Math.ceil((x-span)/STEP)*STEP;m<=x+span&&k<ticks.length;m+=STEP){
      const dx=(m-x)*PXM,f=clamp(1-(dx/HALF)**2,0,1),w=wrapM(m),el=ticks[k++];
      el.dataset.k=w%60===0?'h':w%15===0?'q':'f';el.hidden=false;
      el.style.transform=`translateX(${dx.toFixed(2)}px) scaleY(${(.55+.45*f).toFixed(3)})`;el.style.opacity=(.18+.82*f).toFixed(3);
      if(w%60===0&&j<labels.length){const l=labels[j++];l.hidden=false;l.textContent=Math.floor(w/60)+'h';
        l.style.transform=`translateX(${dx.toFixed(2)}px) translateX(-50%)`;l.style.opacity=(.15+.85*f).toFixed(3)}
    }
    for(;k<ticks.length;k++)ticks[k].hidden=true;for(;j<labels.length;j++)labels[j].hidden=true;
    const s=fmtM(x);
    if(s!==shown){shown=s;[...s.replace(':','')].forEach((d,i)=>cols[i]&&(cols[i].style.transform=`translateY(${-d*DG}px)`));
      ruler.setAttribute('aria-valuenow',toMin(s));ruler.setAttribute('aria-valuetext',s)}
  };
  // a hora escolhida é decidida assim que a régua é solta (ou ao usar o teclado)
  const commit=()=>{const s=fmtM(p.to);h.time=s;btn.setAttribute('aria-label',timeLabel(s))};
  const run=()=>{
    if(raf)return;let prev=0;
    const tick=t=>{
      if(!ruler.isConnected){raf=0;return}
      const dt=prev?clamp((t-prev)/16.67,0,2.5):1;prev=t;
      // quase crítica: desliza, assenta com um leve ceder e não volta nem se arrasta no fim
      p.v+=((p.to-p.x)*.022-p.v*.26)*dt;p.x+=p.v*dt;
      if(Math.abs(p.to-p.x)<.01&&Math.abs(p.v)<.01){p.x=p.to;p.v=0;draw();raf=0;return}
      draw();raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  };
  const goTo=(to,v=p.v)=>{p.to=to;p.v=v;commit();if(calm()){cancelAnimationFrame(raf);raf=0;p.x=to;p.v=0;draw();return}run()};
  let g=null;
  ruler.addEventListener('pointerdown',e=>{
    if(e.button>0)return;try{ruler.setPointerCapture(e.pointerId)}catch{}
    cancelAnimationFrame(raf);raf=0;p.v=0;
    g={x:e.clientX,x0:e.clientX,t:performance.now(),v:0,k:ruler.getBoundingClientRect().width/ruler.offsetWidth||1,moved:false};
  });
  ruler.addEventListener('pointermove',e=>{
    if(!g)return;const now=performance.now();
    const dm=-(e.clientX-g.x)/g.k/PXM,dt=Math.max(1,now-g.t)/16.67; // para a esquerda é mais tarde
    if(Math.abs(e.clientX-g.x0)>4)g.moved=true;
    g.v=g.v*.5+(dm/dt)*.5;g.x=e.clientX;g.t=now;p.x+=dm;p.to=p.x;draw();
  });
  const up=e=>{
    if(!g)return;const G=g;g=null;try{ruler.releasePointerCapture(e.pointerId)}catch{}
    if(!G.moved&&e.type==='pointerup'){const r=ruler.getBoundingClientRect();return goTo(Math.round((p.x+(e.clientX-r.left-r.width/2)/G.k/PXM)/STEP)*STEP,0)}
    // mão que parou antes de soltar não lança nada; o lançamento tem limite (horas, nunca dias)
    const v=e.type!=='pointerup'||performance.now()-G.t>80?0:clamp(G.v,-10,10);
    goTo(Math.round((p.x+v*16)/STEP)*STEP,v*.6);
  };
  ruler.addEventListener('pointerup',up);ruler.addEventListener('pointercancel',up);
  ruler.addEventListener('keydown',e=>{
    const d={ArrowRight:STEP,ArrowUp:STEP,ArrowLeft:-STEP,ArrowDown:-STEP,PageUp:60,PageDown:-60}[e.key];
    if(!d)return;e.preventDefault();goTo(Math.round(p.to/STEP)*STEP+d,0);
  });
  // deslizar de lado no trackpad também move a régua (só de lado, para não prender a rolagem)
  let idle=0;
  ruler.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();
    cancelAnimationFrame(raf);raf=0;p.x+=e.deltaX/PXM;p.to=p.x;draw();
    clearTimeout(idle);idle=setTimeout(()=>goTo(Math.round(p.x/STEP)*STEP,0),120);
  },{passive:false});
  draw();
}
// o pop-up da régua nasce das caixas do horário, com a mesma entrada e saída do cartão da frequência
let tpop=null;
function openTime(btn){
  if(tpop){closeTime(false,true);return}
  const el=document.createElement('div');el.className='tpop';el.setAttribute('role','dialog');el.setAttribute('aria-label','Alterar horário');
  el.innerHTML=`<div class="ruler" role="slider" tabindex="0" aria-label="Horário" aria-valuemin="0" aria-valuemax="1435" aria-valuenow="${toMin(pop.h.time)}" aria-valuetext="${pop.h.time}"><span class="rmark" aria-hidden="true"></span></div>`;
  el.style.top=(btn.offsetTop+btn.offsetHeight+8)+'px';
  el.style.setProperty('--ox',(btn.offsetLeft-15+btn.offsetWidth/2)+'px');
  pop.el.append(el);
  const ruler=$('.ruler',el);initScrub(ruler,pop.h,btn);
  btn.classList.add('open');btn.setAttribute('aria-expanded','true');
  tpop={el,btn};
  if(!calm())anim(el,[{opacity:0,transform:'translateY(-6px) scale(.94)'},{opacity:1,transform:'none'}],{duration:560,easing:SPRING});
  else anim(el,[{opacity:0},{opacity:1}],{duration:T.tap});
  ruler.focus({preventScroll:true});
  fitPop();
}
function closeTime(now,focus){
  if(!tpop)return;const {el,btn}=tpop;tpop=null;
  btn.classList.remove('open');btn.setAttribute('aria-expanded','false');
  if(focus)btn.focus({preventScroll:true});
  if(now||calm())return el.remove();
  const a=anim(el,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(.97)'}],{duration:T.collapse,easing:EZ.exit});a?a.onfinish=()=>el.remove():el.remove();
}
function popHTML(h){
  const [hh,mm]=h.time.split(':');
  const days=h.freq==='weekly'?`<div class="days" role="group" aria-label="Dias da semana">${DAYS.map((d,i)=>`<button type="button" class="${h.days.has(i)?'on':''}" data-day="${i}" aria-pressed="${h.days.has(i)}" aria-label="${DAYN[i]}">${d}</button>`).join('')}</div>`:'';
  return `<h3>Frequência</h3>
  <div class="fq" role="radiogroup" aria-label="Frequência">${[['daily','Diariamente'],['weekly','Semanalmente'],['monthly','Mensalmente']].map(([v,l])=>`<button type="button" role="radio" class="${h.freq===v?'on':''}" data-freq="${v}" aria-checked="${h.freq===v}">${l}</button>`).join('')}</div>
  ${days}${h.freq==='monthly'?monthHTML(h):''}
  <div class="prow">
    <div><h4>Horário</h4><button type="button" class="time" data-time aria-haspopup="dialog" aria-expanded="false" aria-label="${timeLabel(h.time)}"><span class="tbox"><span class="dg" aria-hidden="true">${digitsHTML(hh)}</span></span><span class="colon" aria-hidden="true">:</span><span class="tbox"><span class="dg" aria-hidden="true">${digitsHTML(mm)}</span></span></button></div>
    <div><h4>Adicionar Lembrete?</h4><div class="radios" role="radiogroup" aria-label="Adicionar lembrete"><button type="button" class="radio" role="radio" data-rem="1" aria-checked="${h.remind}"><i></i>Sim</button><button type="button" class="radio" role="radio" data-rem="0" aria-checked="${!h.remind}"><i></i>Não</button></div></div>
  </div>`;
}
function openPop(pill){
  const h=habit(pill.dataset.h);
  if(pop&&pop.h===h){closePop();return}
  closePop(true);
  const sec=pill.closest('.sec'),list=$('#d-list');
  const el=document.createElement('div');el.className='pop';el.setAttribute('role','dialog');el.setAttribute('aria-label','Frequência de '+h.name);
  el.style.cssText=sec.getAttribute('style');el.innerHTML=popHTML(h);
  el.style.top=(pill.offsetTop+pill.offsetHeight+6)+'px';
  el.style.setProperty('--ox',(pill.offsetLeft-34+pill.offsetWidth/2)+'px');
  list.append(el);pill.classList.add('open');pill.setAttribute('aria-expanded','true');
  pop={el,h,pill};
  if(!calm())anim(el,[{opacity:0,transform:'translateY(-6px) scale(.94)'},{opacity:1,transform:'none'}],{duration:560,easing:SPRING});
  else anim(el,[{opacity:0},{opacity:1}],{duration:T.tap});
  fitPop();
}
function fitPop(){
  if(!pop)return;const list=$('#d-list'),sc=$('#d-scroll');
  const bottom=pop.el.offsetTop+Math.max(pop.el.offsetHeight,tpop?tpop.el.offsetTop+tpop.el.offsetHeight:0)+24;
  list.style.minHeight=bottom+'px';
  const need=bottom-sc.clientHeight;
  if(need>sc.scrollTop)sc.scrollTo({top:need,behavior:calm()?'auto':'smooth'});
}
function closePop(now){
  if(!pop)return;const {el,pill}=pop;pop=null;tpop=null;
  pill.classList.remove('open');pill.setAttribute('aria-expanded','false');
  $('#d-list').style.minHeight='';
  if(now||calm())return el.remove();
  const a=anim(el,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(.97)'}],{duration:T.collapse,easing:EZ.exit});a?a.onfinish=()=>el.remove():el.remove();
}
function refreshPop(){if(!pop)return;tpop=null;pop.el.innerHTML=popHTML(pop.h);fitPop()}
function toggleIn(set,v,t,keepOne=true){set.has(v)?(!keepOne||set.size>1)&&set.delete(v):set.add(v);t.classList.toggle('on',set.has(v));t.setAttribute('aria-pressed',set.has(v))}
$('#d-list').addEventListener('click',e=>{
  const ed=e.target.closest('[data-edit]');if(ed)return toggleEdit(ed.closest('.sec'));
  const pill=e.target.closest('.hp');if(pill)return openPop(pill);
  const add=e.target.closest('.tools [data-add]');
  if(add){closePop(true);const sec=add.closest('.sec'),row=$('.pills',sec);
    const holder=document.createElement('span');holder.dataset.add=add.dataset.add;holder.hidden=true;row.append(holder);
    newHabitInput(holder,h=>{row.insertAdjacentHTML('beforeend',`<button type="button" class="hp on" data-h="${h.id}" aria-expanded="false">${esc(h.name)}</button>`);const p=row.lastElementChild;popIn(p,0,.6);setTimeout(()=>openPop(p),calm()?0:260)});
    $('.hp-in',row)?.addEventListener('blur',()=>holder.remove(),{once:true});return}
  if(!pop||!pop.el.contains(e.target))return;
  const tb=e.target.closest('[data-time]');if(tb)return openTime(tb);
  if(e.target.closest('.tpop'))return;
  const h=pop.h,t=e.target.closest('button');if(!t)return;
  if(t.dataset.freq){h.freq=t.dataset.freq;refreshPop()}
  else if(t.dataset.day!=null)toggleIn(h.days,+t.dataset.day,t);
  else if(t.dataset.mday!=null)toggleIn(h.mdays,+t.dataset.mday,t);
  else if(t.dataset.month!=null){toggleIn(h.months,+t.dataset.month,t);if(+t.dataset.month===h.cal.m)refreshPop()}
  else if(t.dataset.cal){const d=new Date(h.cal.y,h.cal.m+ +t.dataset.cal,1);h.cal={y:d.getFullYear(),m:d.getMonth()};refreshPop()}
  else if(t.dataset.rem!=null){h.remind=t.dataset.rem==='1';$$('.radio',pop.el).forEach(r=>r.setAttribute('aria-checked',String((r.dataset.rem==='1')===h.remind)))}
});
document.addEventListener('pointerdown',e=>{
  if(tpop&&!tpop.el.contains(e.target)&&!tpop.btn.contains(e.target))closeTime();
  if(pop&&!pop.el.contains(e.target)&&!e.target.closest('.hp'))closePop();
});
document.addEventListener('keydown',e=>{
  if(tpop&&(e.key==='Escape'||e.key==='Enter'&&tpop.el.contains(e.target))){e.preventDefault();closeTime(false,true);return}
  if(e.key==='Escape'&&pop){const p=pop.pill;closePop();p.focus()}});

/* ---------- Consistência: "hábitos?" salta e as áreas explodem e passam a orbitar ---------- */
const CHIP_KEYS=['estudo','vida','fin','casa','trab','saude','lazer'];
const ORBIT_KEYS=['casa','estudo','fin','saude','vida','trab','lazer'];
const E_POS={estudo:[135,213,8],saude:[228.5,236.5,-8],casa:[72.5,286,-10],lazer:[297.5,294.5,8],trab:[81.5,414,-15],vida:[175,434,-11],fin:[279.5,392.5,5]};
// espalhados nos espaços livres da tela da conta: entre o título e o cartão, e abaixo do cartão
const F_POS={estudo:[34,178,-8],saude:[300,170,7],vida:[158,226,-5],fin:[318,240,6],casa:[48,250,9],trab:[74,712,-7],lazer:[284,748,8]};
const chipHTML=k=>{const p=PAL[k];return `<div class="chip" style="--bg-c:${p.pill};--ink-c:${iconInk(p)}">${icon(p.icon)}</div>`};
const ORBIT={rx:106,ry:84,period:22000};
let orbitRAF=0;
function stopOrbit(){cancelAnimationFrame(orbitRAF);orbitRAF=0}
function enterB(id){
  const orbit=$('#orbit');stopOrbit();orbit.innerHTML='';orbit.getAnimations().forEach(a=>a.cancel());
  const hab=$('#hab');hab.getAnimations().forEach(a=>a.cancel());hab.style.opacity=0;
  const d=typeOnce($('.ttl',SCR.b),{pace:.9}),habAt=calm()?0:(d?d+700:350);
  setTimeout(()=>{
    if(!alive(id))return;hab.style.opacity='';
    if(calm())anim(hab,[{opacity:0},{opacity:1}],{duration:T.state});
    // salta para fora da tela: cresce além do tamanho e assenta com a mola
    else anim(hab,[{opacity:0,transform:'scale(0)'},{opacity:1,offset:.12},{opacity:1,transform:'none'}],{duration:620,easing:POP});
    setTimeout(()=>{if(alive(id))burst(orbit)},calm()?0:140);
  },habAt);
  revealCta(habAt+140+700+1150+6*45);
}
function burst(orbit){
  stopOrbit();orbit.innerHTML='';
  const n=ORBIT_KEYS.length,{rx,ry,period}=ORBIT,base=i=>-Math.PI/2+i*2*Math.PI/n;
  const els=ORBIT_KEYS.map(k=>{const a=document.createElement('div');a.className='arm';a.innerHTML=chipHTML(k);orbit.append(a);return a});
  if(calm()){els.forEach((el,i)=>{el.style.transform=`translate(${Math.cos(base(i))*rx}px,${Math.sin(base(i))*ry}px)`;anim(el,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'})});return}
  // cada ícone é lançado para um ponto distante da tela, na direção da sua órbita
  const far=els.map((_,i)=>{const a=base(i)+.32;return[clamp(Math.cos(a)*rx*1.6,-162,162),clamp(Math.sin(a)*ry*2.1,-132,300)]});
  const P1=700,P2=1150,STG=45,t0=performance.now(),w=2*Math.PI/period;
  const frame=now=>{
    if(st.cur!=='b'||!orbit.isConnected){orbitRAF=0;return}
    const t=now-t0;
    els.forEach((el,i)=>{
      const ti=t-i*STG,ang=base(i)+w*Math.max(0,t-P1),ox=Math.cos(ang)*rx,oy=Math.sin(ang)*ry;
      let x=0,y=0,s=.25,o=0;
      if(ti>0&&ti<P1){const p=ti/P1,k=springAt(p);x=far[i][0]*k;y=far[i][1]*k;s=.25+.75*Math.min(1,p*2.4);o=Math.min(1,p*5)}
      else if(ti>=P1&&ti<P1+P2){const q=easeInOut((ti-P1)/P2);x=far[i][0]+(ox-far[i][0])*q;y=far[i][1]+(oy-far[i][1])*q;s=1;o=1}
      else if(ti>=P1+P2){x=ox;y=oy;s=1;o=1}
      el.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${s.toFixed(3)})`;el.style.opacity=o;
    });
    orbitRAF=requestAnimationFrame(frame);
  };
  orbitRAF=requestAnimationFrame(frame);
}

/* ---------- Perfeito: carregando a próxima tela ---------- */
function clearChips(){
  const c=$('#chips');if(calm()||!c.childNodes.length){c.innerHTML='';return}
  c.dataset.clearing='1';
  const a=anim(c,[{opacity:1},{opacity:0}],{duration:T.state});a?a.onfinish=()=>{c.innerHTML='';c.style.opacity='';delete c.dataset.clearing}:(c.innerHTML='',delete c.dataset.clearing);
}
// ordem do "carregamento": em volta do texto, no sentido horário a partir do topo
const LOAD_ORDER=['estudo','saude','lazer','fin','vida','trab','casa'];
function popChip(el,delay){
  if(calm())return anim(el,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'});
  anim(el,[{opacity:0,transform:'scale(0) rotate(-14deg)'},{opacity:1,offset:.15},{opacity:1,transform:'none'}],{duration:560,delay,easing:POP,fill:'backwards'});
}
function placeChips(pos,{bob=false,popAt=null,step=0,order=CHIP_KEYS}={}){
  const c=$('#chips');c.getAnimations().forEach(a=>a.cancel());c.innerHTML='';c.style.opacity='';delete c.dataset.clearing;
  CHIP_KEYS.forEach((k,i)=>{
    const [x,y,r=0]=pos[k];
    const w=document.createElement('div');w.className='pos';w.dataset.k=k;w.style.cssText=`position:absolute;left:0;top:0;transform:translate(${x}px,${y}px) rotate(${r}deg)`;
    w.innerHTML=chipHTML(k);c.append(w);
    const chip=w.firstElementChild;
    if(bob&&!calm()){chip.classList.add('bob','drift'+(i%3));chip.style.setProperty('--d',(5.2+((i*.61)%2.4)).toFixed(2)+'s');chip.style.setProperty('--dl',(-i*.9).toFixed(2)+'s')}
    if(popAt!=null)popChip(chip,popAt+order.indexOf(k)*step);
  });
}
function enterE(id){
  const per=$('.perfect',SCR.e),sub=$('.sub',SCR.e);
  [per,sub].forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
  const d1=typeOnce($('#e1'));
  const d2=d1?typeOnce($('#e2'),{delay:d1+400,pace:.9}):typeOnce($('#e2'));
  // os ícones aparecem um a um, como uma barra de carregamento; depois o texto de apoio
  const STEP=calm()?0:95,tChips=d2+120;
  placeChips(E_POS,{bob:true,popAt:calm()?0:tChips,step:STEP,order:LOAD_ORDER});
  const tSub=calm()?0:tChips+CHIP_KEYS.length*STEP+350;
  fadeIn(sub,tSub);
  // tempo para ler o texto de apoio antes de seguir
  setTimeout(()=>{if(alive(id)&&st.cur==='e')organize()},calm()?2600:tSub+4600);
}
// Perfeito → Conta: o texto sai e a tela da conta entra na hora; os ícones não "voam para o lugar",
// eles só continuam flutuando, agora ao redor do cartão do e-mail (veja wander)
function organize(){
  if(st.cur!=='e'||organize.busy)return;organize.busy=true;const id=++run;
  [$('.perfect',SCR.e),$('.sub',SCR.e)].forEach(el=>{el.getAnimations().forEach(a=>a.cancel());anim(el,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px)'}],{duration:T.state,easing:EZ.exit,fill:'forwards'})});
  // se ainda havia ícone por aparecer, ele termina de aparecer já flutuando
  $$('#chips .chip').forEach(c=>c.getAnimations().forEach(a=>{if(!(window.CSSAnimation&&a instanceof CSSAnimation))a.finish()}));
  wander();
  setTimeout(()=>{organize.busy=false;if(alive(id))go('f',{keepChips:true})},calm()?0:120);
}
let wanderRAF=0;
function stopWander(){cancelAnimationFrame(wanderRAF);wanderRAF=0}
function chipState(w){
  const cs=getComputedStyle(w.firstElementChild);
  const m=w.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*rotate\(([-\d.]+)deg\)(?:\s*scale\(([-\d.]+)\))?/)||[0,0,0,0];
  const tr=(cs.translate&&cs.translate!=='none'?cs.translate:'0px 0px').split(' ').map(parseFloat);
  const ro=cs.rotate&&cs.rotate!=='none'?parseFloat(cs.rotate):0;
  return{x:+m[1]+(tr[0]||0),y:+m[2]+(tr[1]||0),r:+m[3]+ro,k:+(m[4]||1)};
}
// Conta: os ícones flutuam ao redor do cartão do e-mail, sem passar por cima dele. Seguem um contorno
// afastado do cartão: devagar acima e abaixo dele, onde sobem e descem livres, e mais depressa pelos
// lados. O limite é a tela de verdade: o cartão tem 300 de largura para sobrar ao lado dele uma faixa
// de 51 onde o ícone (41) passa inteiro, sem ser cortado pela borda nem encostar no cartão. Todos têm
// sempre o mesmo tamanho. Cada um começa de onde já está, sem "voar para o lugar".
function makeRing(){
  const lift=VIEW.cut*.31,ex=(VIEW.w-402)/2;            // a camada dos ícones sobe junto com o conteúdo
  const L=-ex,Rr=402+ex,visBottom=874-VIEW.cut+lift;    // bordas da tela, no plano dos ícones
  // o cartão (Figma: 53,7–348,3 × 371–652) sobe mais um quarto do que falta de altura, para ficar centrado entre o título e o fim da tela
  const cx=201,cy=511.5-VIEW.cut*.25,card={l:53.7,r:348.3},ay=168,rc=24,RAMP=110;
  const room=Math.min(card.l-L,Rr-card.r),K=clamp((room-8)/41,.6,1); // um só tamanho; 1 em todo iPhone
  const ax=Math.min(cx-(L+card.l)/2,(card.r+Rr)/2-cx,196);
  const dTop=clamp(cy-ay-14-176,0,172),dBot=clamp(visBottom-24-(cy+ay),0,165); // quanto sobe acima / desce abaixo do cartão
  const hx=ax-rc,hy=ay-rc,arc=Math.PI*rc/2,q=Math.PI/2;
  // nas faixas de cima e de baixo o ícone ganha liberdade aos poucos (b vai de 0 a 1 longe das quinas)
  const ramp=(u,len)=>{const a=clamp(Math.min(u,len-u)/RAMP,0,1);return a*a*(3-2*a)};
  const corner=(ox,oy,a0)=>u=>{const a=a0+u*q;return[ox+rc*Math.cos(a),oy+rc*Math.sin(a),0,0]};
  // cada trecho devolve [x, y, lado, b]: lado -1 acima do cartão, 1 abaixo; b é a liberdade de subir/descer
  const segs=[
    {len:2*hx,f:u=>[cx-hx+2*hx*u,cy-ay,-1,ramp(u*2*hx,2*hx)]},{len:arc,f:corner(cx+hx,cy-hy,-q)},
    {len:2*hy,f:u=>[cx+ax,cy-hy+2*hy*u,0,0]},{len:arc,f:corner(cx+hx,cy+hy,0)},
    {len:2*hx,f:u=>[cx+hx-2*hx*u,cy+ay,1,ramp(u*2*hx,2*hx)]},{len:arc,f:corner(cx-hx,cy+hy,q)},
    {len:2*hy,f:u=>[cx-ax,cy+hy-2*hy*u,0,0]},{len:arc,f:corner(cx-hx,cy-hy,2*q)}];
  const P=segs.reduce((n,g)=>n+g.len,0);
  const point=s=>{s=((s%P)+P)%P;for(const g of segs){if(s<=g.len)return g.f(s/g.len);s-=g.len}return segs[0].f(0)};
  // tabela tempo × posição no contorno: velocidade 1,8 nos lados e 0,45 no meio das faixas
  const ds=2,S=[0],TT=[0];
  for(let s=ds;s<=P+1e-6;s+=ds){const b=point(s-ds/2)[3];TT.push(TT.at(-1)+ds/(1.8-1.35*b));S.push(s)}
  const LOOP=TT.at(-1);
  const sAt=tau=>{tau=((tau%LOOP)+LOOP)%LOOP;let lo=0,hi=TT.length-1;while(hi-lo>1){const m=(lo+hi)>>1;TT[m]<=tau?lo=m:hi=m}return S[lo]+(S[hi]-S[lo])*(tau-TT[lo])/(TT[hi]-TT[lo])};
  // ponto do contorno mais perto de onde o ícone está, em "tempo" do contorno
  const nearest=(x,y)=>{let best=0,bd=Infinity;for(let k=0;k<S.length;k+=2){const [px,py]=point(S[k]),d=(px-x)**2+(py-y)**2;if(d<bd){bd=d;best=k}}return TT[best]};
  return{point,LOOP,sAt,nearest,K,dTop,dBot,visBottom};
}
function wander(){
  stopWander();
  const ws=$$('#chips .pos');if(!ws.length)return;
  const R=makeRing();
  if(calm()){ws.forEach(w=>{const [x,y,r=0]=F_POS[w.dataset.k];w.style.transform=`translate(${x}px,${Math.min(y,R.visBottom-38)}px) rotate(${r}deg)${R.K<1?` scale(${R.K})`:''}`});return}
  const start=ws.map(chipState),N=ws.length,BL=1600,PERIOD=52000,rate=R.LOOP/PERIOD,t0=performance.now();
  ws.forEach(w=>w.firstElementChild.classList.remove('bob','soft','wide','drift0','drift1','drift2'));
  // espaçados por igual no contorno, na ordem em que já estão, e o mais perto possível de onde estão
  const near=start.map(p=>R.nearest(p.x+20.5*p.k,p.y+14*p.k)),order=[...near.keys()].sort((a,b)=>near[a]-near[b]),gap=R.LOOP/N;
  let sx=0,sy=0;order.forEach((i,k)=>{const a=2*Math.PI*(near[i]-k*gap)/R.LOOP;sx+=Math.cos(a);sy+=Math.sin(a)});
  const base=Math.atan2(sy,sx)/(2*Math.PI)*R.LOOP,tau=[];order.forEach((i,k)=>tau[i]=base+k*gap);
  const paths=ws.map((_,i)=>({tau:tau[i],wd:2*Math.PI/(14000+i*1700),pd:i*2.1,wx:2*Math.PI/(9000+i*1300),px:i*1.3,wr:2*Math.PI/(7000+i*900),pr:i}));
  // o contorno descreve o centro do ícone; o .pos guarda o canto de cima à esquerda (ícone de 41 × 28)
  const at=(p,t)=>{
    const [x0,y0,side,b]=R.point(R.sAt(p.tau+t*rate)),k=R.K;
    const d=(side<0?R.dTop:R.dBot)*(.5-.5*Math.cos(p.wd*t+p.pd));
    return{x:x0-20.5*k+14*Math.sin(p.wx*t+p.px)*b,y:y0-14*k+side*d*b,r:9*Math.sin(p.wr*t+p.pr)*(.2+.8*b),k};
  };
  const frame=now=>{
    if(st.cur!=='e'&&st.cur!=='f'){wanderRAF=0;return}
    const t=now-t0;
    ws.forEach((w,i)=>{
      const a=at(paths[i],t);let {x,y,r,k}=a;
      if(t<BL){const q=easeInOut(t/BL),s0=start[i];x=s0.x+(a.x-s0.x)*q;y=s0.y+(a.y-s0.y)*q;r=s0.r+(a.r-s0.r)*q;k=s0.k+(a.k-s0.k)*q}
      w.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${k.toFixed(3)})`;
    });
    wanderRAF=requestAnimationFrame(frame);
  };
  wanderRAF=requestAnimationFrame(frame);
}
function enterF(){
  // o cartão do e-mail entra junto, enquanto os ícones flutuam
  if($$('#chips .pos').length!==CHIP_KEYS.length||$('#chips').dataset.clearing){placeChips(F_POS,{popAt:0,step:calm()?0:60});wander()}
  else if(!wanderRAF)wander();
  const d=typeOnce($('.ttl',SCR.f),{pace:.85});
  const acc=$('#account');
  if(calm())anim(acc,[{opacity:0},{opacity:1}],{duration:T.state,fill:'backwards'});
  else anim(acc,[{opacity:0,transform:'translateY(36px) scale(.97)'},{opacity:1,transform:'none'}],{duration:900,delay:Math.min(d,300),easing:SOFT,fill:'backwards'});
  $('#again').classList.toggle('on',step==='code');
}

/* ---------- entrada de cada tela: título digitado, subtítulo num único movimento ---------- */
function enterStd(scr,cont=false){
  const ttl=$('.ttl',scr);
  if(cont){
    splitText(ttl);stopType(ttl);ttl._typed=true;
    const from=parseFloat($('.ttl',SCR.b).style.top)-parseFloat(ttl.style.top);
    if(!calm())anim(ttl,[{transform:`translateY(${from}px)`},{transform:'none'}],{duration:760,easing:SOFT});
    fadeIn($('.sub',scr),calm()?0:520);
    return calm()?0:520;
  }
  const d=typeOnce(ttl,{pace:.85});
  fadeIn($('.sub',scr),d+120);
  return d;
}
const ENTER={
  w:(id,dir)=>{if(dir<0){st.wstep=5;wtext.innerHTML='';stopEnergy(true);logoAt(2);if(!calm())anim(logo,[{opacity:0},{opacity:1}],{duration:T.state});wSeq(id,5,true)}else wSeq(id,st.wstep||0)},
  a:()=>{renderAreas();const d=enterStd(SCR.a),els=[...$$('#areas .arow'),$('#outra-l'),$('#outra'),$('#skip-areas')];els.forEach((c,i)=>riseIn(c,(calm()?0:d+300)+i*60));revealCta(d+300+els.length*60+450)},
  b:id=>enterB(id),
  c:(id,dir,cont)=>{renderC();const d=enterStd(SCR.c,cont),secs=$$('#c-list .sec');secs.forEach((s,i)=>riseIn(s,(calm()?0:d+300)+i*90));revealCta(d+300+secs.length*90+450)},
  d:()=>{renderD();const d=enterStd(SCR.d),secs=$$('#d-list .sec');secs.forEach((s,i)=>riseIn(s,(calm()?0:d+300)+i*90));revealCta(d+300+secs.length*90+450)},
  e:id=>enterE(id),
  f:()=>enterF()
};

/* ---------- botões ---------- */
cta.addEventListener('click',()=>{
  if(cta.getAttribute('aria-disabled')==='true'){
    if(!calm())$$('#areas .arow').forEach((c,i)=>anim(c,[{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],{duration:360,delay:i*30,easing:EZ.standard}));
    return;
  }
  const c=st.cur;
  if(c==='w')go('a');
  else if(c==='a')go('b');
  else if(c==='b')go('c');
  else if(c==='c'){commitEdits();go(chosen().length?'d':'e')}
  else if(c==='d')go('e');
  else if(c==='e')organize();
});
$('#back').addEventListener('click',()=>{
  const c=st.cur,back=chosen().length?'d':st.sel.size?'c':'a',to={a:'w',b:'a',c:'b',d:'c',e:back,f:back}[c];
  if(to)go(to,{dir:-1});
});
skip.addEventListener('click',()=>go('f'));
$('#skip-areas').addEventListener('click',()=>{
  // sem área escolhida, pula hábitos e abre a conta; o app usa a categoria padrão Geral
  if(!st.sel.size)go('f');
});

/* ---------- conta ----------
   Na prévia nada é enviado. No app, o pedido do link vai para a página do Compasso (que fala com o
   Supabase). As escolhas ficam guardadas neste aparelho e viram categorias e hábitos depois do login,
   só se a conta ainda não tiver hábitos. */
const KEEP='orbit:inicio:escolhas',DONE='orbit:inicio:feito';
const store=(k,v)=>{try{if(v==null){localStorage.removeItem(k);if(typeof k==='string'&&k.indexOf('orbit:')===0)localStorage.removeItem('compasso:'+k.slice(6))}else localStorage.setItem(k,v)}catch{}};
const escolhas=()=>({v:2,areas:orderedSel().map(a=>({nome:a.name,cor:palOf(a).area,icone:palOf(a).icon,pal:a.pal})),
  habitos:chosen().map(h=>{const a=areaOf(h.area);return{nome:h.name,area:a.name,pal:a.pal,cor:palOf(a).area,icone:palOf(a).icon,freq:h.freq,
  dias:[...h.days].sort((x,y)=>x-y),diasMes:[...h.mdays].sort((x,y)=>x-y),meses:[...h.months].sort((x,y)=>x-y),horario:h.time,lembrete:!!h.remind}})});
const ask=msg=>new Promise(res=>{const id=uid('r');
  const on=e=>{if(e.origin!==location.origin||e.source!==parent||!e.data||e.data.id!==id)return;removeEventListener('message',on);res(e.data)};
  addEventListener('message',on);parent.postMessage({...msg,id},location.origin)});
const say=t=>{const sub=$('#acc-sub');sub.innerHTML=t;fadeIn(sub)};
const PEND='orbit:inicio:codigo',SUB0=$('#acc-sub').innerHTML;
let cool=0,espera=0,step='mail',busy=false;
const request=msg=>APP?ask(msg):new Promise(res=>setTimeout(()=>res(msg.type==='compasso-inicio:verificar'&&msg.code==='000000'
  ?{ok:false,message:'Código incorreto ou expirado.\nConfira o e-mail mais recente.'}:{ok:true}),500));
const shake=inp=>{inp.setAttribute('aria-invalid','true');inp.focus();
  if(!calm())anim(inp,[{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'translateX(0)'}],{duration:380,easing:EZ.standard})};
function paint(){
  const b=$('#send'),code=step==='code';
  $('#code').hidden=$('#code-l').hidden=!code;$('#mail').hidden=$('label[for="mail"]').hidden=code;
  b.disabled=busy||(!code&&espera>0);
  b.textContent=busy?(code?'Entrando…':'Enviando…'):code?'Entrar':espera>0?`Reenviar em ${espera}s`:'Enviar código';
}
function cooldown(){clearInterval(cool);espera=60;cool=setInterval(()=>{if(--espera<=0)clearInterval(cool);paint()},1000)}
function codeStep(email){
  st.sent=email;step='code';$('#code').value='';
  say(`Digite o código que enviamos para<br><b>${esc(email)}</b>`);
  $('#again').textContent='Reenviar ou trocar e-mail';$('#again').classList.add('on');paint();
}
function mailStep(){
  step='mail';store(PEND,null);say(SUB0);$('#again').classList.remove('on');paint();$('#mail').focus();
}
$('#account').addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||$('#send').disabled)return;
  const inp=$(step==='code'?'#code':'#mail'),v=inp.value.trim();
  if(step==='code'){
    const code=v.replace(/\D/g,'');
    if(!/^\d{6,10}$/.test(code))return shake(inp);
    busy=true;paint();
    const r=await request({type:'compasso-inicio:verificar',email:st.sent,code});
    busy=false;
    if(r.ok){store(PEND,null);if(!APP)say('Prévia: código aceito.<br>No app, o Orbit abriria aqui.')}
    else{say(esc(r.message||'Não foi possível entrar.').replace(/\n/g,'<br>'));shake(inp)}
    paint();return;
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return shake(inp);
  inp.removeAttribute('aria-invalid');
  store(DONE,'1');
  // Sem escolhas na memória (página recarregada), as já guardadas neste aparelho são preservadas.
  if(st.sel.size)store(KEEP,JSON.stringify(escolhas()));
  busy=true;paint();
  const r=await request({type:'compasso-inicio:enviar',email:v});
  busy=false;
  if(r.ok){store(PEND,JSON.stringify({email:v,at:Date.now()}));cooldown();codeStep(v);$('#code').focus()}
  else{paint();say(esc(r.message||'Não foi possível enviar o código.').replace(/\n/g,'<br>'))}
});
['#mail','#code','#pw-mail','#pw-pass'].forEach(s=>$(s).addEventListener('input',e=>e.target.removeAttribute('aria-invalid')));
$('#again').addEventListener('click',mailStep);
$('#pw').addEventListener('toggle',()=>{if(pw.open)$('#pw-mail').focus()});
$('#pw-f').addEventListener('submit',async e=>{
  e.preventDefault();
  const go=$('#pw-go'),note=t=>{$('#pw-m').textContent=t};
  if(go.disabled)return;
  const email=$('#pw-mail').value.trim().slice(0,254),password=$('#pw-pass').value;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){shake($('#pw-mail'));return note('Informe um e-mail válido.')}
  if(!password||password.length>1024){shake($('#pw-pass'));return note('Informe a senha.')}
  $('#pw-mail').removeAttribute('aria-invalid');$('#pw-pass').removeAttribute('aria-invalid');
  go.disabled=true;go.textContent='Entrando…';note('');
  const r=await request({type:'compasso-inicio:senha',email,password});
  if(r.ok){if(!APP){go.disabled=false;go.textContent='Entrar';note('Prévia: senha aceita. No app, o Orbit abriria aqui.')}return}
  go.disabled=false;go.textContent='Entrar';$('#pw-pass').value='';
  note(r.message||'Não foi possível entrar.');shake($('#pw-pass'));
});
// Ao ir ao app de e-mail o celular pode recarregar a página: voltar direto ao campo do código.
try{const p=JSON.parse(localStorage.getItem(PEND)||'null');
  if(p&&p.email&&Date.now()-p.at<3600000){$('#mail').value=p.email;codeStep(p.email)}}catch{}
function result(){
  return{categorias:orderedSel().map(a=>({nome:a.name,cor:palOf(a).area,icone:palOf(a).icon})),
    habitos:chosen().map(h=>({nome:h.name,area:areaOf(h.area).name,frequencia:h.freq,
      dias:h.freq==='weekly'?[...h.days].sort().map(i=>DAYN[i]):h.freq==='monthly'?[...h.mdays].sort((a,b)=>a-b):'todos',
      meses:h.freq==='monthly'?[...h.months].sort((a,b)=>a-b).map(i=>MESN[i]):undefined,
      horario:h.time,lembrete:h.remind,resumo:freqSummary(h)}))};
}

/* ---------- início, atalhos da prévia e comparação com o Figma ---------- */
const REF={w0:'welcome',w1:'welcome_1',w2:'welcome_2',w3:'welcome_3',w5:'welcome_5',a:'Onboarding',a1:'Onboarding_1',b:'Onboarding_2',c:'Onboarding_3',d:'Onboarding_4',d6:'Onboarding_6',e:'Onboarding_8',f:'Onboarding_9'};
function demo(){
  st.sel=new Set(['saude','vida']);habitsFor('saude');habitsFor('vida');
  st.habits.forEach(h=>{h.on=['Beber 4L de água','Sessão de Alongamento','Leitura 20 minutos'].includes(h.name)});
  const a=st.habits.find(h=>h.name==='Sessão de Alongamento');a.freq='weekly';a.days=new Set([0,2,4]);a.remind=true;
  const l=st.habits.find(h=>h.name==='Leitura 20 minutos');l.freq='weekly';l.days=new Set([0,1,2,4,5,6]);l.time='20:00';l.remind=true;
}
/* ---------- Nova área / Editar área (§3–§10 da especificação de 2/12) ----------
   A mesma folha do app ("Nova área" em compasso-ux.js): nome, as 16 cores da paleta v4 e ícones Lucide com
   busca e grupos (AREA_CATALOG, lucideSearch de compasso-areas.js). Fica fora do #stage, em px reais. */
window.areaColorId=c=>String(c&&c.c||'');
const AREA_COLORS=[['vermelho','Vermelho'],['salmao','Salmão'],['laranja','Laranja'],['ambar','Âmbar'],['lima','Lima'],['oliva','Oliva'],['verde','Verde'],['menta','Menta'],['turquesa','Turquesa'],['azul','Azul'],['indigo','Índigo'],['violeta','Violeta'],['lilas','Lilás'],['ameixa','Ameixa'],['rosa','Rosa'],['carmesim','Carmesim']];
const cleanName=v=>String(v).trim().replace(/\s+/g,' ').slice(0,28);
const suggestIcon=name=>{const n=cleanName(name);if(n&&typeof areaIconOf==='function'){const i=areaIconOf({name:n});if(i&&i!=='layers')return i}return PAL[palFor(n)].icon};
const AM=$('#amodal'),AS=$('#asheet');let ash=null;
function iconGrid(selected,q){
  const it=(n,l)=>`<button type="button" class="ic-it" role="radio" aria-checked="${n===selected}" tabindex="${n===selected?0:-1}" aria-label="${esc(l||n)}" data-ic="${n}">${icon(n)}</button>`;
  const found=q&&typeof lucideSearch==='function'?lucideSearch(q):null;
  if(found)return found.length?`<div class="ic-grid">${found.map(n=>it(n,((typeof LUCIDE_WORDS!=='undefined'&&LUCIDE_WORDS[n])||[])[0]||n)).join('')}</div>`:'<p class="ic-none" role="status">Nenhum ícone encontrado.</p>';
  return (typeof AREA_CATALOG!=='undefined'?AREA_CATALOG:[]).map(g=>`<div class="ic-group"><span class="lbl">${esc(g.nome)}</span><div class="ic-grid">${g.itens.map(([nome,ic])=>it(ic,nome)).join('')}</div></div>`).join('');
}
function areaSheet(o){
  const edit=o.edit||null,name=edit?edit.name:(o.name||'');
  ash={edit,from:o.from||null,color:edit?areaColor(edit):PAL[palFor(name)].area,icon:edit?areaIcon(edit):suggestIcon(name),
    // ao criar, cor e ícone acompanham o nome até a pessoa tocar neles; ao editar, não acompanham
    followColor:!edit,followIcon:!edit,tried:false};
  AS.innerHTML=`<h2 id="asheet-t">${edit?'Editar área':'Nova área'}</h2>
  <button type="button" class="add-x sheet-x" data-ax="close" aria-label="Fechar">${icon('x')}</button>
  <form class="form" id="aform" novalidate autocomplete="off">
   <div class="field"><label for="an">Nome da área</label><input type="text" id="an" maxlength="28" autocomplete="off" enterkeyhint="done" value="${esc(name)}" aria-describedby="an-hint"><p class="hint" id="an-hint" role="status"></p></div>
   <div class="field"><span class="lbl" id="ac-l">Cor</span><div class="sw-grid" id="acolors" role="radiogroup" aria-labelledby="ac-l">${AREA_COLORS.map(([id,n])=>`<button type="button" class="sw" role="radio" aria-checked="${id===ash.color}" tabindex="${id===ash.color?0:-1}" aria-label="${n}" data-sw="${id}" style="--sw:var(--area-${id}-base)"></button>`).join('')}</div></div>
   <div class="field"><label for="ai-q">Ícone</label>
    <input type="search" id="ai-q" placeholder="Buscar ícone" autocomplete="off" enterkeyhint="search">
    <div class="ic-pick" id="aicons" role="radiogroup" aria-label="Ícone da área"></div></div>
   <div class="sheet-foot"><div class="r"><button type="submit" class="btn primary" id="asave">Salvar</button></div></div>
  </form>`;
  paintSheet(true);
  AM.hidden=false;AM.classList.remove('closing');stage.inert=true;document.body.style.overflow='hidden';
  const n=$('#an');if(edit||!name)setTimeout(()=>n.focus(),30);else setTimeout(()=>AS.focus({preventScroll:true}),30);
}
function paintSheet(icons){
  AS.querySelectorAll('[data-sw]').forEach(b=>{const on=b.dataset.sw===ash.color;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1});
  const box=$('#aicons');box.style.setProperty('--ap',`var(--area-${ash.color}-pill)`);box.style.setProperty('--ai',`var(--area-${ash.color}-ink)`);
  if(icons)box.innerHTML=iconGrid(ash.icon,$('#ai-q')?.value||'');
  else box.querySelectorAll('[data-ic]').forEach(b=>{const on=b.dataset.ic===ash.icon;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1});
  $('#asave').setAttribute('aria-disabled',String(!cleanName($('#an').value)));
}
function sheetHint(t){const n=$('#an'),h=$('#an-hint');h.textContent=t;if(t){n.setAttribute('aria-invalid','true');shake(n)}else n.removeAttribute('aria-invalid')}
function closeSheet(){
  if(AM.hidden||!ash)return;const from=ash.from;ash=null;
  const done=()=>{AM.hidden=true;AM.classList.remove('closing');AS.innerHTML='';stage.inert=false;document.body.style.overflow='';
    if(from&&from.isConnected)from.focus({preventScroll:true})};
  if(calm())return done();AM.classList.add('closing');setTimeout(done,210);
}
function saveSheet(){
  const n=$('#an'),name=cleanName(n.value);
  if(!name)return sheetHint('Informe o nome da área.');
  const self=ash.edit&&ash.edit.id;
  if(st.areas.some(a=>a.id!==self&&normName(a.name)===normName(name)))return sheetHint('Já existe uma área com esse nome.');
  if(ash.edit){
    const a=ash.edit;a.name=name;a.color=ash.color;a.icon=ash.icon;
    const row=$(`#areas [data-row="${a.id}"]`);
    if(row){row.outerHTML=areaCard(a);const nr=$(`#areas [data-row="${a.id}"]`);ash.from=nr.querySelector('.aedit');
      if(!calm())anim(nr.querySelector('.ipill svg'),[{transform:'scale(1)'},{transform:'scale(1.2)',offset:.4},{transform:'scale(1)'}],{duration:T.state,easing:EZ.standard})}
  }else{
    const a={id:uid('a'),name,pal:palFor(name),color:ash.color,icon:ash.icon,custom:true};
    st.areas.push(a);st.sel.add(a.id);habitsFor(a.id);
    $('#areas').insertAdjacentHTML('beforeend',areaCard(a));popIn($('#areas').lastElementChild,0,.85);
    $('#outra-in').value='';ash.from=$('#outra-in');chrome('a');
    const sc=$('#a-scroll');sc.scrollTo({top:sc.scrollHeight,behavior:calm()?'auto':'smooth'});
  }
  closeSheet();
}
AM.addEventListener('click',e=>{
  if(e.target===AM||e.target.closest('[data-ax="close"]'))return closeSheet();
  const sw=e.target.closest('[data-sw]');if(sw){ash.color=sw.dataset.sw;ash.followColor=false;paintSheet(false);return}
  const ic=e.target.closest('[data-ic]');if(ic){ash.icon=ic.dataset.ic;ash.followIcon=false;paintSheet(false)}
});
AM.addEventListener('submit',e=>{e.preventDefault();saveSheet()});
AM.addEventListener('input',e=>{
  if(e.target.id==='an'){$('#an-hint').textContent='';e.target.removeAttribute('aria-invalid');
    const name=e.target.value,redo=ash.followIcon;
    if(ash.followColor)ash.color=PAL[palFor(name)].area;if(ash.followIcon)ash.icon=suggestIcon(name);
    paintSheet(redo)}
  if(e.target.id==='ai-q')paintSheet(true);
});
AM.addEventListener('focusin',e=>{
  if(e.target.id==='ai-q')e.target.scrollIntoView({block:'start'});
});
AM.addEventListener('pointerdown',e=>{const b=e.target.closest('.sw,.ic-it,.add-x,#asave');if(!b||calm())return;b._press?.cancel();
  b._press=anim(b,[{transform:'scale(1)'},{transform:`scale(${b.matches('.sw')?.92:.94})`}],{duration:T.tap,easing:EZ.standard,fill:'forwards'});
  const up=()=>{removeEventListener('pointerup',up);removeEventListener('pointercancel',up);b._press?.cancel()};addEventListener('pointerup',up);addEventListener('pointercancel',up)});
document.addEventListener('keydown',e=>{
  if(AM.hidden)return;
  if(e.key==='Escape'){e.preventDefault();return closeSheet()}
  if(e.key==='Tab'){const f=[...AS.querySelectorAll('button,input')].filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length),a=f[0],z=f.at(-1);
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}return}
  // setas movem a seleção dentro do grupo de cores ou de ícones
  const g=e.target.closest&&e.target.closest('#acolors,#aicons');const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(g&&k){e.preventDefault();const items=[...g.querySelectorAll('[role="radio"]')],i=items.indexOf(e.target),nx=items[(i+k+items.length)%items.length];if(nx){nx.click();nx.focus()}}
});

const startAt=APP?null:Q.get('go');
if(!APP&&Q.has('demo')||(startAt&&!/^w|^a$/.test(startAt)))demo();
if(startAt&&Q.has('ref')){const r=$('#refimg');r.src='ref/'+(REF[startAt]||'')+'.png';r.classList.add('on')}
if(!startAt)go(APP&&Q.get('etapa')==='conta'?'f':'w');
else if(/^w\d$/.test(startAt)){st.cur='w';SCR.w.classList.add('on');const id=++run;
  if(+startAt[1]>=2)logoAt(2);
  if(startAt==='w2'&&STILL){chrome('w');setWText('Entenda sua rotina <br><span class="w-blue">melhor</span>.',430)}
  else wSeq(id,+startAt[1]);}
else if(startAt==='a1'){st.sel=new Set(['saude','vida']);go('a')}
else if(startAt==='d6'){go('d');setTimeout(()=>openPop($$('#d-list .hp').find(p=>p.textContent==='Leitura 20 minutos')),STILL?50:1600)}
else if(startAt==='d'){go('d');setTimeout(()=>openPop($$('#d-list .hp').find(p=>p.textContent==='Sessão de Alongamento')),STILL?50:1600)}
else go(startAt);
})();

// iPhone: ao tocar no e-mail o Safari rola a página para cima do teclado e, ao fechar o teclado, ela ficava
// rolada (o título sumia). A trilha nunca rola inteira: ao sair do campo ela volta ao lugar.
const unscroll=()=>{if(document.activeElement?.matches?.('input'))return;if(scrollY||document.scrollingElement.scrollTop)scrollTo(0,0)};
document.addEventListener('focusout',()=>setTimeout(unscroll,60));
addEventListener('scroll',()=>requestAnimationFrame(unscroll),{passive:true});
visualViewport?.addEventListener('resize',()=>setTimeout(unscroll,60));

