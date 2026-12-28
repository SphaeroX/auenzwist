// Bereich siege (Task_14): Belagerungsgerät bauen, führen und abwehren, Pech, Bienen, Steine, Löschwasser, Nebentor
// Eigenes Stylesheet assets/ds/siege.css, dazu folk.css, trade.css, war.css, line.css und wall.css. Vorhandene Tafeln bleiben unberührt.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,crest,res,close,put,page,kbd,keys,deskBtn,stage,deskHead,deskNews,deskMsg,deskPage,HAMMER}=L;
save(path.join(OUT,'assets/ds/siege.css'),fs.readFileSync(path.join(__dirname,'siege.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+['folk','trade','war','line','wall','siege'].map(c=>`<link rel="stylesheet" href="./assets/ds/${c}.css">`).join('')))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const shut=(l,k='Esc')=>close(l).replace('<button ',`<button${keys(k)} `);

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const w=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/siege-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
const WALL='<path d="M19 29.500V8H22V5H25V8H27V5H30.500V29.500Z" fill="#B9AF98"/><path class="az-fine" d="M19 14H30.500M19 20H30.500M19 25H30.500M25 8V14M23 14V20M27 20V25" stroke="#7D745F"/>';
// Holm mit dunklem Rand und hellem Kern
const bar=(d,b=3.4,c='#A9794A')=>`<path d="${d}" stroke-width="${b}"/><path d="${d}" stroke="${c}" stroke-width="${(b-1.6).toFixed(1)}"/>`;
w('ladder','Leiter',WALL+bar('M9 21.500L16.500 24M11.200 16.500L18.700 19M13.400 11.500L20.900 14M15.600 6.500L23.100 9',2.6)+bar('M4 29.500L16 2.500M11.500 29.500L23.500 5'));
w('ram','Ramme',bar('M5 26L10.500 5M16 26L10.500 5M21 26L23 8M27 26L23 8',2.8)+bar('M9 5.500H25',3)+'<path d="M12 6.500V15M22 7V15" stroke="#4A3626" stroke-width="1.300"/><path d="M1.500 14H25V19.500H1.500Z" fill="#A9794A"/><path d="M24 13H27L31 15.200V18.300L27 20.500H24Z" fill="#A4ACAE"/>'+bar('M3 25H29',3.2)+'<circle cx="7.500" cy="27.300" r="3.200" fill="#A9794A"/><circle cx="24.500" cy="27.300" r="3.200" fill="#A9794A"/>');
w('sling','Schleuder',bar('M7 28.500L14.500 12L22 28.500M10 22H19',3)+bar('M3 29H28',3)+bar('M23 17.500L8.500 3.500',3.2)+'<path d="M19 16H29.500V24.500H19Z" fill="#A9794A"/><path d="M19.800 16C20 13.500 22.500 14 23 14.500C24 12.500 27 13 27.200 14.500C28.500 14 29.300 15 29 16Z" fill="#B9AF98"/><path d="M8.500 3.500L3 11" stroke="#4A3626" stroke-width="1.200"/><circle cx="3.800" cy="13" r="2.900" fill="#B9AF98"/><circle cx="14.500" cy="12" r="1.600" fill="#A4ACAE"/>');
w('roof','Schutzdach',bar('M6 14V27M26 14V27M4.500 25H27.500',3)+'<path d="M1.500 16L16 5.500L30.500 16L28 18.500L16 10L4 18.500Z" fill="#A9794A"/><circle cx="7" cy="27.300" r="3" fill="#A9794A"/><circle cx="25" cy="27.300" r="3" fill="#A9794A"/><path d="M13 1.500L10.500 9M24.500 2.500L22 10.500" stroke="#8E2A23" stroke-width="1.800"/><path d="M12.800 24V19.500C12.800 17 19.200 17 19.200 19.500V24Z" fill="#27496D"/><circle cx="16" cy="15" r="2.400" fill="#A4ACAE"/>');
w('pitch','Pechkrug','<path d="M12 13.500C7 16 5 19 5 22.500C5 27.500 9.500 30.500 15.500 30.500S26 27.500 26 22.500C26 19 24 16 19 13.500V11H12Z" fill="#4A3626"/><path d="M10.500 9.500H20.500V12.500H10.500Z" fill="#A9794A"/><path d="M8.500 21C9 19 10 17.800 11.500 17" stroke="#B9AF98" stroke-width="1.500"/><path d="M15.500 1C17 4 20.500 5 20 8C19.800 9.500 11.200 9.500 11.300 7.500C11.400 5.500 13 5.500 13.200 3.800C14 4.200 14.400 4.700 14.500 5.300C15.200 4.200 15.600 2.700 15.500 1Z" fill="#8E2A23"/><path d="M15.800 5C16.500 6.500 17.800 7 17.500 8.500H14C14 7 15.500 6.500 15.800 5Z" fill="#F0C65E" stroke="none"/>');
const bee=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1-1.500C-2-5 1-5.500 1-1.500M1-1.500C2-5 4.500-4 2.500-1.200" fill="#F4EBD6"/><ellipse rx="3.500" ry="2.200" fill="#F0C65E"/><path d="M-.8-2V2M1.200-1.900V1.900" stroke-width="1.100"/></g>`;
w('bees','Bienenkorb','<path d="M3 29.500C2 20 6 11.500 13 11.500S24 20 23 29.500Z" fill="#F0C65E"/><path d="M6.500 17.500C10.500 19 15.500 19 19.500 17.500M4 23C9.500 24.800 16.500 24.800 22 23" stroke="#4A3626" stroke-width="1.500"/><path d="M10 29.500V28C10 25.800 16 25.800 16 28V29.500Z" fill="#2A211B"/>'+bee(25.5,11,1.15)+bee(17.5,5.5,1)+bee(27.500,21,.9));
w('stones','Steine','<path d="M1.500 30V13H5V10H9V13H11.500V10H14.500V30Z" fill="#B9AF98"/><path class="az-fine" d="M1.500 18.500H14.500M1.500 24H14.500M7 13V18.500M10 18.500V24M5 24V30" stroke="#7D745F"/><path d="M15 3L20.500 1.500L24.500 5L22.500 9.500L16.500 9.500Z" fill="#A4ACAE"/><path d="M20.500 19L26 17L30.500 21L28.500 26.500L21.500 26.500Z" fill="#A4ACAE"/><path d="M18 12V20M15.800 17.500L18 20.200L20.200 17.500M26 8V14.500M23.800 12L26 14.700L28.200 12" stroke="#8E2A23" stroke-width="1.800"/>');
w('push','Umstoßen',WALL+bar('M10.500 21L16.500 22.500M8 15.500L14 17M5.500 10L11.500 11.500',2.4)+bar('M13 29.500L2.500 6M19.500 29.500L9 6',3)+'<path d="M23.500 11H14M17.500 7L13.500 11L17.500 15" stroke="#8E2A23" stroke-width="2.300"/>');
w('postern','Nebentor','<path d="M2.500 29.500V3H7V6H11V3H14V6H18V3H21V6H25V3H29.500V29.500Z" fill="#B9AF98"/><path class="az-fine" d="M2.500 11.500H29.500M2.500 17.500H10M2.500 23.500H10M22 17.500H29.500M22 23.500H29.500" stroke="#7D745F"/><path d="M10.500 29.500V19.500C10.500 16 13 14.500 16 14.500S21.500 16 21.500 19.500V29.500Z" fill="#A9794A"/><path d="M14.200 15V29.500M17.800 15V29.500" stroke-width="1"/><path d="M10.500 20.500H18M10.500 25.500H18" stroke="#4A3626" stroke-width="1.700"/>');
w('sally','Ausfall','<path d="M1.500 29.500V4H5V7H8V4H11V7H14V29.500Z" fill="#B9AF98"/><path d="M4 29.500V18.500C4 15.500 6 14.500 7.800 14.500S11.500 15.500 11.500 18.500V29.500Z" fill="#2A211B"/><path d="M8 24H20" stroke="#8E2A23" stroke-width="2.300"/><path d="M17 20L21 24L17 28" stroke="#8E2A23" stroke-width="2.300"/><path d="M19.500 13.500L30 2.500L29.500 6L22 15.500Z" fill="#A4ACAE"/><path d="M18.500 10.500L24.500 17" stroke="#4A3626" stroke-width="2.200"/><path d="M20.500 15L17.500 18" stroke="#A9794A" stroke-width="2.200"/>');

/* ---------- Werte aus dem Plan. Kosten: Holz, Stein, Nahrung, Münzen. Zehn Ticks sind eine Sekunde ---------- */
const GOODS=[['wood','Holz'],['stone','Stein'],['bread','Nahrung'],['coin','Münzen']];
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const G={
 ladder:{n:'Leiter',img:'ladder',i:'siege-ladder',c:[10,0,0,0],s:15,hp:100,does:'Bringt Fußtrupps auf eine Steinmauer.',eff:'steht nach 3 s, 1 Mann je Sekunde',weak:['push']},
 ram:{n:'Ramme',img:'ram',i:'siege-ram',c:[90,0,0,0],s:45,hp:600,does:'Bricht Tor, Mauer und Palisade.',eff:'alle 3 s ein Schlag mit 200',weak:['stones','pitch','sally']},
 sling:{n:'Schleuder',img:'sling',i:'siege-sling',c:[80,0,0,0],s:60,hp:300,does:'Trifft Mauern und Gerät aus der Ferne.',eff:'alle 20 s ein Schuss mit 300, 20 bis 48 m weit',weak:['sally','rider']},
 roof:{n:'Schutzdach',img:'shelter',i:'siege-roof',c:[30,0,0,0],s:25,hp:400,does:'Hält Pfeile von den Leuten darunter ab.',eff:'kaum ein Pfeil dringt durch',weak:['pitch','stones','sling']}};
const W={ // Gegenmittel und Wurfgut
 push:['Umstoßen','siege-push'],stones:['Steine','siege-stones'],pitch:['Pech','siege-pitch'],sally:['Ausfall','siege-sally'],rider:['Reiter','welt-reiter'],sling:['Schleuder','siege-sling']};
const weakWords=k=>k==='ram'?'Steine und Pech zusammen, Ausfall':G[k].weak.map(x=>W[x][0]).join(', ');
const PITCH={c:[5,0,0,4],far:5*4,s:150/10,rest:100/10},BEES={c:[0,0,12,0],far:5*4,s:120/10,r:1536/1024*4,rest:200/10};
const RAMHIT=200,HITS=[['Palisade',600],['Tor',1600],['Mauer',2400],['Mauerturm',3200]].map(([n,h])=>[n,Math.ceil(h/RAMHIT)]);
// Leiter umstoßen: 240 und 80 je Aufsteiger der letzten 40 Ticks, ein Punkt je Verteidiger und Tick
const pushS=(men,up=0)=>(240+80*up)/men/10;
if(HITS.map(h=>h[1]).join()!=='3,8,12,16'||[1,2,3,4].map(n=>pushS(n)).join()!=='24,12,8,6'||240/8/10!==3||words(PITCH.c)!=='5 Holz, 4 Münzen'||BEES.r!==6||[PITCH.s,BEES.s,PITCH.rest,BEES.rest].join()!=='15,12,10,20')throw new Error('Werte weichen vom Plan ab');
const STAGE=['Unversehrt','Beschädigt','Brüchig'],stageOf=(hp,max)=>hp*3<=max?2:hp*3<=max*2?1:0;
const clock=s=>`0:${String(s).padStart(2,'0')}`;

/* ---------- Kopfzeile, wie Tafeln zu Task_13, eine Stunde später ---------- */
const head=({time='23:00',wood=130,food=164}={})=>{const list=[res('wood','Holz',wood,'+6',`Holz: ${wood}, steigt um 6 je Minute`),res('stone','Stein','340','+8','Stein: 340, steigt um 8 je Minute'),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),res('bread','Nahrung',food,'+9',`Nahrung: ${food}, steigt um 9 je Minute`),res('coin','Münzen','512','+12','Münzen: 512, steigt um 12 je Minute'),res('population','Volk','86 von 92','','Volk: 86 von 92').replace('Ritterkarte/population','Icons/population'),res('mood','Stimmung','74&nbsp;%','','Stimmung: 74 Prozent, Gründe zeigen').replace('Ritterkarte/mood','Icons/mood-good').replace('class="az-res-btn"','class="az-res-btn azs-folk-open" aria-expanded="false"')].join('\n');
 const btn=`<button type="button" class="azs-dhead__btn azs-folk-open azs-trade-goods label" aria-expanded="false" aria-label="Waren">${own('trade-goods',30)}<span>Waren</span></button>`;
 const s=deskHead({time}).replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>').replace('<p class="azs-dtime',btn+'<p class="azs-dtime');
 if(!s.includes('trade-goods')||s.includes('Sommer')||!s.includes(time))throw new Error('Kopfzeile');return s};
const mapBtns=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;

/* ---------- Zeichen in der Welt, Punkte in Bildpunkten (2160 x 1350) aus der Kamera der Szene ---------- */
const P=JSON.parse(fs.readFileSync(path.join(__dirname,'siege-points.json'),'utf8'));
const OK='Icons/success',NO='screens/icons/welt-verboten';
const flag=([x,y],img)=>`<g transform="translate(${x} ${y}) scale(1.5)"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
// Schild mit Restzeit: Zeichen und Uhr, nie nur Farbe. up: Spitze nach oben, wenn darüber kein Platz ist
const timed=([x,y],img,t,up)=>`<g transform="translate(${x} ${y}) scale(1.5)"><path d="${up?'M-6 22H6L0 14Z':'M-6-22H6L0-14Z'}" fill="var(--parchment-100)" stroke="var(--ink)"/><g transform="translate(0 ${up?86:0})"><rect x="-48" y="-64" width="96" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/screens/icons/${img}.svg" x="-43" y="-59" width="32" height="32"/><text x="17" y="-36" text-anchor="middle" fill="var(--ink)" style="font:700 20px var(--font-sans);font-variant-numeric:lining-nums tabular-nums">${t}</text></g></g>`;
const marks=(s,fit='xMidYMin')=>`<svg class="azs-line-marks" viewBox="0 0 2160 1350" preserveAspectRatio="${fit} slice" aria-hidden="true">${s}</svg>`;

/* ---------- Tafel „Belagerung“ ---------- */
const price=(c,have)=>`<span class="azs-war-price">${c.map((n,i)=>n?`<span${n>have[i]?' data-short="true"':''}>${n}${vor(GOODS[i][0],18)}</span>`:'').join('')||'<span>frei</span>'}</span>`;
const lack=(c,have)=>{const m=c.map((v,i)=>v>have[i]?`${v-have[i]} ${GOODS[i][1]}`:'').filter(Boolean);return m.length?`Es fehlen ${m.join(', ')}`:''};
const lock=why=>`<span class="azs-war-why caption">${own('welt-schloss',20)}<span>${why}</span></span>`;
const facts=k=>{const g=G[k];return `<dl class="azs-war-dl"><dt class="caption">Bedienen</dt><dd class="caption">${'4 bis 8 Mann'}</dd><dt class="caption">Bauzeit</dt><dd class="caption">${g.s} s mit 10 Mann</dd><dt class="caption">Dagegen</dt><dd class="caption">${weakWords(k)}</dd></dl>`};
const gear=(k,have,open)=>{const g=G[k],why=lack(g.c,have);return `<span class="az-tooltip-host${open?' az-is-open':''}"><button type="button" class="az-btn az-btn--secondary azs-war-troop${open?' az-is-hover':''}" ${why?'aria-disabled="true" ':''}aria-label="${g.n}, ${words(g.c)}. ${g.does} Dagegen hilft: ${weakWords(k)}.${why?' Gesperrt: '+why+'.':''}"><span class="azs-war-troop__top">${own(g.i,34)}<span class="azs-lines"><span class="label">${g.n}</span>${price(g.c,have)}</span></span>${why?lock(why):`<span class="azs-war-vs caption"><span>schwach</span>${g.weak.map(x=>own(W[x][1],22)).join('')}</span>`}</button>${open?`<span class="az-tooltip azs-war-tip" role="tooltip"><span class="az-tooltip__title title-sm">${g.n}</span><span class="body">${g.does}</span>${why?`<span class="az-tooltip__reason body">${ico('error',22)}<span>${why}.</span></span>`:''}${facts(k)}</span>`:''}</span>`};
const thing=(icon,n,c,sub,have,{on,why='',cls='azs-siege-throw'}={})=>{const y=why||lack(c,have);return `<button type="button" class="az-btn az-btn--secondary azs-war-troop ${cls}" ${on===undefined?'':`aria-pressed="${on}" `}${y?'aria-disabled="true" ':''}aria-label="${n}, ${words(c)||'frei'}, ${sub}${y?'. Gesperrt: '+y:''}"><span class="azs-war-troop__top">${own(icon,34)}<span class="azs-lines"><span class="label">${n}</span>${price(c,have)}</span></span>${y?lock(y):`<span class="azs-war-why azs-dim caption" style="font-weight:400">${sub}</span>`}</button>`};
const throwRow=(have,{fire}={})=>thing('siege-pitch','Pech',PITCH.c,`${PITCH.far} m weit, ${PITCH.s} s`,have)+thing('siege-bees','Bienen',BEES.c,`${BEES.far} m weit, ${BEES.s} s`,have)+thing('welt-geloescht','Löschen',[0,0,0,0],'bis 6 m, 3 s',have,fire?{}:{why:'Kein Feuer'});
const siege=({wood=130,open='',crown=false,foot=false,stones=false,fire=false}={})=>{const have=[wood,340,164,512];return `<section class="azs-game-tafel azs-siege-tafel" aria-label="Belagerung" data-ui>${foot?'':crown?`<div class="azs-siege-row">${thing('siege-stones','Steine',[0,0,0,0],stones?'an, alle 6 s':'aus',have,{on:stones,cls:''})}</div>`:`<div class="azs-siege-row">${Object.keys(G).map(k=>gear(k,have,k===open)).join('')}</div>`}<div class="azs-siege-row">${throwRow(have,{fire})}</div>${shut('Belagerung schließen','R')}</section>`};

/* ---------- Vorschau: setzen und zielen ---------- */
const status=(text,tone)=>`<p class="azs-game-ok body${tone==='error'?' azs-line-bad':''}" role="status">${ico(tone,24)}<span>${text}</span></p>`;
const aim=({n,img,icon,c,text,tone='success',sub,go,next})=>`<section class="azs-game-tafel azs-siege-aim" aria-label="${n}, Vorschau" data-ui><div class="azs-siege-name">${img?`<span class="azs-game-bild"><img src="./assets/Ritterkarte/${img}.jpg" alt=""/></span>`:own(icon,56)}<span class="azs-lines"><span class="title-sm">${n}</span><span class="label">${words(c)}</span></span></div>
<div class="azs-lines azs-siege-say">${status(text,tone)}<span class="caption azs-dim">${sub}</span></div>
<div class="azs-row azs-end">${deskBtn({word:next,key:'R'})}${deskBtn({word:'Abbrechen',key:'Esc'})}${deskBtn({icon:go.includes('bauen')?HAMMER:'',word:go,key:'Eingabe',kind:'',attrs:tone==='error'?'aria-disabled="true"':''})}</div></section>`;
const place=(k,text,tone)=>aim({n:G[k].n,img:G[k].img,c:G[k].c,text,tone,sub:`Fertig in ${G[k].s} s mit 10 Mann`,go:G[k].n+' bauen',next:'Anderes Gerät'});

/* ---------- Gewähltes Gerät, Trupp, Hinweise ---------- */
const hbar=(share,label)=>`<span class="azs-war-bar" role="progressbar" aria-label="${label}" aria-valuenow="${share}"><span style="width:${share}%"></span></span>`;
const hp=(now,max)=>{const s=stageOf(now,max);return `<div class="azs-game-fact azs-wall-hp"><span class="azs-lines"><span class="label" data-stage="${s}">${STAGE[s]}</span>${hbar(Math.round(now/max*100),`${now} von ${max} Trefferpunkten`)}<span class="caption azs-dim">${now} von ${max} Trefferpunkte</span></span></div>`};
const nameBtn=(k,sub)=>`<button type="button" class="azs-game-name" aria-label="${G[k].n}, ${sub}, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${G[k].img}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${G[k].n}</span><span class="body azs-dim">${sub}</span></span>${ico('info',20)}</button>`;
const work=(a,share,b,bad)=>`<div class="azs-game-fact azs-siege-work"><span class="azs-lines"><span class="label"${bad?' data-bad':''}>${a}</span>${share===null?'':hbar(share,a)}<span class="caption azs-dim">${b}</span></span></div>`;
const device=(k,now,sub,w1,{fire}={})=>`<section class="azs-game-tafel azs-siege-gear" aria-label="${G[k].n}" data-ui>${nameBtn(k,sub)}${hp(now,G[k].hp)}${w1}<div class="azs-row azs-end">${fire?deskBtn({icon:own('welt-geloescht',24),word:'Löschen',kind:''}):''}${deskBtn({word:'Verlassen'})}</div></section>`;
const tool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
const FORMS=[['line','Linie'],['wedge','Keil'],['shieldwall','Schildwall']];
const formation=off=>`<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join azs-war-join">${FORMS.map(([i,n])=>`<span class="az-tooltip-host">${tool(own(i,30),n,'',`aria-pressed="${n==='Linie'}"${off.includes(n)?' aria-disabled="true"':''}`)}</span>`).join('')}</div>${kbd('F')}</div>`;
const NONE=['Keil','Schildwall'],TOPOFF=['Linie','Keil','Schildwall'];
const squad=(name,men,morale,off=NONE,hold=false)=>`<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="${name}, ${men}, Moral ${morale} Prozent, standhaft, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">${name}</span><span class="label">${men}</span><span class="body">Moral ${morale}&nbsp;%, standhaft</span></span>${ico('info',20)}</button>
${formation(off)}
<div class="azs-row azs-end">${tool(own('hold',30),'Halten','H',`aria-pressed="${hold}"`)}${tool(own('retreat',30),'Rückzug','X')}${tool(own('several',30),'Mehrere','V','aria-pressed="false"')}${tool(own('group',30),'Gruppe','','aria-expanded="false"')}${shut('Auswahl aufheben')}</div>
</section>`;
const sbtn=(word,key,o='')=>deskBtn({word,key,attrs:o});
// Mannstärke wie bisher, dazu der Knopf „Belagerung“. R öffnet und schließt
const strength=extra=>`<section class="azs-game-tafel azs-war-strength" aria-label="Mannstärke" data-ui><div class="azs-row">${sbtn('Entlassen','Entf','aria-disabled="true"')}${sbtn('Auffüllen','U','aria-pressed="false" aria-disabled="true"')}${sbtn('Zusammenlegen','J','aria-disabled="true"')}${sbtn('Belagerung','R','aria-expanded="false"')}</div><div class="azs-lines azs-war-lines azs-war-form">${extra}</div></section>`;
const hint=t=>`<p class="azs-game-hint label">${t}</p>`;
const note=(img,t,tone='')=>`<p class="azs-game-hint azs-war-note label"${tone?` data-tone="${tone}"`:''} role="status">${img}<span>${t}</span></p>`;
const stack=(notes,...parts)=>`<div class="azs-game-stack azs-war-stack"><div class="azs-war-notes" data-ui>${notes}</div>
${parts.join('\n')}</div>`;
const desk=(n,title,img,alt,body,{svg='',news='',time='23:00',wood=130,food=164}={})=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/siege-'+img,alt,pos:'50% 0%',marks:svg?marks(svg):''})}
${head({time,wood,food})}
${news}
${body}
${mapBtns()}`));
const PIO=squad('Pioniere','10 von 10 Mann',88),SAP=squad('Pioniere','8 von 10 Mann',82);

/* ---------- Bauen ---------- */
desk('DeskSiegeTiles','Belagerungsgerät wählen','camp','Zehn Pioniere stehen vor der Burg von Sturmhut, neben ihnen liegen Stämme, Balken und Seile bereit',stack(hint('Pioniere bauen Gerät im Lager, dann wird es getragen.'),siege({wood:85,open:'ram'}),PIO),{wood:85});
const SETS='Linksklick oder Eingabe baut. Pfeiltasten bewegen die Vorschau.';
desk('DeskSiegeBuild','Ramme setzen','plan','Geplante Ramme, blau gezeichnet, auf freier Wiese vor der Burg, daneben zehn Pioniere',stack(hint(SETS),place('ram','Freier Platz.'),PIO),{svg:flag(P.plan,OK)});
desk('DeskSiegeBlocked','Bauplatz gesperrt','near','Geplante Schleuder dicht vor der Mauer, der Platz ist rot schraffiert',stack(hint(SETS),place('sling','Zu nah an der Mauer.','error'),PIO),{svg:flag(P.near,NO)});

/* ---------- Gewähltes Gerät je Art ---------- */
desk('DeskSiegeLadder','Leiter an der Mauer','ladder','Männer von Binsenfurt steigen über eine Leiter auf die Mauer von Sturmhut, zwei kämpfen schon oben',stack(note(own('siege-push',26),'Vier Verteidiger stoßen eine leere Leiter in 6 s um.','warn'),device('ladder',100,'Steht an der Mauer',work('2 Mann sind oben',Math.round(2/10*100),'1 Mann je Sekunde')),squad('Schildknechte','10 von 10 Mann',76)),{time:'23:04',wood:120});
const gateLeft=1600-3*RAMHIT;
desk('DeskSiegeRam','Ramme am Tor','ram','Acht Männer schwingen den Rammbalken gegen das Tor von Sturmhut, Schildträger decken sie',stack(note(own('siege-stones',26),'Steine und Pech treffen die Ramme hart. Treib die Mauer vorher leer.','warn'),device('ram',480,'8 Mann bedienen',work('Rammt das Tor',Math.round(gateLeft/1600*100),`noch ${gateLeft/RAMHIT} Schläge, alle 3 s einer`)),SAP),{time:'23:06',wood:40});
desk('DeskSiegeSling','Schleuder schießt','sling','Der Wurfarm einer Schleuder steht aufrecht, an der Mauer von Sturmhut staubt ein Einschlag, eine Linie zeigt die kürzeste Weite',stack(hint('Rechtsklick auf Mauer, Turm oder Gerät: beschießen.')+note(ico('info',24),'Innerhalb der Linie trifft sie nicht.'),device('sling',300,'8 Mann bedienen',work('Nächster Schuss in '+clock(12),40,'20 bis 48 m weit, 300 Schaden')),SAP),{time:'23:08',wood:40});
desk('DeskSiegeRoof','Schutzdach unter Pfeilen','roof','Unter einem fahrbaren Schutzdach schieben Männer zur Mauer, im Dach stecken Pfeile',stack(note(own('wall-cover',26),'Unter dem Dach trifft euch kaum ein Pfeil.','good'),device('roof',400,'Deckt 8 Mann',work('Rückt vor',null,'Pech, Steine und Schleuder schaden ihm')),SAP),{svg:flag(P.roof,'screens/icons/wall-cover'),time:'23:05',wood:100});

/* ---------- Werfen und Brand ---------- */
desk('DeskSiegePitch','Pechkrug zielen','pitch','Von der eigenen Mauer aus ist ein Kreuz aus fünf Feldern um ein feindliches Schutzdach blau markiert, ein Bogen zeigt die Wurfweite',stack(hint('Linksklick oder Eingabe wirft. Pfeiltasten verschieben das Ziel.')+note(own('war-height',26),'Von der Mauer 26 m statt 20 m weit.','good'),aim({n:'Pechkrug',icon:'siege-pitch',c:PITCH.c,text:'Ziel in Reichweite.',sub:`Brennt ${PITCH.s} s, auch unter deinen Leuten`,go:'Werfen',next:'Bienenkorb'}),squad('Spießknechte','12 von 12 Mann',84,TOPOFF,true)),{svg:flag(P.pitch,OK),time:'23:10'});
const BURN='Deine Ramme brennt. Lösch sie.';
const left=14,burnt=600-(20-left)*20;
desk('DeskSiegeFire','Ramme brennt','fire','Die eigene Ramme steht vor dem Tor in Flammen, die Mannschaft weicht zurück, ein Mann trägt einen Eimer',stack(note(own('welt-brand',26),'Brennendes Gerät verliert 20 Trefferpunkte je Sekunde.','warn'),device('ram',burnt,'Niemand bedient',work('Brennt noch '+clock(left),left/20*100,'Löschen dauert 3 s',true),{fire:true}),SAP),{svg:timed(P.fire,'welt-brand',clock(left)),news:deskNews({letter:'',msg:deskMsg(BURN,'warning')}),time:'23:07',wood:40});
desk('DeskSiegeBees','Bienen auf der Mauer','bees','Ein Bienenkorb ist auf der Mauer von Sturmhut zerbrochen, die Schützen dort lassen die Bögen sinken und weichen aus',stack(note(own('siege-bees',26),'Unter Bienen schießt, schlägt und bedient niemand.','good'),siege({wood:120,foot:true}),squad('Schildknechte','8 von 10 Mann',85)),{svg:timed(P.bees,'siege-bees',clock(8),true),time:'23:03',wood:120,food:164-BEES.c[2]});

/* ---------- Verteidigen ---------- */
const up=3,need=240+80*up,half=need/2,secs=half/3/10;
if(secs!==8)throw new Error('Leiter: Restzeit');
desk('DeskSiegePush','Leiter umstoßen','push','Drei Männer auf der eigenen Mauer stoßen eine Leiter von Sturmhut mit Stangen um, ein Angreifer fällt',stack(note(own('siege-push',26),'Trupps auf der Mauer stoßen Leitern von selbst um.','good'),strength(`<span class="label">Stößt die Leiter um, noch ${clock(secs)}</span>${hbar(50,'Leiter kippt, 50 %')}<span class="caption azs-dim">3 Mann am Stück, ${up} Feinde darauf</span>`),squad('Schildknechte','10 von 10 Mann',79,TOPOFF,true)),{svg:flag(P.push,'screens/icons/siege-push'),time:'23:12'});
desk('DeskSiegeDefend','Steine auf die Ramme','defend','Vom eigenen Tor fallen Steine auf eine Ramme von Sturmhut, daneben schützt ein Schutzdach die Schützen auf der Mauer',stack(note(own('siege-stones',26),'Steine: 40 Schaden am Gerät, alle 6 s.','good')+note(own('siege-roof',26),'Schutzdach oben: nur jeder vierte Pfeil kommt durch.','good'),siege({crown:true,stones:true}),squad('Spießknechte','12 von 12 Mann',81,TOPOFF,true)),{svg:flag(P.defend,'screens/icons/siege-stones'),time:'23:14'});
desk('DeskSiegeDouse','Löschwasser','douse','Eine Eimerkette löscht die brennende Palisade neben dem Tor, draußen nähern sich Männer von Sturmhut',stack(hint('Rechtsklick auf Feuer: löschen.'),strength(`<span class="label">Löscht das Feuer, noch ${clock(2)}</span>${hbar(33,'Löschen, 33 %')}<span class="caption azs-dim">im Umkreis von 6 m</span>`),PIO),{svg:timed(P.douse,'welt-brand',clock(9)),news:deskNews({letter:'',msg:deskMsg('Deine Palisade brennt.','warning')}),time:'23:16'});
desk('DeskSiegeSally','Ausfall durch das Nebentor','sally','Acht Ritter zu Fuß laufen aus dem Nebentor auf eine Schleuder von Sturmhut zu',stack(hint('Rechtsklick auf feindliches Gerät: angreifen.'),strength('<span class="label">Greift die Schleuder an</span><span class="caption" data-sign="1">Das Nebentor bleibt für Feinde zu</span>'),squad('Ritter zu Fuß','8 von 8 Mann',86,[])),{svg:flag(P.sally,'screens/icons/welt-angriff'),time:'23:18'});

/* ---------- Nebentor im Bauband, Rubrik „Verteidigung“ ---------- */
const POST={c:[10,20,0,0],s:10};
const small=c=>`<span class="azs-folk-price">${c.map((n,i)=>n?`<span>${n}${vor(GOODS[i][0],16)}</span>`:'').join('')}</span>`,per=' je 20 m';
const TILES=[['palisade','Palisade',[20,0],per],['wall','Mauer',[0,140],per],['gate','Tor',[12,0],'','ab'],['postern','Nebentor',POST.c,''],['wallTower','Mauerturm',[10,60],''],['barracks','Waffenhaus',[50,40],''],['tower','Wachturm',[20,50],'']];
const band=pick=>`<div class="az-build" data-open="true"><div class="az-build-panel"><div class="az-build-cats" role="group" aria-label="Kategorie">${['Alle','Versorgung','Handwerk','Handel','Verteidigung'].map(c=>`<button type="button" class="az-build-cat label" aria-pressed="${c==='Verteidigung'}">${c}</button>`).join('')}</div><ul class="az-build-tiles azs-folk-tiles azs-trade-tiles azs-wall-tiles" data-few="true" style="--n:${TILES.length}">${TILES.map(([k,n,c,p,ab])=>`<li><button type="button" class="az-build-tile" aria-label="${n}, kostet ${ab?'ab ':''}${words(c)}${p?' je 20 Meter':''}" aria-pressed="${k===pick}"><span class="az-build-art"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="az-build-name name">${n}</span><span class="az-build-cost caption">${ab?`<span class="azs-wall-from">${ab}</span>`:''}${small(c)}${p?`<span>${p}</span>`:''}</span></button></li>`).join('')}</ul>${shut('Bauen schließen')}</div></div>`;
const postern=(text,tone='success')=>`<div class="azs-game-place" role="group" aria-label="Nebentor setzen"><div class="azs-game-place__head"><span class="title-sm">Nebentor</span><span class="azs-game-preis label">${POST.c.map((v,i)=>v?`<span>${v} ${GOODS[i][1]}</span>${vor(GOODS[i][0])}`:'').join('')}</span></div>
${status(text,tone)}
<div class="azs-game-place__row">${deskBtn({word:'Fertig',key:'Esc',cls:'azs-wall-only'})}</div>
${deskBtn({icon:HAMMER,word:'Nebentor bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:tone==='error'?'aria-disabled="true"':''})}</div>`;
write('DeskSiegePostern',deskPage('Auenzwist: Nebentor setzen',`${stage({img:'screens/siege-postern',alt:'Geplantes Nebentor, blau gezeichnet, sitzt in der eigenen Mauer links vom Tor',pos:'50% 100%',marks:marks(flag(P.postern,OK),'xMidYMax')})}
${head({time:'22:40'})}
<div class="azs-game-dock"><div class="azs-game-over"><p class="azs-game-hint label" data-ui>Linksklick setzt das Nebentor. Pfeiltasten wandern von Stück zu Stück.</p>${mapBtns('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${band('postern')}
${postern('Nur deine Leute gehen hindurch.')}</section></div>`,'azs-desk--play azs-game-bau'));

/* ---------- Übersicht ---------- */
const pc=v=>v.toFixed(3)+'%';
const crop=(img,alt)=>{const [x,y,W0,H]=P.crops[img];return `<div class="azs-line-shot" style="aspect-ratio:${W0}/${H}"><img src="./assets/screens/siege-${img}.jpg" alt="Standbild: ${alt}" style="width:${pc(216000/W0)};left:${pc(-x/W0*100)};top:${pc(-y/H*100)}"/></div>`};
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const grid=(n,b,c='')=>`<ul class="azs-folk-grid azs-folk-grid--${n} ${c}">${b}</ul>`;
const fig=(img,alt,name,text)=>`<li>${crop(img,alt)}<h3 class="label">${name}</h3><p class="body azs-dim">${text}</p></li>`;
const li=(n,b)=>`<li><h3 class="caption azs-dim">${n}</h3>${b}</li>`;
const card=k=>{const g=G[k];return `<li><span class="az-build-art"><img src="./assets/Ritterkarte/${g.img}.jpg" alt=""/></span><h3 class="title-sm">${g.n}</h3><p class="body">${g.does}</p><dl>${[['Preis',words(g.c)],['Bauzeit',`${g.s} s`],['Trefferpunkte',g.hp],['Bedienen','4 bis 8 Mann'],['Wirkung',g.eff],['Dagegen',weakWords(k)]].map(([a,b])=>`<dt class="body azs-dim">${a}</dt><dd class="label">${b}</dd>`).join('')}</dl></li>`};
const doing=(icon,n,c,t)=>`<li class="azs-siege-do">${own(icon,44)}<h3 class="title-sm">${n}</h3><p class="label">${c}</p><p class="body azs-dim">${t}</p></li>`;
const WHY=['Nur Pioniere bauen Gerät.','Es fehlen 5 Holz.','Hier ist kein Platz.','Zu nah an der Mauer.','Leitern brauchen eine Steinmauer.','Zu weit weg.','Du brauchst 4 Mann.','Hier hat es eben gebrannt.','Die Bienen sind noch hier.','Hier brennt nichts.','Auf dem Stück stehen zu wenige.','Reiter bedienen kein Gerät.','Hier steht schon ein Tor.'];
write('SiegeMarks',page('Auenzwist: Belagerung, Texte und Zustände',1440,3740,`<main class="azs-folk-page azs-war-page azs-wall-page azs-siege-page"><h1 class="title-lg">Belagerung: Texte und Zustände</h1>
${sect('Vier Geräte',`<ul class="azs-folk-grid azs-wall-parts azs-siege-cards">${Object.keys(G).map(card).join('')}</ul>`)}
${sect('Werfen und abwehren',grid(3,[
 doing('siege-pitch','Pechkrug',words(PITCH.c),`${PITCH.far} m weit. Fünf Felder brennen ${PITCH.s} s, danach ${PITCH.rest} s nicht wieder.`),
 doing('siege-bees','Bienenkorb',words(BEES.c),`${BEES.far} m weit. Vertreibt ${BEES.s} s im Umkreis von ${BEES.r} m, tötet nie. Danach ${BEES.rest} s Ruhe.`),
 doing('siege-stones','Steine','frei, Schalter je Trupp','Ab 3 Mann je Mauerstück, alle 6 s. 40 Schaden am Gerät oder an bis zu 3 Mann.'),
 doing('welt-geloescht','Löschwasser','frei','Dauert 3 s vor Ort und löscht im Umkreis von 6 m.'),
 doing('siege-push','Leiter umstoßen','von selbst','Wer auf der Leiter steht, fällt und verliert die Hälfte. Wer oben ist, bleibt.'),
 doing('siege-postern','Nebentor',words(POST.c),`In ${POST.s} s gebaut. Nur für deine Leute, für Feinde immer zu.`)].join('')))}
${sect('Im Bild',grid(4,[['ladder','Leiter an der Mauer','Leiter steht','Sie steigen nacheinander hinauf.'],['push','Leiter kippt','Leiter kippt','Stangen drücken sie von der Mauer weg.'],['ram','Ramme am Tor','Ramme schlägt','Acht Mann schwingen den Balken in Seilen.'],['sling','Schleuder nach dem Wurf','Schleuder wirft','Arm oben, Staub am Einschlag.'],['roof','Schutzdach mit Pfeilen','Schutzdach deckt','Pfeile stecken im Dach.'],['fire','Brennende Ramme','Es brennt','Flammen, Rauch und Glut am Boden.'],['bees','Bienen über der Mauer','Bienen','Kleiner Schwarm, die Schützen weichen aus.'],['sally','Ausfall aus dem Nebentor','Ausfall','Die Pforte steht nur offen, solange Leute hindurchgehen.']].map(x=>fig(...x)).join('')))}
${sect('Zeiten',grid(2,[li('Schläge der Ramme',`<table class="azs-siege-times"><tr>${HITS.map(h=>`<th class="body azs-dim">${h[0]}</th>`).join('')}</tr><tr>${HITS.map(h=>`<td class="label">${h[1]} Schläge, ${h[1]*3} s</td>`).join('')}</tr></table>`),li('Leere Leiter umstoßen',`<table class="azs-siege-times"><tr>${[1,2,3,4].map(n=>`<th class="body azs-dim">${n} Mann</th>`).join('')}</tr><tr>${[1,2,3,4].map(n=>`<td class="label">${pushS(n)} s</td>`).join('')}</tr></table>`)].join('')))}
${sect('Tafel „Belagerung“',`<div class="azs-siege-tafels">${[['Pioniere, alles bezahlbar',siege()],['Pioniere, Holz fehlt, Feuer in der Nähe',siege({wood:8,fire:true})],['Fußtrupp am Boden',siege({foot:true})],['Fußtrupp auf der Mauer, Steine aus',siege({crown:true})],['Fußtrupp auf der Mauer, Steine an',siege({crown:true,stones:true})]].map(([n,b])=>`<div><h3 class="caption azs-dim">${n}</h3>${b}</div>`).join('')}</div>`)}
${sect('Vorschau frei und gesperrt',grid(3,['Freier Platz.','Ziel in Reichweite.','Nur deine Leute gehen hindurch.'].map(t=>`<li>${status(t,'success')}</li>`).join('')+WHY.map(t=>`<li>${status(t,'error')}</li>`).join(''),'azs-siege-why'))}
${sect('Zustand des Geräts',grid(4,[['Unversehrt',hp(600,600)],['Beschädigt',hp(380,600)],['Brüchig',hp(180,600)],['Im Bau',work('Im Bau, noch 0:18',60,'10 Mann bauen')],['Bau ruht',work('Bau ruht, Bienen',60,'geht danach weiter',true)],['Unterwegs',work('Wird getragen',null,'8 Mann bedienen')],['Verlassen',work('Zerfällt in 0:42',70,'Rechtsklick: übernehmen',true)],['Zu wenige',work('Steht, 3 Mann',null,'Du brauchst 4 Mann.',true)],['Leiter',work('Wird aufgestellt',50,'dauert 3 s')],['Ramme',work('Rammt die Mauer',75,'noch 9 Schläge, alle 3 s einer')],['Schleuder',work('Nächster Schuss in 0:05',75,'20 bis 48 m weit, 300 Schaden')],['Brennt',work('Brennt noch 0:14',70,'Löschen dauert 3 s',true)]].map(x=>li(...x)).join('')))}
${sect('Meldungen',grid(3,[[BURN,'warning'],['Deine Palisade brennt.','warning'],['Dein Tor brennt.','warning'],['Leitern an deiner Mauer.','warning'],['Eine Ramme schlägt gegen dein Tor.','warning'],['Eine Schleuder beschießt deine Mauer.','warning'],['Deine Leiter ist gefallen.','warning'],['Deine Schleuder ist zerstört.','warning'],['Niemand bedient deine Ramme. Sie zerfällt.','warning'],['Deine Ramme ist fertig.','success'],['Deine Leute sind auf der Mauer.','success'],['Das Feuer ist gelöscht.','success']].map(m=>`<li>${deskMsg(...m)}</li>`).join('')))}
${sect('Zeichen',`<ul class="azs-war-signs">${[['Leiter','siege-ladder'],['Ramme','siege-ram'],['Schleuder','siege-sling'],['Schutzdach','siege-roof'],['Pech','siege-pitch'],['Bienen','siege-bees'],['Steine','siege-stones'],['Umstoßen','siege-push'],['Nebentor','siege-postern'],['Ausfall','siege-sally'],['Brennt','welt-brand'],['Löschen','welt-geloescht']].map(([n,i])=>`<li>${own(i,48)}${own(i,24)}<span class="caption">${n}</span></li>`).join('')}</ul>`)}</main>`,'azs-desk'));
