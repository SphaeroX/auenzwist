// Bereich wall (Task_13): Palisade, Mauer, Tor und Mauerturm bauen, wählen, besetzen, ausbessern und verlieren
// Eigenes Stylesheet assets/ds/wall.css, dazu folk.css, trade.css, war.css und line.css. Vorhandene Tafeln bleiben unberührt.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,crest,res,close,put,page,kbd,keys,deskBtn,stage,deskHead,deskNews,deskMsg,deskPage,deskRest,HAMMER}=L;
save(path.join(OUT,'assets/ds/wall.css'),fs.readFileSync(path.join(__dirname,'wall.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+['folk','trade','war','line','wall'].map(c=>`<link rel="stylesheet" href="./assets/ds/${c}.css">`).join('')))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const shut=l=>close(l).replace('<button ',`<button${keys('Esc')} `);

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const w=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/wall-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
const GATE='<path d="M2.500 29.500V3H7V6H11V3H14V6H18V3H21V6H25V3H29.500V29.500Z" fill="#B9AF98"/><path d="M8 29.500V17C8 12.500 12 10 16 9.500C20 10 24 12.500 24 17V29.500Z" fill="#2A211B"/><path class="az-fine" d="M2.500 12H7M2.500 18H6M2.500 24H6M25 12H29.500M26 18H29.500M26 24H29.500" stroke="#7D745F"/>';
w('gate-open','Tor offen',GATE+'<path d="M8 29.500V17C8 14.700 9 13 10.500 11.800V27.500ZM24 29.500V17C24 14.700 23 13 21.500 11.800V27.500Z" fill="#A9794A"/><path d="M11.500 28.500V11.300C13 10.300 14.500 9.800 16 9.500C17.500 9.800 19 10.300 20.500 11.300V28.500Z" fill="#F4EBD6"/>');
w('gate-shut','Tor zu',GATE+'<path d="M8 29.500V17C8 12.500 12 10 16 9.500C20 10 24 12.500 24 17V29.500Z" fill="#A9794A"/><path d="M12 11.500V29M16 9.800V29M20 11.500V29M8 17H24M8 23H24" stroke="#4A3626" stroke-width="1.500"/>');
w('gate-auto','Tor selbsttätig',GATE+'<path d="M8 29.500V17C8 14 10 11.800 12.200 10.700V28ZM24 29.500V17C24 14 22 11.800 19.800 10.700V28Z" fill="#A9794A"/><path d="M11 15H21V21C21 25 18.500 27 16 28C13.500 27 11 25 11 21Z" fill="#27496D"/><path d="M13.300 20.500L15.300 22.800L19 17.800" stroke="#F4EBD6" stroke-width="1.700"/>');
w('mend','Ausbessern','<path d="M2 29.500V15H9.500V12.500H13L15 17L18.500 19.500L21 16L23.500 14V11H30V29.500Z" fill="#B9AF98"/><path class="az-fine" d="M2 20H15M2 25H30M19 20H30M8 15V20M12 20V25M22 20V25M6 25V29.500M17 25V29.500M26 25V29.500" stroke="#7D745F"/><path d="M12.500 3H22V8H12.500Z" fill="#A4ACAE"/><path d="M17 8V15.500" stroke-width="3"/><path d="M17 8V15.500" stroke="#A9794A" stroke-width="1.700"/>');
w('fall','Eingestürzt','<path d="M2 29.500V8H5V5H8V8H9.500L11 15L9 20L12.500 25L11 29.500ZM30 29.500V8H27V5H24V8H22.500L21 14L23.500 19L20 24L22 29.500Z" fill="#B9AF98"/><path d="M9 29.500L11.500 25.500H15L16.500 23L20 25L22.500 29.500Z" fill="#8F8570"/><path d="M16 4V18M12.300 14.300L16 18.300L19.700 14.300" stroke="#8E2A23" stroke-width="2"/><path class="az-fine" d="M2 14H9M2 21H8M24 14H30M24 21H30" stroke="#7D745F"/>');
w('cover','Deckung','<path d="M2 29.500V15H9V20H14V15H21V20H30V29.500Z" fill="#B9AF98"/><path class="az-fine" d="M2 24.500H30M8 24.500V29.500M16 20V24.500M22 24.500V29.500" stroke="#7D745F"/><path d="M9.500 14C9.500 9.500 9.500 8 14.500 8S19.500 9.500 19.500 14Z" fill="#A4ACAE"/><path d="M29.500 3L22.500 10M22 6.500L22 10.500L26 10.500" stroke="#8E2A23" stroke-width="1.800"/>');

/* ---------- Werte aus dem Plan. Kosten je Stück: Holz, Stein. Ein Stück ist ein Feld von 4 m ---------- */
const GOODS=[['wood','Holz'],['stone','Stein']],HAVE=[320,340];
const PART={
 pale:{n:'Palisade',img:'palisade',c:[4,0],hp:600,s:2,h:3,walk:false,line:true},
 paleGate:{n:'Palisadentor',img:'palisadeGate',c:[12,0],hp:450,s:5,h:3,walk:false},
 wall:{n:'Mauer',img:'wall',c:[0,28],hp:2400,s:6,h:5,walk:true,line:true},
 gate:{n:'Tor',img:'gate',c:[15,40],hp:1600,s:10,h:5,walk:true},
 tower:{n:'Mauerturm',img:'wallTower',c:[10,60],hp:3200,s:12,h:8,walk:true}};
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const times=(c,n)=>c.map(v=>v*n),half=c=>c.map(v=>Math.floor(v/2));
if(words(times(PART.wall.c,5))!=='140 Stein'||words(times(PART.pale.c,5))!=='20 Holz'||words(half(times(PART.wall.c,5)))!=='70 Stein')throw new Error('Preise weichen vom Plan ab');
const price=(c,s=16)=>`<span class="azs-folk-price">${c.map((n,i)=>n?`<span>${n}${vor(GOODS[i][0],s)}</span>`:'').join('')}</span>`;
const STAGE=['Unversehrt','Beschädigt','Brüchig','Eingestürzt'];
const stageOf=(hp,max)=>hp<=0?3:hp*3<=max?2:hp*3<=max*2?1:0;

/* ---------- Kopfzeile im Augenblick „Mauerbau“, 22:00 ---------- */
const head=({time='22:00',have=HAVE}={})=>{const list=[res('wood','Holz',have[0],'+6',`Holz: ${have[0]}, steigt um 6 je Minute`),res('stone','Stein',have[1],'+8',`Stein: ${have[1]}, steigt um 8 je Minute`),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),res('bread','Nahrung','164','+9','Nahrung: 164, steigt um 9 je Minute'),res('coin','Münzen','512','+12','Münzen: 512, steigt um 12 je Minute'),res('population','Volk','86 von 92','','Volk: 86 von 92').replace('Ritterkarte/population','Icons/population'),res('mood','Stimmung','74&nbsp;%','','Stimmung: 74 Prozent, Gründe zeigen').replace('Ritterkarte/mood','Icons/mood-good').replace('class="az-res-btn"','class="az-res-btn azs-folk-open" aria-expanded="false"')].join('\n');
 const btn=`<button type="button" class="azs-dhead__btn azs-folk-open azs-trade-goods label" aria-expanded="false" aria-label="Waren">${own('trade-goods',30)}<span>Waren</span></button>`;
 const s=deskHead({time}).replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>').replace('<p class="azs-dtime',btn+'<p class="azs-dtime');
 if(!s.includes('trade-goods')||s.includes('Sommer')||!s.includes(time))throw new Error('Kopfzeile');return s};
const mapBtns=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;

/* ---------- Zeichen in der Welt, Punkte in Bildpunkten der Weltbilder (2160 x 1350) aus der Kamera der Szene ---------- */
const P=JSON.parse(fs.readFileSync(path.join(__dirname,'wall-points.json'),'utf8'));
const ARROWS='<path d="M0-6.500V6.500M-6.500 0H6.500" fill="none" stroke="var(--parchment-100)" stroke-width="2.400"/><path d="M0-11.500 4-6.500H-4ZM0 11.500-4 6.500H4ZM-11.500 0-6.500-4V4ZM11.500 0 6.500 4V-4Z" fill="var(--parchment-100)"/>';
const grip=([x,y],on)=>`<g transform="translate(${x} ${y}) scale(1.5)">${on?`<circle r="18" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="15" fill="var(--woad-600)"/>${ARROWS}`:'<circle r="13" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="5.500" fill="var(--woad-600)"/>'}</g>`;
const flag=([x,y],img)=>`<g transform="translate(${x} ${y}) scale(1.5)"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
// Umriss des gewählten Stücks unter der Brustwehr, die Linie am Boden steckt im Weltbild
const RIM=[['var(--ink)',7],['var(--parchment-100)',4]].map(([c,b])=>`<path d="M${P.selected.rim.map(q=>q.join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="${b}" stroke-linejoin="round"/>`).join('');
const OK='Icons/success',NO='screens/icons/welt-verboten',WARN='Icons/warning';
const marks=(s,fit='xMidYMax')=>`<svg class="azs-line-marks" viewBox="0 0 2160 1350" preserveAspectRatio="${fit} slice" aria-hidden="true">${s}</svg>`;

/* ---------- Bauleiste: Rubrik „Verteidigung“ mit sechs von 26 Kacheln ---------- */
const per=' je 20 m';
const TILES=[['palisade','Palisade',price(times(PART.pale.c,5)),words(times(PART.pale.c,5))+' je 20 Meter',per],['wall','Mauer',price(times(PART.wall.c,5)),words(times(PART.wall.c,5))+' je 20 Meter',per],
 ['gate','Tor',`<span class="azs-wall-from">ab</span>${price(PART.paleGate.c)}`,`${words(PART.paleGate.c)} in der Palisade, ${words(PART.gate.c).replace(', ',' und ')} in der Mauer`,''],['wallTower','Mauerturm',price(PART.tower.c),words(PART.tower.c),''],
 ['barracks','Waffenhaus',price([50,40]),'50 Holz, 40 Stein',''],['tower','Wachturm',price([20,50]),'20 Holz, 50 Stein','']];
const tile=([k,n,c,aria,p],on)=>`<li><button type="button" class="az-build-tile" aria-label="${n}, kostet ${aria}" aria-pressed="${on}"><span class="az-build-art"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="az-build-name name">${n}</span><span class="az-build-cost caption">${c}${p?`<span>${p}</span>`:''}</span></button></li>`;
const bar=pick=>`<div class="az-build" data-open="true"><div class="az-build-panel"><div class="az-build-cats" role="group" aria-label="Kategorie">${['Alle','Versorgung','Handwerk','Handel','Verteidigung'].map(c=>`<button type="button" class="az-build-cat label" aria-pressed="${c==='Verteidigung'}">${c}</button>`).join('')}</div><ul class="az-build-tiles azs-folk-tiles azs-trade-tiles azs-wall-tiles" data-few="true" style="--n:${TILES.length}">${TILES.map(t=>tile(t,t[0]===pick)).join('')}</ul>${shut('Bauen schließen')}</div></div>`;

/* ---------- Band rechts ---------- */
const status=(text,tone)=>`<p class="azs-game-ok body${tone==='error'?' azs-line-bad':tone==='warning'?' azs-wall-warn':''}" role="status">${ico(tone,24)}<span>${text}</span></p>`;
const cost=c=>c.map((v,i)=>v?`<span>${v} ${GOODS[i][1]}</span>${vor(GOODS[i][0])}`:'').join('');
const drag=(k,n,text,tone='success')=>{const t=PART[k];return `<div class="azs-game-place" role="group" aria-label="${t.n} ziehen"><div class="azs-game-place__head"><span class="title-sm">${t.n}</span><span class="azs-game-preis label"><span>${n*4} m, ${words(times(t.c,n))}</span>${vor(t.c[0]?'wood':'stone')}</span></div>
${status(text,tone)}
<div class="azs-game-place__row">${deskBtn({icon:own('move',24),word:'Ende wechseln',key:'R'})}${deskBtn({word:'Fertig',key:'Esc'})}</div>
${deskBtn({icon:HAMMER,word:t.n+' bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:tone==='error'?'aria-disabled="true"':''})}</div>`};
const set=(k,text,tone='success')=>{const t=PART[k];return `<div class="azs-game-place" role="group" aria-label="${t.n} setzen"><div class="azs-game-place__head"><span class="title-sm">${t.n}</span><span class="azs-game-preis label">${cost(t.c)}</span></div>
${status(text,tone)}
<div class="azs-game-place__row">${deskBtn({word:'Fertig',key:'Esc',cls:'azs-wall-only'})}</div>
${deskBtn({icon:HAMMER,word:(k==='tower'?'Turm':'Tor')+' bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:tone==='error'?'aria-disabled="true"':''})}</div>`};
const build=(n,title,img,alt,svg,pick,hint,panel)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/wall-'+img,alt,pos:'50% 100%',marks:svg?marks(svg):''})}
${head()}
<div class="azs-game-dock"><div class="azs-game-over"><p class="azs-game-hint label" data-ui>${hint}</p>${mapBtns('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${bar(pick)}
${panel}</section></div>`,'azs-desk--play azs-game-bau'));
const PULL='Linksklick oder Pfeiltasten setzen das Ende.';
const LOCKED='Von hier führt kein Weg hinaus. Setz ein Tor.';

build('DeskWallTiles','Mauern im Bauband','calm','Dorf hinter einer fertigen Steinmauer mit Tor und zwei Ecktürmen','','','Zieh Mauern erst, wenn deine Wirtschaft läuft.','');
build('DeskWall','Mauer ziehen','free','Geplante Mauer von 20 Metern, blau gezeichnet, schließt rechts an ein fertiges Tor an',flag(P.free.mid,OK)+grip(P.free.a)+grip(P.free.b,true),'wall',PULL,drag('wall',5,'Freie Strecke.'));
build('DeskWallBlocked','Palisade gesperrt','blocked','Geplante Palisade, die in ein Fachwerkhaus führt. Die letzten zwei Felder sind rot schraffiert',flag(P.blocked.mid,NO)+grip(P.blocked.a)+grip(P.blocked.b,true),'palisade',PULL,drag('pale',7,'Die Palisade kreuzt ein Gebäude.','error'));
build('DeskWallRing','Warnung vor dem Einsperren','ring','Mauerring um das Dorf, die letzte Lücke von 12 Metern über dem Weg ist blau geplant',flag(P.ring.mid,WARN)+grip(P.ring.a)+grip(P.ring.b,true),'wall',PULL,drag('wall',3,LOCKED,'warning'));
build('DeskWallGate','Tor setzen','gate','Geplantes Tor, blau gezeichnet, sitzt in der Mauer über dem Weg',flag(P.gate.mid,OK),'gate','Linksklick setzt das Tor. Pfeiltasten wandern von Stück zu Stück.',set('gate','Gerades Stück, das Tor passt.'));
build('DeskWallTower','Mauerturm setzen','tower','Geplanter Rundturm, blau gezeichnet, sitzt auf der Ecke der Mauer',flag(P.tower.mid,OK),'wallTower','Linksklick setzt den Turm. Pfeiltasten wandern von Stück zu Stück.',set('tower','Auf der Ecke der Mauer.'));

/* ---------- Gewählt: Mauer, Tor, Turm ---------- */
const hbar=(share,label)=>`<span class="azs-war-bar" role="progressbar" aria-label="${label}" aria-valuenow="${share}"><span style="width:${share}%"></span></span>`;
const hp=(now,max,note='Trefferpunkte')=>{const s=stageOf(now,max);return `<div class="azs-game-fact azs-wall-hp"><span class="azs-lines"><span class="label" data-stage="${s}">${STAGE[s]}</span>${hbar(Math.round(now/max*100),`${now} von ${max} Trefferpunkten`)}<span class="caption azs-dim">${now} von ${max} ${note}</span></span></div>`};
const fact=(a,b)=>`<div class="azs-game-fact"><span class="azs-lines"><span class="label">${a}</span><span class="caption azs-dim">${b}</span></span></div>`;
const nameBtn=(k,sub)=>{const t=PART[k];return `<button type="button" class="azs-game-name" aria-label="${t.n}, ${sub}, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${t.img}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${t.n}</span><span class="body azs-dim">${sub}</span></span>${ico('info',20)}</button>`};
const PRIO=`<button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="false" aria-disabled="true" aria-label="Vorrang, gesperrt: Hier arbeitet niemand."><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>`;
const ends=prio=>`<div class="azs-row azs-end">${prio?PRIO:''}${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>`;
const tafel=(n,b)=>`<section class="azs-game-tafel" aria-label="${n}" data-ui>${b}</section>`;
const hint=t=>`<p class="azs-game-hint label">${t}</p>`;
const note=(img,t,tone='')=>`<p class="azs-game-hint azs-war-note label"${tone?` data-tone="${tone}"`:''} role="status">${img}<span>${t}</span></p>`;
const stack=(notes,...parts)=>`<div class="azs-game-stack azs-war-stack"><div class="azs-war-notes" data-ui>${notes}</div>
${parts.join('\n')}</div>`;
const desk=(n,title,img,alt,body,{svg='',news='',right=mapBtns(),low=false}={})=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/wall-'+img,alt,pos:low?'50% 100%':'50% 50%',marks:svg?marks(svg,low?'xMidYMax':'xMidYMid'):''})}
${head()}
${news}
${body}
${right}`));
const MODE={auto:['Selbsttätig','Deine Leute gehen durch, Feinde nie.'],open:['Offen','Jeder kann hindurch, auch Feinde.'],shut:['Zu','Niemand kann hindurch, auch deine Leute nicht.']};
const modes=on=>`<div class="azs-wall-mode" role="group" aria-label="Torstellung, wechseln mit R"><div class="azs-join">${Object.keys(MODE).map(k=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool" aria-pressed="${k===on}">${own('wall-gate-'+k,30)}<span class="label">${MODE[k][0]}</span></button>`).join('')}</div>${kbd('R')}</div>`;

desk('DeskWallSelected','Mauer gewählt','selected','Fertige Steinmauer, das Stück rechts vom Tor ist am Fuß mit heller Linie umrandet',stack('',tafel('Mauer',nameBtn('wall','Trägt Trupps, 5 m hoch')+hp(2400,2400,'am schwächsten Stück')+fact('<span class="value">20</span> m lang','5 Stück')+ends(true))),{svg:RIM});
desk('DeskGate','Tor gewählt','gate-auto','Gewähltes Tor mit hochgezogenem Fallgatter, ein Träger geht hindurch, zwei Wachen stehen davor',stack(note(own('wall-gate-auto',26),MODE.auto[0]+': '+MODE.auto[1]),tafel('Tor',nameBtn('gate','In der Steinmauer')+hp(1600,1600)+modes('auto')+ends(false))));
desk('DeskTower','Mauerturm mit Besatzung','crew','Gewählter Mauerturm, vier Bogenschützen stehen oben, weitere auf der Mauer daneben',stack('',tafel('Mauerturm',nameBtn('tower','Trägt Schützen, 8 m hoch')+hp(3200,3200)+`<div class="azs-game-fact">${own('bow',36)}<span class="azs-lines"><span class="label"><span class="value">4</span> von 4 Mann</span><span class="caption azs-dim">Bogenschützen</span></span></div>`+fact('<span class="value">34</span> m weit','6 m mehr als am Boden')+ends(false))));

/* ---------- Trupp auf der Mauer, Ausbessern, Einsturz ---------- */
const tool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
const NOROOM='Auf der Mauer ist kein Platz dafür.';
const FORMS=[['line','Linie'],['wedge','Keil'],['shieldwall','Schildwall']];
const tip=(t,why)=>`<span class="az-tooltip azs-war-tip" role="tooltip"><span class="az-tooltip__title title-sm">${t}</span><span class="az-tooltip__reason body">${ico('error',22)}<span>${why}</span></span></span>`;
const formation=(off,open)=>`<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join azs-war-join">${FORMS.map(([i,n])=>`<span class="az-tooltip-host${open===n?' az-is-open':''}">${tool(own(i,30),n,'',`aria-pressed="${n==='Linie'}"${off.includes(n)?' aria-disabled="true"':''}`)}${open===n?tip(n,NOROOM):''}</span>`).join('')}</div>${kbd('F')}</div>`;
const squad=({name,men,morale,off,open='',hold=false})=>`<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="${name}, ${men}, Moral ${morale} Prozent, standhaft, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">${name}</span><span class="label">${men}</span><span class="body">Moral ${morale}&nbsp;%, standhaft</span></span>${ico('info',20)}</button>
${formation(off,open)}
<div class="azs-row azs-end">${tool(own('hold',30),'Halten','H',`aria-pressed="${hold}"`)}${tool(own('retreat',30),'Rückzug','X')}${tool(own('several',30),'Mehrere','V','aria-pressed="false"')}${tool(own('group',30),'Gruppe','','aria-expanded="false"')}${shut('Auswahl aufheben')}</div>
</section>`;
const sbtn=(word,key,o='')=>deskBtn({word,key,attrs:o});
const strength=extra=>`<section class="azs-game-tafel azs-war-strength" aria-label="Mannstärke" data-ui><div class="azs-row">${sbtn('Entlassen','Entf','aria-disabled="true"')}${sbtn('Auffüllen','U','aria-pressed="false" aria-disabled="true"')}${sbtn('Zusammenlegen','J','aria-disabled="true"')}</div><div class="azs-lines azs-war-lines"><span class="label">Vollzählig</span></div><div class="azs-lines azs-war-lines azs-war-form">${extra}</div></section>`;
const UP=note(own('war-height',26),'Ihr steht höher: 20&nbsp;% mehr Schaden.','good');
desk('DeskWallTop','Trupp auf der Mauer','top','Zehn Bogenschützen stehen auf der Mauer hinter den Zinnen, eine Linie auf der Wiese zeigt ihre Reichweite, dahinter wartet Sturmhut',
 stack(UP+note(own('wall-cover',26),'Zinnen: halber Schaden durch Pfeile von unten.','good'),strength('<span class="label">Auf der Mauer</span><span class="caption" data-sign="1">Reichweite 34 m statt 28 m</span><span class="caption azs-dim">4 Mann je 4 m Mauer</span>'),squad({name:'Bogenschützen',men:'10 von 10 Mann',morale:84,off:['Linie','Keil','Schildwall'],open:'Schildwall',hold:true})),{svg:flag(P.top.mid,'screens/icons/war-height')});
const MENDP=30,mendHp=2400*MENDP/100;
if(stageOf(mendHp,2400)!==2)throw new Error('Stufe passt nicht zum Bild');
desk('DeskWallMend','Pioniere bessern die Mauer aus','mend','Zehn Pioniere bessern eine brüchige Mauer aus, zwei stehen auf einem Gerüst an der Bresche',
 stack(hint('Rechtsklick auf eine beschädigte Mauer: ausbessern.'),strength(`<span class="label">Bessert die Mauer aus</span>${hbar(MENDP,`Mauer, ${MENDP} % heil`)}<span class="caption azs-dim">1 Stein je 40 Trefferpunkte</span>`),squad({name:'Pioniere',men:'10 von 10 Mann',morale:88,off:['Keil','Schildwall']})),{svg:flag(P.mend.mid,'screens/icons/wall-mend'),low:true});
const FALL='Deine Mauer ist eingestürzt. Hier kommen Feinde durch.';
desk('DeskWallFall','Mauer eingestürzt','fall','Bresche neben dem Tor, Staub steigt auf, Männer von Sturmhut stürmen auf den Schutt zu, dahinter ein Schildwall von Binsenfurt','',{svg:flag(P.fall.mid,'screens/icons/wall-fall'),news:deskNews({letter:'',msg:deskMsg(FALL,'warning')}),right:deskRest()});

/* ---------- Übersicht ---------- */
const pc=v=>v.toFixed(3)+'%';
const crop=(img,[x,y,W,H],alt)=>`<div class="azs-line-shot" style="aspect-ratio:${W}/${H}"><img src="./assets/screens/wall-${img}.jpg" alt="Standbild: ${alt}" style="width:${pc(216000/W)};left:${pc(-x/W*100)};top:${pc(-y/H*100)}"/></div>`;
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const grid=(n,b,c='')=>`<ul class="azs-folk-grid azs-folk-grid--${n} ${c}">${b}</ul>`;
const fig=(shot,name,text)=>`<li>${shot}<h3 class="label">${name}</h3><p class="body azs-dim">${text}</p></li>`;
const li=(n,b)=>`<li><h3 class="caption azs-dim">${n}</h3>${b}</li>`;
const card=k=>{const t=PART[k];return `<li><span class="az-build-art"><img src="./assets/Ritterkarte/${t.img}.jpg" alt=""/></span><h3 class="title-sm">${t.n}</h3><dl>${[[t.line?'je Stück (4 m)':'Preis',words(t.c)],['Trefferpunkte',t.hp],['Bauzeit',t.s+' s'],['Höhe',t.h+' m'],['Begehbar',t.walk?'ja':'nein']].map(([a,b])=>`<dt class="body azs-dim">${a}</dt><dd class="label">${b}</dd>`).join('')}</dl></li>`};
const LIMIT=['Mehr als zwei Drittel der Trefferpunkte.','Höchstens zwei Drittel. Zinnen fehlen, erste Risse.','Höchstens ein Drittel. Die Krone bricht aus.','Keine Trefferpunkte. Der Schutt ist begehbar.'];
const ask=(t,b,a,c)=>`<div class="azs-wall-box"><p class="title-sm">${t}</p><p class="body">${b}</p><p class="caption azs-dim">„${a}“, „${c}“</p></div>`;
const back=(k,n=1)=>words(half(times(PART[k].c,n))).replace(', ',' und ');
write('WallMarks',page('Auenzwist: Mauern, Texte und Zustände',1440,3600,`<main class="azs-folk-page azs-war-page azs-wall-page"><h1 class="title-lg">Mauern: Texte und Zustände</h1>
${sect('Fünf Teile',`<ul class="azs-folk-grid azs-wall-parts">${['pale','paleGate','wall','gate','tower'].map(card).join('')}</ul>`)}
${sect('Schaden an der Mauer',grid(4,P.stages.stone.map((b,i)=>fig(crop('stages',b,`Steinmauer, ${STAGE[i].toLowerCase()}`),STAGE[i],LIMIT[i])).join('')))}
${sect('Schaden an der Palisade',grid(4,P.stages.wood.map((b,i)=>fig(crop('stages',b,`Palisade, ${STAGE[i].toLowerCase()}`),STAGE[i],['Alle Stämme stehen.','Einzelne Spitzen sind abgeschlagen.','Stämme wanken, der Riegel ist gebrochen.','Die Stämme liegen, der Weg ist frei.'][i])).join('')))}
${sect('Torstellung',grid(3,Object.keys(MODE).map(k=>fig(crop('gate-'+k,P.gateCrop,`Tor, ${MODE[k][0].toLowerCase()}`),MODE[k][0],MODE[k][1]+(k==='shut'?' Schließt erst, wenn niemand im Tor steht.':k==='auto'?' So steht jedes neue Tor.':''))).join('')))}
${sect('Hang, Ecke, Aufgang',grid(3,fig(crop('slope',P.slopeCrop,'Mauer und Palisade folgen einem Hügel'),'Am Hang','Krone und Fuß folgen dem Boden, ohne Stufen und Lücken.')+fig(crop('calm',P.cornerCrop,'Rundturm schließt die Ecke der Mauer'),'Ecke','Jede Ecke schließt sich selbst. Ein Turm darf darauf stehen.')+fig(crop('top',P.stairCrop,'Steintreppe an der Innenseite der Mauer'),'Aufgang','Entsteht von selbst: am Tor, am Turm und an jedem sechsten Stück.')))}
${sect('Band beim Bauen',grid(3,[['Mauer, Stein fehlt',drag('wall',5,'Es fehlen 22 Stein.','error')],['Mauer über Wasser',drag('wall',5,'Hier braucht es ein Wassertor.','error')],['Palisade, frei',drag('pale',5,'Freie Strecke.')],['Tor an der Ecke',set('gate','Ein Tor braucht ein gerades Stück Mauer.','error')],['Tor auf einem Tor',set('gate','Hier steht schon ein Tor.','error')],['Tor in der Palisade',set('paleGate','Gerades Stück, das Tor passt.')],['Turm ohne Mauer',set('tower','Setz den Turm auf eine Steinmauer.','error')],['Lücke im Ring',drag('wall',3,LOCKED,'warning')]].map(x=>li(...x)).join('')))}
${sect('Gewähltes Stück',grid(4,[['Unversehrt',hp(2400,2400)],['Beschädigt',hp(1300,2400)],['Brüchig',hp(720,2400)],['Im Bau',fact('Im Bau, noch 0:18','20 m, 5 Stück')]].map(x=>li(...x)).join('')))}
${sect('Befehl geht nicht',`<div class="azs-war-notes">${['Reiter kommen nicht auf die Mauer.','Auf eine Palisade kann niemand steigen.','Diese Mauer ist unversehrt.','Hier oben ist kein Platz mehr.'].map(t=>note(ico('error',26),t,'warn')).join('')}</div>`)}
${sect('Meldungen',grid(3,[[FALL,'warning'],['Dein Tor ist eingestürzt. Hier kommen Feinde durch.','warning'],['Deine Mauer wird angegriffen.','warning'],['3 Mann sind mit der Mauer gestürzt.','warning'],['Deine Pioniere warten auf Stein.','warning'],['Die Mauer ist ausgebessert.','success']].map(m=>`<li>${deskMsg(...m)}</li>`).join('')))}
${sect('Rückfrage vor dem Abreißen',grid(4,[ask('Mauer abreißen?',`Hier steht dann nichts mehr im Weg. Du erhältst ${back('wall',5)} zurück.`,'Mauer abreißen','Mauer behalten'),ask('Palisade abreißen?',`Hier steht dann nichts mehr im Weg. Du erhältst ${back('pale',5)} zurück.`,'Palisade abreißen','Palisade behalten'),ask('Tor abreißen?',`In der Mauer bleibt eine Lücke. Du erhältst ${back('gate')} zurück.`,'Tor abreißen','Tor behalten'),ask('Mauerturm abreißen?',`In der Mauer bleibt eine Lücke. Du erhältst ${back('tower')} zurück.`,'Turm abreißen','Turm behalten')].map(b=>`<li>${b}</li>`).join(''),'azs-wall-asks'))}
${sect('Zeichen',`<ul class="azs-war-signs">${[['Selbsttätig','gate-auto'],['Offen','gate-open'],['Zu','gate-shut'],['Ausbessern','mend'],['Eingestürzt','fall'],['Deckung','cover']].map(([n,i])=>`<li>${own('wall-'+i,48)}${own('wall-'+i,24)}<span class="caption">${n}</span></li>`).join('')}</ul>`)}</main>`,'azs-desk'));
