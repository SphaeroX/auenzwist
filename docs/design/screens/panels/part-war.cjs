// Bereich war (Task_12): Ausbildung mit sechs Arten, Truppfenster mit Formation, Flucht, Höhe, Mannstärke, Schalter für Kampfgeräusche
// Eigenes Stylesheet assets/ds/war.css, dazu folk.css und trade.css. Abgenommene Tafeln bleiben unberührt.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,crest,res,close,put,page,kbd,keys,deskBtn,stage,deskHead,deskNews,deskMsg,deskPage}=L;
save(path.join(OUT,'assets/ds/war.css'),fs.readFileSync(path.join(__dirname,'war.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">',css=n=>`<link rel="stylesheet" href="./assets/ds/${n}.css">`;
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+css('folk')+css('trade')+css('war')))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const shut=l=>close(l).replace('<button ',`<button${keys('Esc')} `);

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const w=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/war-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
w('height','Höher','<path d="M1.500 29.500C7 28.500 8.500 17 14.500 16.500C21 16 22 28.500 30.500 29.500Z" fill="#7C8A4A"/><path class="az-fine" d="M7.500 26.500l1-2M12 22l1-2M17.500 24.500l1-2M21.500 27.500l1-2" stroke="#4C5A2E"/><path d="M14.500 17V2.500" stroke="#4A3626" stroke-width="1.900"/><path d="M15 3C18 1.500 20 4.500 24 3V10C20 11.500 18 8.500 15 10Z" fill="#27496D"/><path d="M24.300 20.500L27.500 16.500L30.700 20.500M24.300 16L27.500 12L30.700 16" stroke="#8E2A23" stroke-width="1.800"/>');
w('flee','Flucht','<path d="M9.500 29.500L21.500 3" stroke-width="3"/><path d="M9.500 29.500L21.500 3" stroke="#A9794A" stroke-width="1.500"/><path d="M20.700 4.500C16.500 4.500 14.500 1.500 9.500 3L10.500 6.500L6.500 7.500L9.500 10L6 12.500C10.500 11.500 12.500 14 16.800 13.300Z" fill="#27496D"/><path d="M22.500 13.500H30M21 18.500H28M19.500 23.500H25" stroke="#8E2A23" stroke-width="1.800"/>');
w('rally','Sammeln','<path d="M16 21V2" stroke="#4A3626" stroke-width="1.900"/><path d="M16.500 2.500C20 1 22 4 26.500 2.500V9.500C22 11 20 8 16.500 9.500Z" fill="#27496D"/><path d="M12 14H20V20.500C20 24.500 18 27 16 28C14 27 12 24.500 12 20.500Z" fill="#A4ACAE"/><path d="M2 21H8.500M5.500 17.500L9 21L5.500 24.500M30 21H23.500M26.500 17.500L23 21L26.500 24.500" stroke="#8E2A23" stroke-width="1.800"/>');

/* ---------- Werte aus dem Plan, Abschnitt 2 und 4.1. Reihenfolge der Kosten: Holz, Stein, Eisen, Nahrung, Münzen ---------- */
const T={
 spear:{n:'Spießknechte',i:own('welt-spiess',32),c:[30,0,0,20,15],men:12,s:25,does:'Halten Ritter und Pferde auf.',beats:['foot','mounted'],counter:'shield'},
 archer:{n:'Bogenschützen',i:own('bow',32),c:[35,0,0,20,20],men:10,s:28,does:'Treffen aus der Ferne, schwach im Nahkampf.',beats:['foot','sapper'],counter:'mounted'},
 sapper:{n:'Pioniere',i:own('welt-pionier',32),c:[40,0,0,20,15],men:10,s:25,does:'Bauen und bessern aus, reißen Gebäude ein. Schwach im Gefecht.',beats:[],counter:'archer'},
 shield:{n:'Schildknechte',i:own('welt-schild',32),c:[15,0,10,20,15],men:10,s:30,does:'Halten Pfeile und Spieße aus.',beats:['spear','archer'],counter:'foot',needs:['smithy']},
 foot:{n:'Ritter zu Fuß',i:own('welt-ritter',32),c:[0,0,40,30,40],men:8,s:40,does:'Teuer und zäh, brechen Schildknechte.',beats:['shield'],counter:'spear'},
 mounted:{n:'Ritter zu Pferd',i:own('welt-reiter',32),c:[10,0,35,40,50],men:6,s:50,does:'Schnell, reiten Schützen und Schildknechte nieder.',beats:['archer','shield','sapper'],counter:'spear',needs:['smithy','grain']}};
const ORDER=['spear','archer','sapper','shield','foot','mounted'];
// Stark und schwach dürfen sich nie widersprechen: Wer schwach gegen A ist, den nennt A als Stärke
const beats=k=>T[k].beats;
const weak=k=>[T[k].counter,...ORDER.filter(o=>o!==T[k].counter&&beats(o).includes(k))];
for(const k of ORDER)if(!beats(T[k].counter).includes(k)||beats(k).includes(T[k].counter))throw new Error('Konter widersprechen sich: '+k);
const NEED={smithy:'Dafür brauchst du eine fertige Schmiede.',grain:'Dafür brauchst du ein fertiges Kornfeld.'};
const SHORTNEED={smithy:'Schmiede',grain:'Kornfeld'};
const GOODS=[['wood','Holz'],['stone','Stein'],['iron','Eisen'],['bread','Nahrung'],['coin','Münzen']],HAVE=[240,118,36,164,512];
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const price=(c,s=18)=>`<span class="azs-war-price">${c.map((n,i)=>n?`<span${n>HAVE[i]?' data-short="true"':''}>${n}${vor(GOODS[i][0],s)}</span>`:'').join('')}</span>`;
// Reihenfolge wie im Plan 4.6: erst Gebäude, dann Waren, dann Bewohner
const block=(k,has,free=14)=>{const t=T[k],n=(t.needs||[]).filter(x=>!has.includes(x)).map(x=>SHORTNEED[x]);if(n.length)return `${n.join(' und ')} ${n.length>1?'fehlen':'fehlt'}`;const m=t.c.map((v,i)=>v>HAVE[i]?`${v-HAVE[i]} ${GOODS[i][1]}`:'').filter(Boolean);if(m.length)return `Es fehlen ${m.join(', ')}`;return t.men>free?`Es fehlen ${t.men-free} freie Bewohner`:''};
const small=k=>T[k].i.replace(/(width|height)="32"/g,'$1="22"');
const vs=k=>`<span class="azs-war-vs caption"><span>stark</span>${beats(k).length?beats(k).map(small).join(''):own('folk-house',22)}<span>schwach</span>${weak(k).map(small).join('')}</span>`;
const strong=k=>beats(k).length?beats(k).map(o=>T[o].n).join(', '):'Gebäude';
const troop=(k,has,{hover=false,free}={})=>{const t=T[k],why=block(k,has,free);return `<button type="button" class="az-btn az-btn--secondary azs-war-troop${hover?' az-is-hover':''}" ${why?'aria-disabled="true" ':''}aria-label="${t.n}, ${t.men} Mann, ${words(t.c)}. ${t.does} Stark gegen ${strong(k)}, schwach gegen ${weak(k).map(o=>T[o].n).join(', ')}.${why?' Gesperrt: '+why.replace(/\.$/,'')+'.':''}"><span class="azs-war-troop__top">${t.i}<span class="azs-lines"><span class="label">${t.n} <span class="caption azs-war-men">${t.men} Mann</span></span>${price(t.c)}</span></span>${why?`<span class="azs-war-why caption">${own('welt-schloss',20)}<span>${why}</span></span>`:vs(k)}</button>`};
// Erklärung der zuletzt berührten Art
const about=(k,has=['smithy','grain'],tag='h2')=>{const t=T[k],miss=(t.needs||[]).filter(n=>!has.includes(n));return `<div class="azs-war-about"><${tag} class="title-sm">${t.n}</${tag}><p class="body">${t.does}</p>
<dl class="azs-war-dl"><dt class="caption">stark gegen</dt><dd class="label">${beats(k).length?beats(k).map(o=>`<span>${small(o)}${T[o].n}</span>`).join(''):`<span>${own('folk-house',22)}Gebäude</span>`}</dd><dt class="caption">schwach gegen</dt><dd class="label">${weak(k).map(o=>`<span>${small(o)}${T[o].n}</span>`).join('')}</dd></dl>
${miss.length?`<ul class="azs-war-miss caption">${miss.map(n=>`<li>${own('welt-schloss',20)}<span>${NEED[n]}</span></li>`).join('')}</ul>`:`<p class="caption azs-dim">${t.men} Mann, in ${t.s} Sekunden gerüstet</p>`}</div>`};
const train=(has,hover)=>`<section class="azs-game-tafel azs-war-train" aria-labelledby="train-title" data-ui><div class="azs-war-pick"><h1 class="title-sm" id="train-title">Trupp ausrüsten</h1><div class="azs-war-grid">${ORDER.map(k=>troop(k,has,{hover:k===hover})).join('\n')}</div></div>
${about(hover,has)}</section>`;

/* ---------- Kopfzeile im Augenblick „Gefecht“, 19:40: Vorräte wie Abschnitt 16, mehr Volk ---------- */
const head=()=>{const list=[res('wood','Holz','240','+6','Holz: 240, steigt um 6 je Minute'),res('stone','Stein','118','','Stein: 118'),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),res('bread','Nahrung','164','+9','Nahrung: 164, steigt um 9 je Minute'),res('coin','Münzen','512','+12','Münzen: 512, steigt um 12 je Minute'),res('population','Volk','86 von 92','','Volk: 86 von 92').replace('Ritterkarte/population','Icons/population'),res('mood','Stimmung','74&nbsp;%','','Stimmung: 74 Prozent, Gründe zeigen').replace('Ritterkarte/mood','Icons/mood-good').replace('class="az-res-btn"','class="az-res-btn azs-folk-open" aria-expanded="false"')].join('\n');
 const btn=`<button type="button" class="azs-dhead__btn azs-folk-open azs-trade-goods label" aria-expanded="false" aria-label="Waren">${own('trade-goods',30)}<span>Waren</span></button>`;
 const s=deskHead({time:'19:40'}).replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>').replace('<p class="azs-dtime',btn+'<p class="azs-dtime');
 if(!s.includes('trade-goods')||s.includes('Sommer')||!s.includes('19:40'))throw new Error('Kopfzeile');return s};
const mapBtns=`<div class="azs-drest azs-game-right"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
const news=(t,tone)=>t?deskNews({letter:'',msg:deskMsg(t,tone)}):'';

/* ---------- Truppfenster ---------- */
const bar=(share,label,goal=0)=>`<span class="azs-war-bar" role="progressbar" aria-label="${label}" aria-valuenow="${share}"><span style="width:${share}%"></span>${goal?`<i style="left:${goal}%"></i>`:''}</span>`;
const sum=a=>a.reduce((x,y)=>x.map((v,i)=>v+y[i]));
// Preis des Auffüllens wie in src/sim/refill.ts
const refill=(k,n)=>T[k].c.map(v=>v-Math.floor(v*n/T[k].men));
const FORM={
 line:['Linie','line','Ausgewogen. Umgeht den Schildwall, weicht aber dem Keil.',[100,100,100,100]],
 wedge:['Keil','wedge','Bricht die Linie. Am Schildwall läuft er sich fest.',[115,130,125,130]],
 wall:['Schildwall','shieldwall','Hält den Keil auf. Die Linie umgeht ihn.',[65,86,88,25]]};
const FACT=['Tempo','Angriff','Schaden an euch, Nahkampf','Schaden an euch, Pfeile'];
const diff=v=>v===100?'wie sonst':`${v>100?'+':'−'}${Math.abs(v-100)}&nbsp;%`;
// Gut für dich: schneller und stärker, aber weniger erlittener Schaden
const good=(i,v)=>v===100?'':(v>100)===(i<2)?'1':'-1';
const effect=k=>`<dl class="azs-war-effect">${FORM[k][3].map((v,i)=>`<dt class="body">${FACT[i]}</dt><dd class="label" data-sign="${good(i,v)}">${diff(v)}</dd>`).join('')}${k==='wedge'?'<dt class="body">Angriff auf Schildwall</dt><dd class="label" data-sign="-1">zusätzlich −22&nbsp;%</dd>':''}</dl>`;
const tipBody=(k,why)=>`<span class="az-tooltip__title title-sm">${FORM[k][0]}</span>${why?`<span class="az-tooltip__reason body">${ico('error',22)}<span>${why}</span></span>`:`<span class="body">${FORM[k][2]}</span>${effect(k)}`}`;
const tool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
const formation=({on='line',off=[],tip=''}={})=>`<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join azs-war-join">${Object.keys(FORM).map(k=>`<span class="az-tooltip-host${tip===k?' az-is-open':''}">${tool(own(FORM[k][1],30),FORM[k][0],'',`aria-pressed="${k===on}"${off.includes(k)?' aria-disabled="true"':''}`)}${tip===k?`<span class="az-tooltip azs-war-tip" role="tooltip">${tipBody(k)}</span>`:''}</span>`).join('')}</div>${kbd('F')}</div>`;
const moraleWord=(m,flees)=>flees?'flieht':m>=70?'standhaft':m>=40?'unruhig':m>=20?'wankt':'weicht';
const squad=({name,men,morale,flees=false,form={},hold=false})=>{const dead=flees?'aria-disabled="true"':'',lv=moraleWord(morale,flees);return `<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="${name}${men?', '+men:''}, Moral ${morale} Prozent, ${lv}, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">${name}</span>${men?`<span class="label">${men}</span>`:''}<span class="body"${flees?' data-flees="true"':''}>Moral ${morale}&nbsp;%, ${lv}</span></span>${ico('info',20)}</button>
${formation(flees?{on:'line',off:Object.keys(FORM)}:form)}
<div class="azs-row azs-end">${tool(own('hold',30),'Halten','H',`aria-pressed="${hold}" ${dead}`)}${tool(own('retreat',30),'Rückzug','X',dead)}${tool(own('several',30),'Mehrere','V','aria-pressed="false"')}${tool(own('group',30),'Gruppe','','aria-expanded="false"')}${shut('Auswahl aufheben')}</div>
</section>`};
const sbtn=(word,key,{on=null,off=false}={})=>deskBtn({word,key,attrs:`${on===null?'':`aria-pressed="${on}" `}${off?'aria-disabled="true"':''}`});
const strength=({dismiss=true,fill=false,filling=false,merge=false,lines,form='line',extra=''})=>`<section class="azs-game-tafel azs-war-strength" aria-label="Mannstärke" data-ui><div class="azs-row">${sbtn('Entlassen','Entf',{off:!dismiss})}${sbtn('Auffüllen','U',{on:filling,off:!fill})}${sbtn('Zusammenlegen','J',{off:!merge})}</div><div class="azs-lines azs-war-lines">${lines}</div>${extra||short(form)}</section>`;
// Nutzen und Preis der gewählten Formation, immer sichtbar
const SHORT={line:['ohne Vorteil, ohne Nachteil',''],wedge:['Angriff +30&nbsp;%, Tempo +15&nbsp;%','Schaden an euch: Pfeile +30&nbsp;%, Nahkampf +25&nbsp;%'],wall:['Schaden an euch: Pfeile −75&nbsp;%, Nahkampf −12&nbsp;%','Tempo −35&nbsp;%, Angriff −14&nbsp;%']};
const short=k=>`<div class="azs-lines azs-war-lines azs-war-form"><span class="label">In ${k==='line'?'Linie':'Formation '+FORM[k][0]}</span>${SHORT[k].filter(Boolean).map((t,i)=>`<span class="caption" data-sign="${k==='line'?'':i?'-1':'1'}">${t}</span>`).join('')}</div>`;
const full='<span class="label">Vollzählig</span>';
const missing=(list,after='')=>{const n=list.reduce((s,[k,m])=>s+T[k].men-m,0);return `<span class="label azs-war-miss1">${n===1?'Es fehlt 1 Mann':`Es fehlen ${n} Mann`}${price(sum(list.map(([k,m])=>refill(k,m))))}</span>${after}`};
if(words(refill('spear',8))!=='10 Holz, 7 Nahrung, 5 Münzen')throw new Error('Preis des Auffüllens');
const next=p=>`${bar(p,`Nächster Mann zu ${p} % gerüstet`)}<span class="caption azs-dim">Nächster Mann zu ${p}&nbsp;% gerüstet</span>`;
const hint=t=>`<p class="azs-game-hint label">${t}</p>`;
const note=(img,t,tone='')=>`<p class="azs-game-hint azs-war-note label"${tone?` data-tone="${tone}"`:''} role="status">${img}<span>${t}</span></p>`;
const ORDERS='Rechtsklick auf den Boden: bewegen. Rechtsklick auf den Gegner: angreifen.';
const UP=note(own('war-height',26),'Ihr steht höher: 20&nbsp;% mehr Schaden.','good'),DOWN=note(own('war-height',26).replace('<img ','<img class="azs-war-low" '),'Der Gegner steht höher: 20&nbsp;% mehr Schaden.','warn');
const ARMED=note(ico('weapons',26),'Bewaffnet: 10&nbsp;% mehr Schaden'),FLEES=note(own('war-flee',26),'Der Trupp flieht und hört keine Befehle.','warn');
const stack=(notes,...parts)=>`<div class="azs-game-stack azs-war-stack"><div class="azs-war-notes" data-ui>${notes}</div>
${parts.join('\n')}</div>`;
// Zeichen über dem Trupp, Lage im Weltbild 2160 x 1350
const flag=([x,y],img)=>`<svg class="azs-folk-marks" viewBox="0 0 2160 1350" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="translate(${x} ${y}) scale(1.5)"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g></svg>`;
const desk=(n,title,img,alt,msg,body,marks='')=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/war-'+img,alt,pos:'50% 50%',marks})}
${head()}
${news(...msg)}
${body}
${mapBtns}`));

/* ---------- Tafeln ---------- */
const queue=(run,p,wait,free=14)=>`<div class="azs-game-fact azs-war-queue"><span class="azs-lines"><span class="label">${run?`${run}, ${p}&nbsp;% bereit`:'Kein Auftrag'}</span>${run?bar(p,`${run}, ${p} % bereit`):''}<span class="caption azs-dim">${wait?`${wait} weiterer in der Reihe`:run?'nichts in der Reihe':'Wähle oben eine Truppe.'}</span></span>${run?close('Letzten Auftrag streichen'):''}</div><div class="azs-game-fact">${ico('population',36)}<span class="azs-lines"><span class="label"><span class="value">${free}</span> frei</span><span class="caption azs-dim">Bewohner ohne Arbeit</span></span></div>`;
const barracks=q=>`<section class="azs-game-tafel" aria-label="Waffenhaus" data-ui><button type="button" class="azs-game-name" aria-label="Waffenhaus, rüstet Bewohner zu Trupps aus, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/barracks.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">Waffenhaus</span><span class="body azs-dim">Rüstet Trupps aus</span></span>${ico('info',20)}</button>${q}<div class="azs-row azs-end">${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div></section>`;
const HOUSE='Gewähltes Waffenhaus, daneben ein Trupp Spießknechte';
const trainStack=(a,b)=>`<div class="azs-game-stack azs-war-stack">${a}\n${b}</div>`;
desk('DeskTraining','Trupp ausrüsten','barracks',HOUSE,[],trainStack(train(['smithy','grain'],'shield'),barracks(queue('Bogenschützen',40,1))));
desk('DeskTrainingLocked','Trupp ausrüsten, Gebäude fehlen','barracks',HOUSE,[],trainStack(train([],'mounted'),barracks(queue('',0,0))));
desk('DeskTroopsForm','Formation und Wirkung','form','Acht Ritter von Binsenfurt im Schildwall, gegenüber Bogenschützen von Sturmhut',[],
 stack(hint(ORDERS),strength({lines:full,form:'wall'}),squad({name:T.foot.n,men:'8 von 8 Mann',morale:82,form:{on:'wall',tip:'wall'}})));
desk('DeskTroopsHeight','Höhenvorteil','height','Acht Ritter von Binsenfurt auf einem Hügel, unten rückt Sturmhut an',[],
 stack(UP+ARMED,strength({lines:full,form:'wall'}),squad({name:T.foot.n,men:'8 von 8 Mann',morale:82,form:{on:'wall'},hold:true})),flag([690,385],'screens/icons/war-height'));
const goal='Ab 40&nbsp;% an der Burg sammelt er sich.';
desk('DeskTroopsFlee','Trupp flieht','flee','Sieben Spießknechte von Binsenfurt fliehen zum Tor, Männer von Sturmhut setzen nach',['Deine Spießknechte fliehen zur Burg.','warning'],
 stack(FLEES,strength({dismiss:false,lines:`<span class="label">Moral 17&nbsp;%</span>${bar(17,'Moral 17 %, Ziel 40 %',40)}<span class="caption azs-dim">${goal}</span>`,extra:'<div class="azs-lines azs-war-lines azs-war-form"><span class="label">Weg versperrt?</span><span class="caption azs-dim">Kommt er 30 Sekunden nicht näher,</span><span class="caption azs-dim">verlässt er das Feld.</span></div>'}),squad({name:T.spear.n,men:'7 von 12 Mann',morale:17,flees:true})),flag([830,335],'screens/icons/war-flee'));
const REFILL=strength({fill:true,filling:true,lines:missing([['spear',8]],next(60))});
const SPEAR8=squad({name:T.spear.n,men:'8 von 12 Mann',morale:71});
const RALT='Acht Spießknechte vor dem Waffenhaus, ein neuer Mann kommt mit seinem Spieß dazu';
desk('DeskTroopsRefill','Trupp auffüllen','refill',RALT,['Deine Spießknechte haben sich gesammelt.','success'],stack(hint(ORDERS),REFILL,SPEAR8));
desk('DeskTroopsMerge','Trupps zusammenlegen','merge','Zwei geschwächte Trupps Spießknechte stehen nebeneinander, beide gewählt',[],
 stack(note(own('war-rally',26),'Zusammenlegen ergibt 1 Trupp mit 11 von 12 Mann.'),strength({fill:true,merge:true,lines:missing([['spear',6],['spear',5]],'<span class="caption azs-dim">Bezahlt wird erst beim Auffüllen, je Mann.</span>')}),squad({name:'2 Trupps, 11 Mann',men:'Spießknechte',morale:64})));
write('DeskTroopsDismiss',deskPage('Auenzwist: Trupp entlassen',`<div inert="">${stage({img:'screens/war-refill',alt:RALT,pos:'50% 50%'})}
${head()}
${stack(hint(ORDERS),REFILL,SPEAR8)}
${mapBtns}</div><div class="azs-veil"></div>
<section class="azs-menuw azs-war-ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" aria-describedby="ask-text" data-ui><h1 class="title-md" id="ask-title">Spießknechte entlassen?</h1><p class="body" id="ask-text">Die Männer legen die Waffen nieder und sind wieder Bewohner. Waren bekommst du nicht zurück.</p><div class="azs-menuw__row">${deskBtn({word:'Entlassen',kind:'danger'})}${deskBtn({word:'Behalten',key:'Esc',cls:'az-is-focus'})}</div></section>`));
const WORK=(p,word,cost)=>`<span class="label">${word}</span>${bar(p,`${word}, ${p} % heil`)}<span class="caption azs-dim">${cost}</span>`;
desk('DeskSapper','Pioniere bessern aus','sapper','Zehn Pioniere bessern ein beschädigtes Waffenhaus mit Gerüst aus',[],
 stack(hint('Rechtsklick auf ein eigenes Gebäude: ausbessern oder mitbauen.'),strength({lines:full,extra:`<div class="azs-lines azs-war-lines azs-war-form">${WORK(69,'Bessert das Waffenhaus aus','1 Holz je 40 Trefferpunkte')}</div>`}),squad({name:T.sapper.n,men:'10 von 10 Mann',morale:88,form:{on:'line',off:['wedge','wall']}})));

/* ---------- Einstellungen mit Schalter „Kampfgeräusche“: Kopie von DeskSettings, die Vorlage bleibt unberührt ---------- */
{const src=fs.readFileSync(path.join(OUT,'DeskSettings.dc.html'),'utf8'),a='<h1 class="title-lg" id="set-title" tabindex="-1">Einstellungen</h1>';
 if(!src.includes(a))throw new Error('DeskSettings: Kopf fehlt');
 write('DeskSettingsSound',src.replace('Auenzwist: Einstellungen','Auenzwist: Einstellungen mit Kampfgeräuschen').replace(a,`${a}<button type="button" class="azs-set-switch azs-war-sound label" role="switch" aria-checked="true"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span>Kampfgeräusche${ico('sound-on',22)}</button>`))}

/* ---------- Übersicht aller Texte und Zustände ---------- */
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const li=(n,b)=>`<li><h3 class="caption azs-dim">${n}</h3>${b}</li>`;
const grid=(n,b)=>`<ul class="azs-folk-grid azs-folk-grid--${n}">${b}</ul>`;
const LOCK=[['Schmiede fehlt','shield',[]],['Kornfeld fehlt','mounted',['smithy']],['Waren fehlen','foot',['smithy','grain']],['Bewohner fehlen','spear',['smithy','grain'],{free:9}]];
const box=b=>`<div class="azs-lines azs-war-lines azs-war-box">${b}</div>`;
const FL=[['Auf der Flucht',box(`<span class="label">Moral 17&nbsp;%</span>${bar(17,'Moral 17 %',40)}<span class="caption azs-dim">${goal}</span>`)],['An der Burg',box(`<span class="label">Moral 31&nbsp;%</span>${bar(31,'Moral 31 %',40)}<span class="caption azs-dim">Sammelt sich an der Burg.</span><span class="label">Ab 40&nbsp;% Moral hört er wieder auf dich.</span>`)],['Weg versperrt',box('<span class="label azs-warn">'+ico('warning',20)+'Findet den Weg zur Burg nicht</span><span class="caption azs-dim">Verlässt das Feld in 0:18.</span>')]];
const STR=[['Vollzählig',box(full)],['Mann unterwegs',box(missing([['spear',8]],next(60)))],['Wartet',box(missing([['mounted',5]],`<span class="caption azs-warn">${ico('warning',20)}Wartet: Dafür fehlen Bewohner.</span>`))],['Pioniere bauen mit',box(WORK(45,'Baut mit: Wachturm','doppelt so schnell'))]];
const NOFORM=[['Bogenschützen','Bogenschützen stehen nur in Linie.','wedge'],['Pioniere','Pioniere stehen nur in Linie.','wall'],['Ritter zu Pferd','Zu Pferd gibt es keinen Schildwall.','wall']];
const tipBox=b=>`<div class="azs-war-tipbox">${b}</div>`;
const NO=[['Auffüllen','Dem Trupp fehlt niemand.'],['Auffüllen','Dafür muss der Trupp bei deiner Burg oder einem Waffenhaus stehen.'],['Zusammenlegen','Wähle dafür mindestens zwei Trupps derselben Art.'],['Zusammenlegen','Dafür müssen zwei Trupps derselben Art Männer verloren haben.'],['Entlassen','Dafür muss der Trupp bei deiner Burg stehen.'],['Alle drei, solange er flieht','Der Trupp flieht und hört keine Befehle.']];
write('WarMarks',page('Auenzwist: Truppen und Kampf, Texte und Zustände',1440,2080,`<main class="azs-folk-page azs-war-page"><h1 class="title-lg">Truppen und Kampf: Texte und Zustände</h1>
${sect('Sechs Arten',grid(3,ORDER.map(k=>`<li class="azs-war-card">${T[k].i.replace(/"32"/g,'"52"')}${about(k,undefined,'h3')}</li>`).join('')))}
${sect('Gesperrt im Waffenhaus',grid(4,LOCK.map(([n,k,h,o])=>li(n,troop(k,h,o))).join('')))}
${sect('Formationen',grid(3,Object.keys(FORM).map(k=>`<li>${tipBox(tipBody(k))}</li>`).join(''))+grid(3,NOFORM.map(([n,t,k])=>li(n,tipBox(tipBody(k,t)))).join('')))}
${sect('Hinweise über der Tafel',`<div class="azs-war-notes">${UP}${DOWN}${ARMED}${FLEES}</div>`)}
${sect('Flucht und Sammeln',grid(3,FL.map(x=>li(...x)).join('')))}
${sect('Mannstärke',grid(4,STR.map(x=>li(...x)).join('')))}
${sect('Warum ein Knopf gesperrt ist',grid(3,NO.map(([n,t])=>li(n,`<p class="body">${t}</p>`)).join('')))}
${sect('Meldungen',grid(4,[['Deine Spießknechte fliehen zur Burg.','warning'],['Deine Spießknechte haben sich gesammelt.','success'],['Deine Spießknechte haben das Feld verlassen.','warning'],['Deine Pioniere warten auf Holz.','warning']].map(m=>`<li>${deskMsg(...m)}</li>`).join('')))}
${sect('Zeichen',`<ul class="azs-war-signs">${[...ORDER.map(k=>[T[k].n,T[k].i]),['Höher',own('war-height',32)],['Flucht',own('war-flee',32)],['Sammeln',own('war-rally',32)]].map(([n,i])=>`<li>${i.replace(/"32"/g,'"48"')}${i.replace(/"32"/g,'"24"')}<span class="caption">${n}</span></li>`).join('')}</ul>`)}</main>`,'azs-desk'));
