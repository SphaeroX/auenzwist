// Bereich line (Task_08): Strecke mit zwei Griffen ziehen (Z3), gemeinsam für Weg, Palisade und Mauer
// Eigenes Stylesheet assets/ds/line.css, damit die abgenommenen Tafeln unberührt bleiben.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,close,put,page,buildBar,kbd,keys,deskBtn,stage,deskHead,deskNews,deskPage,HAMMER}=L;
save(path.join(OUT,'assets/ds/line.css'),fs.readFileSync(path.join(__dirname,'line.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+'<link rel="stylesheet" href="./assets/ds/line.css">'))};
const vor=n=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="22" height="22"/>`;
const shut=l=>close(l).replace('<button ',`<button${keys('Esc')} `);

/* ---------- Zeichen in der Welt ----------
   Punkte in Bildpunkten der Weltbilder (2160 x 1350), aus der Kamera der Szene berechnet (render-source/wege). */
const P={a:[391.500,824.300],b:[938.500,825.900],c:[1486.600,827.500],d:[939.500,826.100],e:[1571.700,658],mid:[665,825],next:[1212,826.700],bad:[1475,684]};
const chalk=(r,dash)=>[['var(--ink)',5],['var(--parchment-100)',2.500]].map(([c,w])=>`<circle r="${r}" fill="none" stroke="${c}" stroke-width="${w}"${dash?' stroke-dasharray="9 5"':''}/>`).join('');
// Griff. on: dieses Ende bewegst du. state: '', hover, drag, focus
const ARROWS='<path d="M0-6.500V6.500M-6.500 0H6.500" fill="none" stroke="var(--parchment-100)" stroke-width="2.400"/><path d="M0-11.500 4-6.500H-4ZM0 11.500-4 6.500H4ZM-11.500 0-6.500-4V4ZM11.500 0 6.500 4V-4Z" fill="var(--parchment-100)"/>';
const grip=([x,y],{on=false,state='',k=1.500}={})=>`<g transform="translate(${x} ${y}) scale(${k})">${state==='focus'?'<circle r="24" fill="none" stroke="var(--parchment-100)" stroke-width="9"/><circle r="24" fill="none" stroke="var(--focus-color)" stroke-width="3"/>':''}${state==='hover'?chalk(on?25:21,true):''}${state==='drag'?chalk(25):''}${on?`<circle r="18" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="15" fill="var(--woad-${state==='drag'?900:600})"/>${ARROWS}`:'<circle r="13" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="5.500" fill="var(--woad-600)"/>'}</g>`;
// Zeichen über der Strecke, wie auf dem Bauplatz: Haken oder Kreuz, nie nur Farbe
const flag=([x,y],ok,k=1.500)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${ok?'Icons/success':'screens/icons/welt-verboten'}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
const marks=s=>`<svg class="azs-line-marks" viewBox="0 0 2160 1350" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;

/* ---------- Band „Strecke“, ersetzt rechts die Bauzeile ---------- */
const LINES={way:['Weg','Holz','wood'],pale:['Palisade','Holz','wood'],wall:['Mauer','Stein','stone']};
const place=({line='way',len,cost,text,ok=true})=>{const [name,good,icon]=LINES[line];return `<div class="azs-game-place" role="group" aria-label="${name} ziehen"><div class="azs-game-place__head"><span class="title-sm">${name}</span><span class="azs-game-preis label"><span>${len} m, ${cost} ${good}</span>${vor(icon)}</span></div>
<p class="azs-game-ok body${ok?'':' azs-line-bad'}" role="status">${ico(ok?'success':'error',24)}<span>${text}</span></p>
<div class="azs-game-place__row">${deskBtn({icon:own('move',24),word:'Ende wechseln',key:'R'})}${deskBtn({word:'Fertig',key:'Esc'})}</div>
${deskBtn({icon:HAMMER,word:name+' bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:ok?'':'aria-disabled="true"'})}</div>`};
const FREE='Freie Strecke, Träger und Trupps gehen hier schneller.';

// Bauleiste mit der Kachel „Weg“ an erster Stelle. Die Mauer rückt hinter den Pfeil
const TILE=`<li data-cat="versorgung"><button type="button" class="az-build-tile " aria-label="Weg, kostet 5 Holz je 20 Meter" aria-pressed="true"><span class="az-build-art" style="--az-s:0.6;--az-t:0.4"><img src="./assets/Ritterkarte/way.jpg" alt=""/></span><span class="az-build-name name">Weg</span><span class="az-build-cost caption"><span class="az-build-lang">5 Holz je 20 m</span><span class="az-build-kurz"><span>5<img src="./assets/Ritterkarte/wood.svg" alt="" width="18" height="18"/></span></span></span></button></li>`;
let bar=buildBar().replace('<ul class="az-build-tiles">',`<ul class="az-build-tiles">${TILE}`).replace(/<button type="button" class="az-close"/,`<button${keys('Esc')} type="button" class="az-close"`);
bar=bar.replace(/<li data-cat="verteidigung">(?:(?!<\/li>)[\s\S])*Mauer, kostet[\s\S]*?<\/li>/,'');
if(!bar.includes('way.jpg')||bar.includes('Mauer, kostet'))throw new Error('Bauleiste: Kachel „Weg“ fehlt oder Mauer noch da');

const right=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
const head=wood=>deskHead().replace('Holz: 240','Holz: '+wood).replace('<span class="value">240</span>',`<span class="value">${wood}</span>`);
const board=(title,{img,alt,svg,wood=240,hint='Linksklick oder Pfeiltasten setzen das Ende.',...p})=>deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt,pos:'50% 100%',marks:marks(svg)})}
${head(wood)}
${deskNews()}
<div class="azs-game-dock"><div class="azs-game-over"><p class="azs-game-hint label" data-ui>${hint}</p>${right('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${bar}
${place(p)}</section></div>`,'azs-desk--play azs-game-bau');

write('DeskWay',board('Weg ziehen',{img:'way-free',alt:'Geplanter Weg von 20 Metern auf der Wiese am Fluss, blau umrandet und in fünf Felder geteilt',svg:flag(P.mid,true)+grip(P.a)+grip(P.b,{on:true}),len:20,cost:5,text:FREE}));
write('DeskWayBlocked',board('Weg gesperrt',{img:'way-blocked',alt:'Geplanter Weg, der in ein Fachwerkhaus führt. Die letzten zwei Felder sind rot schraffiert',svg:flag(P.bad,false)+grip(P.d)+grip(P.e,{on:true}),len:28,cost:7,ok:false,text:'Der Weg kreuzt ein Gebäude.'}));
write('DeskWayNext',board('Weg weiterziehen',{img:'way-next',alt:'Links ein Weg im Bau zwischen Pflöcken und Schnur, rechts schließt das nächste geplante Stück an',svg:flag(P.next,true)+grip(P.b)+grip(P.c,{on:true}),wood:235,hint:'Der Weg ist im Bau. Zieh weiter oder drück „Fertig“.',len:20,cost:5,text:FREE}));

/* ---------- Weg gewählt und Rückfrage ---------- */
const chosen=`${stage({img:'screens/way-selected',alt:'Fertiger Weg am Fluss mit Trägern. Das linke Stück ist mit heller Linie umrandet',pos:'50% 100%'})}
${head(230)}
${deskNews()}
<section class="azs-game-tafel" aria-label="Weg" data-ui>
<button type="button" class="azs-game-name" aria-label="Weg, hier geht es schneller voran, Erklärung öffnen"><span class="azs-game-bild azs-line-bild"><img src="./assets/Ritterkarte/way.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">Weg</span><span class="body azs-dim">Hier geht es schneller voran</span></span>${ico('info',20)}</button>
<div class="azs-game-fact"><span class="label"><span class="value">20</span> m lang</span></div>
<div class="azs-row azs-end"><button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="false" aria-disabled="true" aria-label="Vorrang, gesperrt: Hier arbeitet niemand."><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>
</section>
${right()}`;
write('DeskWaySelected',deskPage('Auenzwist: Weg gewählt',chosen,'azs-desk--play azs-line-chosen'));
write('DeskWayDemolish',deskPage('Auenzwist: Weg abreißen',`<div inert="">${chosen}</div><div class="azs-veil"></div>
<section class="azs-menuw azs-line-ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" aria-describedby="ask-text" data-ui><h1 class="title-md" id="ask-title">Weg abreißen?</h1><p class="body" id="ask-text">Träger und Trupps gehen hier dann wieder langsamer. Du&nbsp;erhältst 2 Holz zurück.</p><div class="azs-menuw__row">${deskBtn({word:'Weg abreißen',kind:'danger'})}${deskBtn({word:'Weg behalten',key:'Esc',cls:'az-is-focus'})}</div></section>`,'azs-desk--play azs-line-chosen'));

/* ---------- Zeichen und Zustände ---------- */
const pc=v=>v.toFixed(3)+'%';
const crop=(img,[x,y,w,h],alt,svg='')=>`<div class="azs-line-shot" style="aspect-ratio:${w}/${h}"><img src="./assets/screens/${img}.jpg" alt="Standbild: ${alt}" style="width:${pc(216000/w)};left:${pc(-x/w*100)};top:${pc(-y/h*100)}"/>${svg?`<svg viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${svg}</svg>`:''}</div>`;
const fig=(shot,name,note)=>`<li>${shot}<h3 class="label">${name}</h3><p class="body azs-dim">${note}</p></li>`;
const G=[['Anderes Ende','Ruht. Klick oder R macht es zum aktiven Ende.',{}],['Aktives Ende','Folgt Klick, Ziehen und Pfeiltasten.',{on:true}],['Zeiger darauf','Gestrichelter Ring, Zeiger wird zur Hand.',{on:true,state:'hover'}],['Zeiger auf dem anderen','Gleicher Ring, die Größe bleibt.',{state:'hover'}],['Wird gezogen','Fester Ring, dunkler Kern.',{on:true,state:'drag'}],['Tastaturfokus','Roter Ring um das aktive Ende.',{on:true,state:'focus'}]];
const grips=G.map(([n,t,o])=>fig(crop('way-free',[790,726,296,200],'Ende eines geplanten Weges',grip(P.b,o)),n,t)).join('');
// Umriss mit Strichen: Zeiger darüber, wie bei Gebäuden (WorldMarks)
const RIM='M932.400 792.100 1487.700 793.700 1505 862.800 925.300 861.100Z';
const dash=[['var(--ink)',7],['var(--parchment-100)',4]].map(([c,w])=>`<path d="${RIM}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="26 14"/>`).join('');
const W=[340,700,640,250];
const STATES=[fig(crop('way-free',W,'Geplantes Stück, blau umrandet',flag(P.mid,true)),'Geplant, frei','Blaue Felder und Haken'),fig(crop('way-blocked',[1130,560,512,200],'Geplantes Stück führt in ein Haus',flag(P.bad,false,1.200)),'Geplant, gesperrt','Nur die gesperrten Felder sind rot schraffiert, auch durch Häuser hindurch'),fig(crop('way-next',W,'Weg im Bau zwischen Pflöcken und Schnur'),'Im Bau','Pflöcke und Schnur, wirkt noch nicht'),fig(crop('way-selected',[960,700,640,250],'Fertiger Weg mit Fahrspuren'),'Fertig','Heller Erdweg mit Fahrspuren'),fig(crop('way-selected',[960,700,640,250],'Fertiger Weg, gestrichelt umrandet',dash),'Zeiger darüber','Gestrichelte Linie, wie bei Gebäuden'),fig(crop('way-selected',W,'Fertiger Weg, mit fester Linie umrandet'),'Gewählt','Feste Linie um das ganze Stück')].join('');
const B=[['Weg, frei',{len:20,cost:5,text:FREE}],['Weg, zum Teil schon gebaut',{len:32,cost:5,text:'12 m liegen schon und kosten nichts.'}],['Weg, Ware fehlt',{len:60,cost:15,ok:false,text:'Es fehlen 3 Holz.'}],['Weg, nichts Neues',{len:20,cost:0,ok:false,text:'Hier liegt schon ein Weg.'}],['Palisade, frei (Task_13, Preis offen)',{line:'pale',len:20,cost:40,text:'Freie Strecke.'}],['Mauer, Ware fehlt (Task_13)',{line:'wall',len:20,cost:140,ok:false,text:'Es fehlen 22 Stein.'}]];
write('LineMarks',page('Auenzwist: Strecke ziehen, Zeichen und Zustände',1440,1490,`<main class="azs-line-page"><h1 class="title-lg">Strecke ziehen: Zeichen und Zustände</h1>
<section><h2 class="title-md">Griffe</h2><ul class="azs-line-grid azs-line-grid--6">${grips}</ul></section>
<section><h2 class="title-md">Strecke in der Welt</h2><ul class="azs-line-grid azs-line-grid--3">${STATES}</ul></section>
<section><h2 class="title-md">Band</h2><ul class="azs-line-grid azs-line-grid--3 azs-line-bands">${B.map(([n,o])=>`<li><h3 class="label azs-dim">${n}</h3>${place(o)}</li>`).join('')}</ul></section></main>`,'azs-desk'));
