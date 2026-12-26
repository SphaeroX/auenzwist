// Bereich folk (Task_09): Stimmungsfenster, Bauleiste mit 14 Kacheln, Fenster von Käserei, Brunnen, Festwiese und Wohnhaus
// Eigenes Stylesheet assets/ds/folk.css, damit die abgenommenen Tafeln unberührt bleiben.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,res,close,put,page,kbd,keys,deskBtn,stage,deskNews,deskMsg,deskHead,deskTab,deskPage,deskRest,HAMMER}=L;
save(path.join(OUT,'assets/ds/folk.css'),fs.readFileSync(path.join(__dirname,'folk.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+'<link rel="stylesheet" href="./assets/ds/folk.css">'))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const shut=l=>close(l).replace('<button ',`<button${keys('Esc')} `);

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const w=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/folk-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
w('water','Wasser','<path d="M6 13H26L23.800 29H8.200Z" fill="#7A5736"/><path d="M11 13L12 29M16 13V29M21 13L20 29" stroke-width=".7"/><path d="M6.300 16.500H25.700L25.300 19H6.700ZM7.700 25.500H24.300L24 27.700H8Z" fill="#4B5054"/><path d="M6 13C6 10.300 26 10.300 26 13C26 15.700 6 15.700 6 13Z" fill="#27496D"/><path d="M6.500 12.500C7 -.500 25 -.500 25.500 12.500" stroke="#2A211B" stroke-width="1.700"/><path class="az-fine" d="M10.500 12.700q2 -.900 4 0t4 0" stroke="#D5DEE2" stroke-width=".8"/>');
w('house','Geborgenheit','<path d="M7 16H25V29H7Z" fill="#E8DCC0"/><path d="M16 3.500L2.500 16.500L5 18.800L16 8.300L27 18.800L29.500 16.500Z" fill="#8C7549"/><path d="M7 16.900L16 8.300L25 16.900V17.500H7Z" fill="#E8DCC0"/><path d="M13 29V21.500H19V29Z" fill="#4A3626"/><path d="M7.700 17V29M24.300 17V29M7 21H13M19 21H25M10 21L8 28M22 21L24 28" stroke="#6B4A2E" stroke-width="1.500"/><path class="az-fine" d="M12 9.500l-2 2M9 12.300l-2 2M20 9.500l2 2M23 12.300l2 2" stroke="#4A3626" stroke-width=".6"/>');
w('company','Geselligkeit','<path d="M21.500 12H25.500C29 12 29 23 25.500 23H21.500" stroke="#4A3626" stroke-width="2.400"/><path d="M7 9H22L23 29H6Z" fill="#8B6239"/><path d="M11 9L10.500 29M15 9V29M19 9L19.500 29" stroke-width=".7"/><path d="M6.800 12.500H22.200L22.400 15H6.600ZM6.200 24.500H22.900L23 27H6Z" fill="#4B5054"/><path d="M6.300 9.500C4.500 6 8 4.500 9.500 6C10.500 3 14.500 3 15.500 5.300C17.500 3.300 20.500 4 20.300 6.300C23 6 23.800 8.500 22.500 9.700C17 11.300 11 11.300 6.300 9.500Z" fill="#F2E7CB"/>');
w('feast','Fest','<path d="M10.500 21L7 30.500L11 28.500L13 31L15.500 23Z" fill="#8E2A23"/><path d="M21.500 21L25 30.500L21 28.500L19 31L16.500 23Z" fill="#27496D"/><circle cx="16" cy="13" r="8.800" stroke="#2A211B" stroke-width="6.300"/><circle cx="16" cy="13" r="8.800" stroke="#5D7A35" stroke-width="4.700"/><path class="az-fine" d="M16 2.700l1.500 3M23.300 5.700l-1 3.200M26.300 13l-3.200 .8M23.300 20.300l-3 -1.300M8.700 20.300l1.300 -3M5.700 13l3 -1.300M8.700 5.700l3.200 .8" stroke="#33421F" stroke-width=".9"/><circle cx="16" cy="21.700" r="2" fill="#C99A45"/><circle cx="8.300" cy="9" r="1.300" fill="#8E2A23"/><circle cx="23.700" cy="9" r="1.300" fill="#8E2A23"/>');
w('vegetables','Gemüse','<path d="M22 13C24 8 23 4.500 20.500 2.500C19.500 6 19.500 9 20.800 13ZM23 13C27.500 11.500 30 8.500 29.500 5C26 6 23 8.500 21.500 12Z" fill="#5D7A35"/><path d="M18.500 12C23 11 26.500 14 25 18.500C22 22 13 26.500 7.500 30C9.500 24 13.500 14.500 18.500 12Z" fill="#B0652F"/><path class="az-fine" d="M15.500 16.500l3 1.500M13 21l3 1.300M20.500 14.500l2 1.500M11 25l2 .8" stroke="#4A3626" stroke-width=".6"/><circle cx="9.500" cy="16" r="7.500" fill="#7F9A4B"/><path d="M9.500 23.500C7 19 7 13 9.500 8.500C12 13 12 19 9.500 23.500ZM2.300 14C5 14.500 7 16.500 8 19.500M16.700 14C14 14.500 12 16.500 11 19.500" stroke-width=".8"/>');

/* ---------- Kopfzeile wie im Spiel: sieben Einträge, nur die Partiezeit ---------- */
const MOODS={good:'mood-good',medium:'mood-medium',bad:'mood-bad'};
const goods=o=>({food:['164','+9'],folk:'48 von 54',mood:92,level:'good',wood:['240','+6'],coins:['512','+12'],...o});
const change=d=>d?(d[0]==='+'?`, steigt um ${d.slice(1)} je Minute`:`, fällt um ${d.slice(1)} je Minute`):'';
const head=(o={},open=false)=>{const g=goods(o);
 const list=[res('wood','Holz',g.wood[0],g.wood[1],'Holz: '+g.wood[0]+change(g.wood[1])),res('stone','Stein','118','','Stein: 118'),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),
  g.food[0]==='0'?res('bread','Nahrung','0','','Nahrung: 0, leer').replace('<li class="az-res-item">','<li class="az-res-item" data-state="empty">').replace('<span>Nahrung</span>','<span>Nahrung</span><span class="az-res-state">leer</span>'):res('bread','Nahrung',...g.food,'Nahrung: '+g.food[0]+change(g.food[1])),
  res('coin','Münzen',...g.coins,'Münzen: '+g.coins[0]+change(g.coins[1])),res('population','Volk',g.folk,'','Volk: '+g.folk).replace('Ritterkarte/population','Icons/population'),
  res('mood','Stimmung',g.mood+'&nbsp;%','',`Stimmung: ${g.mood} Prozent, Gründe zeigen`).replace('Ritterkarte/mood','Icons/'+MOODS[g.level]).replace('class="az-res-btn"',`class="az-res-btn azs-folk-open" aria-expanded="${open}"`)].join('\n');
 const s=deskHead().replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>');
 if(!s.includes('Icons/'+MOODS[g.level])||s.includes('Sommer'))throw new Error('Kopfzeile');return s};

/* ---------- Stimmungsfenster ---------- */
const num=n=>`<td class="value" data-sign="${Math.sign(n)}">${n<0?'−'+-n:'+'+n}</td>`;
const NEED={food:['Essen',ico('bread',32)],home:['Geborgenheit',own('folk-house',32)],company:['Geselligkeit',own('folk-company',32)]};
const RATE={good:['gut','success'],fair:['mäßig','warning'],poor:['schlecht','error']};
const need=(k,rate,note)=>`<li>${NEED[k][1]}<span class="azs-lines"><span class="label">${NEED[k][0]}</span><span class="caption azs-folk-rate" data-rate="${rate}">${ico(RATE[rate][1],18)}${RATE[rate][0]}</span><span class="caption azs-dim">${note}</span></span></li>`;
const moveLine=(text,tone='calm')=>`<p class="azs-folk-move label" data-tone="${tone}" role="status">${ico(tone==='warn'?'warning':'population',28)}<span>${text}</span></p>`;
const LEVEL={good:'Dein Volk ist zufrieden.',medium:'Dein Volk ist unentschlossen.',bad:'Dein Volk ist unzufrieden.'};
// top: höchstens drei Gründe [Text, Punkte], rest: [Text, Summe] oder null
const moodWindow=({mood,level,trend='',move,top,rest,needs,help})=>{const sum=50+top.reduce((a,t)=>a+t[1],0)+(rest?rest[1]:0);if(sum!==mood)throw new Error(`Stimmung ${mood}, Summe ${sum}`);if(top.length>3||top.some((t,i)=>i&&Math.abs(t[1])>Math.abs(top[i-1][1])))throw new Error('Reihenfolge der Gründe');
 return `<section class="azs-game-mapp azs-folk-mood" role="dialog" aria-labelledby="mood-title" data-ui>
<header>${ico(MOODS[level],48)}<div><h1 class="title-md" id="mood-title" tabindex="-1">Stimmung ${mood}&nbsp;%</h1><p class="body">${LEVEL[level]}${trend?` <span class="azs-dim">${trend}</span>`:''}</p></div></header>
${moveLine(...move)}
<table class="azs-game-tab2 azs-folk-sum"><caption class="label">Gründe</caption><tbody>
<tr><th scope="row" class="body">Grundwert</th><td class="value">50</td></tr>
${top.map(([t,n])=>`<tr><th scope="row" class="body">${t}</th>${num(n)}</tr>`).join('\n')}
${rest?`<tr class="azs-folk-rest"><th scope="row" class="body">${rest[0]}</th>${num(rest[1])}</tr>`:''}</tbody>
<tfoot><tr><th scope="row" class="label">Stimmung</th><td class="value">${mood}</td></tr></tfoot></table>
<ul class="azs-folk-needs" aria-label="Bedürfnisse">${needs.map(n=>need(...n)).join('')}</ul>
<p class="azs-folk-help body"><span class="label">Was hilft</span>${help}</p>
${shut('Stimmung schließen')}</section>`};
const GOOD={mood:92,level:'good',move:['Neue Bewohner ziehen zu. 6 Betten sind frei.'],top:[['Fisch, Gemüse und Käse',20],['Die Schenke ist offen',8],['Volle Vorräte',6]],rest:['Übriges: Fest und Wasser',8],needs:[['food','good','3 Speisen'],['home','fair','Wasser fehlt'],['company','good','Schenke, Fest']],help:'Baue noch einen Brunnen. 3 Häuser haben kein Wasser.'};
const MEDIUM={mood:51,level:'medium',move:['Niemand zieht zu, alle Betten sind belegt.'],top:[['Die Schenke ist offen',8],['Trauer um Gefallene',-5],['4 Leute ohne Bett',-4]],rest:['Übriges: Wasser',2],needs:[['food','fair','nur Fisch'],['home','poor','4 ohne Bett'],['company','fair','nur Schenke']],help:'Baue ein Wohnhaus. 4 Leute haben kein Bett.'};
const BAD={mood:27,level:'bad',trend:'Die Stimmung sinkt auf 19&nbsp;%.',move:['Bewohner ziehen fort.','warn'],top:[['Es fehlt an Nahrung',-27],['Die Schenke ist offen',8],['6 Leute ohne Bett',-6]],rest:['Übriges: Wasser',2],needs:[['food','poor','Hunger'],['home','poor','6 ohne Bett'],['company','fair','nur Schenke']],help:'Stille zuerst den Hunger. Baue einen Fischer oder einen Garten.'};
const news=(letter,msg)=>deskNews({letter,msg}).replace('class="azs-dnews"','class="azs-dnews azs-folk-beside"');
const moodBoard=(n,title,img,alt,h,win,nw)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt})}
${head({...h,mood:win.mood,level:win.level},true)}
${nw}
${moodWindow(win)}
${deskRest()}`,'azs-desk--play azs-game-main'));
moodBoard('DeskMood','Stimmung gut','folk-calm','Dorf vor der Burg mit Käserei, Brunnen und Festwiese',{},GOOD,news('tab',deskMsg()));
const VILLAGE='Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn';
moodBoard('DeskMoodMedium','Stimmung mittel','desk-calm',VILLAGE,{food:['28','+2'],folk:'34 von 30'},MEDIUM,'');
moodBoard('DeskMoodBad','Stimmung schlecht','desk-calm',VILLAGE,{food:['0',''],folk:'36 von 30',coins:['512','+4']},BAD,news('',deskMsg('Bewohner ziehen fort.','warning')));

/* ---------- Bauleiste mit 14 Kacheln ---------- */
const TILES=[['way','Weg',[5],'je 20 m'],['house','Wohnhaus',[25]],['woodcutter','Holzfäller',[15]],['fisher','Fischer',[20]],['garden','Garten',[20]],['dairy','Käserei',[40,15]],['well','Brunnen',[10,20]],['quarry','Steinbruch',[25]],['ironMine','Eisengrube',[30,15]],['storehouse','Lagerhaus',[40,20]],['tavern','Schenke',[35,20,20]],['green','Festwiese',[30,0,10]],['barracks','Waffenhaus',[50,40]],['tower','Wachturm',[20,50]]];
const GOODS=[['wood','Holz'],['stone','Stein'],['coin','Münzen']];
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const price=(c,s=16)=>`<span class="azs-folk-price">${c.map((n,i)=>n?`<span>${n}${vor(GOODS[i][0],s)}</span>`:'').join('')}</span>`;
const tile=([k,n,c,per],on)=>`<li><button type="button" class="az-build-tile" aria-label="${n}, kostet ${words(c)}${per?' '+per:''}" aria-pressed="${on}"><span class="az-build-art"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="az-build-name name">${n}</span><span class="az-build-cost caption">${price(c)}${per?` <span>${per}</span>`:''}</span></button></li>`;
const bar=pick=>`<div class="az-build" data-open="true"><div class="az-build-panel"><div class="az-build-cats" role="group" aria-label="Kategorie">${['Alle','Versorgung','Handwerk','Handel','Verteidigung'].map((c,i)=>`<button type="button" class="az-build-cat label" aria-pressed="${!i}">${c}</button>`).join('')}</div><ul class="az-build-tiles azs-folk-tiles">${TILES.map(t=>tile(t,t[0]===pick)).join('')}</ul>${shut('Bauen schließen')}</div></div>`;
const place=(k,text,tone='success')=>{const [,n,c]=TILES.find(t=>t[0]===k);return `<div class="azs-game-place azs-folk-place" role="group" aria-label="${n} platzieren"><div class="azs-game-place__head"><span class="title-sm">${n}</span><span class="azs-game-preis label">${c.map((v,i)=>v?`<span>${v} ${GOODS[i][1]}</span>${vor(GOODS[i][0])}`:'').join('')}</span></div>
<p class="azs-game-ok body" role="status">${ico(tone,24)}<span>${text}</span></p>
<div class="azs-game-place__row">${deskBtn({icon:own('rotate',24),word:'Drehen',key:'R'})}${deskBtn({word:'Abbrechen',key:'Esc'})}</div>
${deskBtn({icon:HAMMER,word:n+' bauen',key:'Eingabe',kind:'',cls:'az-btn--block'})}</div>`};
const mapBtns=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
// Zeichen über der Welt, Punkte in Bildpunkten der Weltbilder (2160 x 1350), aus der Kamera der Szene berechnet
const flag=([x,y],img,k=1.500)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
const marks=s=>`<svg class="azs-folk-marks" viewBox="0 0 2160 1350" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
const SUPPLIED=[[1228,404],[1585,440]].map(p=>flag(p,'screens/icons/folk-water',1.300)).join('');
const build=(n,title,img,alt,svg,h,hint,pick,panel)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt,pos:'50% 100%',marks:svg?marks(svg):''})}
${head(h)}
${deskNews()}
<div class="azs-game-dock"><div class="azs-game-over">${hint?`<p class="azs-game-hint label" data-ui>${hint}</p>`:'<span></span>'}${mapBtns('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${bar(pick)}
${panel}</section></div>`,'azs-desk--play azs-game-bau'));
build('DeskFolkTiles','Bauen, alle Gebäude','folk-calm','Dorf vor der Burg mit Käserei, Brunnen und Festwiese','',{},'','','');
build('DeskFolkBuild','Brunnen bauen','folk-plan','Blaue Vorschau eines Bauplatzes am Dorf. Eine helle Linie zeigt, wie weit das Wasser reicht',flag([999.800,850.300],'Icons/success')+SUPPLIED,{mood:90},'Linksklick auf den Bauplatz baut.','well',place('well','Guter Platz, Wasser für 2 Häuser.'));

/* ---------- Gebäudefenster ---------- */
const fact=(img,label,note='',warn=false)=>`<div class="azs-game-fact">${img}<span class="azs-lines"><span class="label">${label}</span>${note?`<span class="caption ${warn?'azs-warn':'azs-dim'}">${warn?ico('warning',20):''}${note}</span>`:''}</span></div>`;
const v=n=>`<span class="value">${n}</span>`;
const crew=(a,b)=>`<div class="azs-game-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',32).repeat(a)}${own('worker-missing',32).repeat(b-a)}<span class="label">${a} von ${b}</span></span>${a<b?`<span class="caption azs-warn">${ico('warning',20)}${b-a} Arbeiter fehl${b-a>1?'en':'t'}</span>`:'<span class="caption azs-dim">voll besetzt</span>'}</span></div>`;
const FACTS={
 dairy:['Käserei','Macht Käse aus Milch',fact(ico('cheese',40),v(14)+' Käse je Minute','bei voller Besetzung 21')+crew(2,3)],
 well:['Brunnen','Wasser für Häuser in der Nähe',fact(own('folk-water',40),v(2)+' Häuser versorgt','3 Häuser ohne Wasser',true)],
 green:['Festwiese','Hier feiert dein Volk',fact(own('folk-feast',40),v('+6')+' Stimmung','wirkt noch 3:10')+fact(own('game-zeit',32),'Nächstes Fest in 2:10','kostet 12 Nahrung')],
 house:['Wohnhaus','Hier wohnt dein Volk',fact(ico('population',40),v(8)+' von 8 Bewohnern','voll belegt')+fact(own('folk-water',40),'Wasser','aus dem Brunnen')]};
const panel=k=>{const [n,does,facts]=FACTS[k],works=k==='dairy';return `<section class="azs-game-tafel" aria-label="${n}" data-ui>
<button type="button" class="azs-game-name" aria-label="${n}, ${does}, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${n}</span><span class="body azs-dim">${does}</span></span>${ico('info',20)}</button>
${facts}
<div class="azs-row azs-end"><button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="false" ${works?'aria-label="Vorrang"':'aria-disabled="true" aria-label="Vorrang, gesperrt: Hier arbeitet niemand."'}><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>
</section>`};
const chosen=(n,k,alt,svg='')=>write(n,deskPage('Auenzwist: '+FACTS[k][0],`${stage({img:'screens/folk-'+k,alt,pos:'50% 100%',marks:svg?marks(svg):''})}
${head()}
${deskNews()}
${panel(k)}
${mapBtns()}`));
chosen('DeskDairy','dairy','Gewählte Käserei mit Käselaiben unter dem Schutzdach');
chosen('DeskWell','well','Gewählter Brunnen am Dorf, eine helle Linie zeigt seine Reichweite',SUPPLIED);
chosen('DeskGreen','green','Gewählte Festwiese mit Kranzbaum, Tafeln und Bannern');
chosen('DeskHouse','house','Gewähltes Wohnhaus mit Strohdach');

/* ---------- Übersicht aller Texte und Zustände ---------- */
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const item=(b,note)=>`<li>${b}<p class="caption azs-dim">${note}</p></li>`;
const MOVES=[['Neue Bewohner ziehen zu. 6 Betten sind frei.','','ab 45&nbsp;%, freie Betten, kein Feind, kein Hunger'],['Niemand zieht zu, alle Betten sind belegt.','','ab 45&nbsp;%'],['Niemand zieht zu, solange Feinde im Land sind.','','ab 45&nbsp;%'],['Niemand zieht zu, solange dein Volk hungert.','','ab 45&nbsp;%'],['Niemand zieht zu. Ab 45&nbsp;% kommen wieder Leute.','','35 bis 44&nbsp;%'],['Bewohner wollen fortziehen.','warn','unter 35&nbsp;%, die ersten 20 Sekunden'],['Bewohner ziehen fort.','warn','unter 35&nbsp;%, danach'],['Wer kein Bett hat, zieht bald fort.','warn','ab 35&nbsp;%, mehr Bewohner als Betten'],['Nur die Treuesten bleiben.','warn','unter 35&nbsp;%, noch 6 Bewohner ohne Waffen']];
const HELP=['Stille zuerst den Hunger. Baue einen Fischer oder einen Garten.','Stille zuerst den Hunger. Gib Fischer und Garten Vorrang.','Der Garten wird gebaut. Bald gibt es Gemüse.','Neue Nahrung ist unterwegs. Der Hunger lässt bald nach.','Führe einen Trupp zur Burg und entlasse ihn. Soldaten essen mit.','Es reicht noch nicht für alle. Baue dazu eine Käserei.','Baue ein Wohnhaus. 4 Leute haben kein Bett.','Baue einen Garten. Er bringt eine zweite Speise.','Baue eine Schenke.','Baue noch einen Brunnen. 3 Häuser haben kein Wasser.','Baue eine Käserei. Sie bringt eine dritte Speise.','Baue eine Festwiese.','Lege mehr Nahrung zurück, dann gibt es ein Fest.','Baue ein Wohnhaus, dann ziehen neue Bewohner zu.','Für dein Volk ist gesorgt.'];
const tip=(t,rows)=>`<div class="azs-folk-tip caption"><p class="label">${t}</p>${rows}</div>`;
const kinds=[['Fisch',ico('fish',22),62],['Gemüse',own('folk-vegetables',22),48],['Käse',ico('cheese',22),54]].map(([n,i,a])=>`<li>${i}<span>${n}</span><b>${a}</b></li>`).join('');
const VAR=[['Käserei, Lager voll',`<div class="azs-game-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',32).repeat(3)}<span class="label">3 von 3</span></span><span class="caption azs-warn">${ico('warning',20)}Steht still: Lager voll</span></span></div>`],['Brunnen, alle versorgt',fact(own('folk-water',40),v(5)+' Häuser versorgt','alle Häuser haben Wasser')],['Brunnen, zu weit weg',fact(own('folk-water',40),v(0)+' Häuser versorgt','kein Haus in der Nähe',true)],['Festwiese, zu wenig Nahrung',fact(own('folk-feast',40),'Kein Fest','es fehlen 18 Nahrung',true)],['Festwiese, Feinde',fact(own('folk-feast',40),'Kein Fest','Feinde sind im Land',true)],['Festwiese, Fest beginnt gleich',fact(own('folk-feast',40),v('+0')+' Stimmung','steigt nach dem Fest auf +6')],['Wohnhaus, Betten frei',fact(ico('population',40),v(5)+' von 8 Bewohnern','3 Betten sind frei')],['Wohnhaus ohne Wasser',fact(own('folk-water',40),'Kein Wasser','Brunnen fehlt',true)]];
const PLACE=[['well','Guter Platz, Wasser für 2 Häuser.','success'],['well','Guter Platz, aber kein Haus in der Nähe.','warning'],['well','Hier ist schon für Wasser gesorgt.','warning'],['well','Wasser für 2 Häuser, verbaut aber einen Weg.','success'],['green','Verbaut einen Weg. Eine Festwiese genügt für den Ort.','success'],['green','Guter Platz. Eine Festwiese genügt für den Ort.','success'],['dairy','Guter Platz.','success']];
write('FolkMarks',page('Auenzwist: Volk und Stimmung, Texte und Zustände',1440,2000,`<main class="azs-folk-page"><h1 class="title-lg">Volk und Stimmung: Texte und Zustände</h1>
${sect('Zuzug und Wegzug',`<ul class="azs-folk-grid azs-folk-grid--3">${MOVES.map(([t,o,n])=>item(moveLine(t,o||'calm'),n)).join('')}</ul>`)}
${sect('Was hilft, der erste zutreffende Satz gilt',`<ol class="azs-folk-grid azs-folk-grid--2 azs-folk-list body">${HELP.map(t=>`<li>${t}</li>`).join('')}</ol>`)}
${sect('Bedürfnisse',`<ul class="azs-folk-needs azs-folk-needs--all">${[['food','good','2 Speisen'],['home','good','Bett und Wasser'],['company','good','Schenke, Fest'],['food','fair','nur Fisch'],['home','fair','Wasser fehlt'],['company','fair','nur Schenke'],['food','poor','Hunger'],['home','poor','4 ohne Bett'],['company','poor','kein Treffpunkt']].map(n=>need(...n)).join('')}</ul>`)}
${sect('Gebäudefenster, weitere Zustände',`<ul class="azs-folk-grid azs-folk-grid--4">${VAR.map(([n,f])=>`<li><h3 class="caption azs-dim">${n}</h3><div class="azs-folk-facts">${f}</div></li>`).join('')}</ul>`)}
${sect('Bauband',`<ul class="azs-folk-grid azs-folk-grid--4 azs-folk-bands">${PLACE.map(p=>`<li>${place(...p)}</li>`).join('')}</ul>`)}
${sect('Hinweise in der Kopfzeile',`<div class="azs-folk-tips">${tip('Nahrung',`<ul>${kinds}<li><span></span><span>Burgvorrat</span><b>0</b></li></ul><p>Dein Volk verbraucht 32 je Minute.</p><p>Verschiedene Speisen heben die Stimmung.</p>`)}${tip('Volk',`<p>48 Bewohner, Wohnraum für 54. 12 davon stehen unter Waffen, 0 sind frei für neue Trupps.</p><p class="azs-warn">${ico('warning',20)}3 Arbeiter fehlen im Ort.</p>`)}<ul class="azs-folk-icons">${[['water','Wasser'],['house','Geborgenheit'],['company','Geselligkeit'],['feast','Fest'],['vegetables','Gemüse']].map(([i,n])=>`<li>${own('folk-'+i,48)}${own('folk-'+i,24)}<span class="caption">${n}</span></li>`).join('')}</ul></div>`)}</main>`,'azs-desk'));
