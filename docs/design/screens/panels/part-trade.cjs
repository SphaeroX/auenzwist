// Bereich trade (Task_10): Marktfenster, Warenübersicht, Bauleiste mit 22 Kacheln, Fenster von Mühle, Schmiede und Anlegestelle
// Eigenes Stylesheet assets/ds/trade.css, dazu folk.css. Abgenommene Tafeln bleiben unberührt.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,res,close,put,page,kbd,keys,deskBtn,stage,deskNews,deskMsg,deskHead,deskPage,deskRest,HAMMER,arrow}=L;
save(path.join(OUT,'assets/ds/trade.css'),fs.readFileSync(path.join(__dirname,'trade.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">',css=n=>`<link rel="stylesheet" href="./assets/ds/${n}.css">`;
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+css('folk')+css('trade')))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const shut=l=>close(l).replace('<button ',`<button${keys('Esc')} `);

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const w=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/trade-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
w('goods','Waren','<path d="M3 14H19V29H3Z" fill="#A9794A"/><path d="M3 14H19V17.500H3ZM3 25.500H19V29H3Z" fill="#7A5736"/><path d="M5 17.500L17 25.500M17 17.500L5 25.500" stroke="#7A5736" stroke-width="2.200"/><path d="M20 29C17.800 25 19 20 22.500 17.500H26.500C30 20 31 25 29 29Z" fill="#D8C79A"/><path d="M22.500 17.500C21.500 15.500 22 14 23 13.500L24.500 14.800L26 13.500C27 14 27.500 15.500 26.500 17.500Z" fill="#D8C79A"/><path d="M22 17.700H27" stroke="#6B4A2E" stroke-width="1.500"/><ellipse cx="9.500" cy="9" rx="6.500" ry="5" fill="#8E2A23"/><ellipse cx="5.200" cy="9" rx="2.200" ry="4.300" fill="#C98F7D"/><path class="az-fine" d="M5.200 7a1 2 0 1 0 .1 0M9 5.500h5M9 12.500h5M23 21v5M26 21v5" stroke="#4A3626" stroke-width=".6"/>');
w('raft','Floß','<path d="M3 18H29M4 21.500H30M3 25H29" stroke-width="4.400"/><path d="M3 18H29M4 21.500H30M3 25H29" stroke="#A9794A" stroke-width="2.800"/><path d="M8 15.500V27M24 15.500V27" stroke-width="1.700"/><path d="M10 15.500V9.500H16V15.500Z" fill="#D8AC55"/><path d="M16.500 15.500V11.500C16.500 10 22 10 22 11.500V15.500Z" fill="#8E2A23"/><path d="M10 12.500H16" stroke-width=".7"/><path d="M29 3L25 16" stroke-width="1.700"/><path d="M2 30C5 28 7 31.500 10 30S15 31.500 18 30S23 31.500 26 30" stroke="#27496D" stroke-width="1.600"/>');
w('market','Markt','<path d="M5 12V29M27 12V29" stroke="#4A3626" stroke-width="1.800"/><path d="M4 21H28V26H4Z" fill="#A9794A"/><path d="M6.500 5H25.500L30 13H2Z" fill="#E8DCC0"/><path d="M6.500 5H10.300L7.600 13H2ZM14.100 5H17.900L18.800 13H13.200ZM21.700 5H25.500L30 13H24.400Z" fill="#8E2A23"/><path d="M2 13C2 16 7.600 16 7.600 13C7.600 16 13.200 16 13.200 13C13.200 16 18.800 16 18.800 13C18.800 16 24.400 16 24.400 13C24.400 16 30 16 30 13" fill="#E8DCC0"/><circle cx="10" cy="19.300" r="1.800" fill="#D8AC55"/><circle cx="14" cy="19.300" r="1.800" fill="#D8AC55"/><path d="M19 21V17.500H24V21Z" fill="#7A5736"/><path class="az-fine" d="M4 23.500H28" stroke="#4A3626" stroke-width=".6"/>');

/* ---------- Waren und Preise. Formel aus dem Plan: ein Los sind 10 Stück ---------- */
const WARES={wood:['Holz',8,vor('wood',28),240],stone:['Stein',13,vor('stone',28),118],iron:['Eisen',30,vor('iron',28),36],food:['Nahrung',10,vor('bread',28),164],grain:['Korn',15,ico('grain',28),0],flour:['Mehl',38,ico('flour',28),4],flax:['Flachs',15,ico('flax',28),52],cloth:['Tuch',70,ico('cloth',28),28],tools:['Werkzeug',38,ico('tools',28),6],weapons:['Waffen',38,ico('weapons',28),12]};
const buy=(m,p)=>Math.ceil(10*m*(120+8*Math.max(p,0))/100),sell=(m,p)=>Math.floor(10*m*(55+4*Math.min(p,0))/100),raftPay=(m,n)=>Math.floor(n*m*85/100);
if(buy(8,0)!==96||buy(70,10)!==1400||sell(30,-10)!==45||raftPay(70,20)!==1190)throw new Error('Preisformel weicht vom Plan ab');
const n1000=n=>String(n).replace(/(\d)(?=(\d{3})+$)/g,'$1.');

/* ---------- Kopfzeile: sieben Einträge wie in Task_09, dazu der Knopf „Waren“ ---------- */
const head=({mood=92,open=false,short=true}={})=>{
 const list=[res('wood','Holz','240','+6','Holz: 240, steigt um 6 je Minute'),res('stone','Stein','118','','Stein: 118'),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),res('bread','Nahrung','164','+9','Nahrung: 164, steigt um 9 je Minute'),res('coin','Münzen','512','+12','Münzen: 512, steigt um 12 je Minute'),res('population','Volk','48 von 54','','Volk: 48 von 54').replace('Ritterkarte/population','Icons/population'),
  res('mood','Stimmung',mood+'&nbsp;%','',`Stimmung: ${mood} Prozent, Gründe zeigen`).replace('Ritterkarte/mood','Icons/mood-good').replace('class="az-res-btn"','class="az-res-btn azs-folk-open" aria-expanded="false"')].join('\n');
 const btn=`<button type="button" class="azs-dhead__btn azs-folk-open azs-trade-goods label" aria-expanded="${open}" aria-label="Waren${short?', Brot stockt':''}">${own('trade-goods',30)}${short?ico('warning',20).replace('<img ','<img class="azs-trade-sign" '):''}<span>Waren</span></button>`;
 const s=deskHead().replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>').replace('<p class="azs-dtime',btn+'<p class="azs-dtime');
 if(!s.includes('trade-goods')||s.includes('Sommer'))throw new Error('Kopfzeile');return s};
const news=(cls,msg=deskMsg())=>deskNews({letter:'tab',msg}).replace('class="azs-dnews"',`class="azs-dnews ${cls}"`);

/* ---------- Marktfenster ---------- */
// p: Preisstand −10 bis 10. Über 0 ist Kaufen teurer, unter 0 bringt Verkaufen weniger; beides geht von selbst auf 0 zurück
const trend=p=>p?`<span class="azs-trade-trend caption" data-dir="${p>0?'down':'up'}">${arrow()}${p>0?'hoch, fällt':'niedrig, steigt'}</span>`:'<span class="azs-trade-trend caption">üblich</span>';
const deal=(kind,name,price,why)=>`<button type="button" class="az-btn az-btn--secondary label" ${why?'aria-disabled="true" ':''}aria-label="10 ${name} ${kind==='buy'?'kaufen, kostet':'verkaufen, bringt'} ${n1000(price)} Münzen${why?', gesperrt: '+why:''}"><span class="azs-trade-cost">${kind==='buy'?'':'+'}${n1000(price)}${vor('coin',18)}</span>${why?`<span class="azs-trade-why">${why}</span>`:''}</button>`;
const blockBuy=(cost,stock,coins=512)=>stock+10>400?'Lager voll':cost>coins?'zu wenig Münzen':'';
const blockSell=stock=>stock===0?'nichts da':stock<10?`nur ${stock} da`:'';
const STATE={wood:0,stone:0,iron:6,food:-3,grain:0,flour:0,flax:0,cloth:-2,tools:0,weapons:0};
const row=k=>{const [n,m,img,stock]=WARES[k],p=STATE[k],b=buy(m,p),s=sell(m,p);return `<tr><th scope="row" class="label"><span class="azs-trade-ware">${img}${n}</span></th><td class="value">${stock}</td><td>${trend(p)}</td><td>${deal('buy',n,b,blockBuy(b,stock))}</td><td>${deal('sell',n,s,blockSell(stock))}</td></tr>`};
const market=`<section class="azs-game-mapp azs-trade-win azs-trade-market" role="dialog" aria-labelledby="market-title" data-ui>
<header>${own('trade-market',48)}<div><h1 class="title-md" id="market-title" tabindex="-1">Markt</h1><p class="body">Kaufen macht teurer, Verkaufen drückt den Preis. Beides legt sich.</p></div></header>
<table class="azs-game-tab2 azs-trade-tab"><thead><tr class="caption"><th scope="col">Ware</th><th scope="col">Vorrat</th><th scope="col">Preis</th><th scope="col">10 kaufen</th><th scope="col">10 verkaufen</th></tr></thead><tbody>
${Object.keys(WARES).map(row).join('\n')}</tbody></table>
${shut('Markt schließen')}</section>`;

/* ---------- Warenübersicht ---------- */
const cell=(img,name,val,d,from)=>`<li${from?' data-from="true"':''}>${img}<span class="azs-lines"><span class="az-res-line"><span class="value"${val===0?' data-empty="true"':''}>${val}</span>${d?`<span class="az-res-trend caption" data-dir="${d[0]==='+'?'up':'down'}">${arrow()}${d}</span>`:''}</span><span class="caption azs-dim">${name}</span></span></li>`;
const CH={good:['läuft','success'],fair:['stockt','warning'],none:['noch nicht gebaut','info']};
const chain=(name,rate,steps)=>`<section class="azs-trade-chain"><div><h2 class="label">${name}</h2><span class="azs-trade-state caption" data-rate="${rate}">${ico(CH[rate][1],18)}${CH[rate][0]}</span></div><ul class="azs-trade-steps">${steps.map(s=>cell(...s)).join('')}</ul></section>`;
const BREAD=chain('Brot','fair',[[ico('grain',32),'Korn',0,''],[ico('flour',32),'Mehl',4,'−6',1],[ico('bread',32),'Brot',42,'−8',1]]);
const CLOTH=chain('Tuch','good',[[ico('flax',32),'Flachs',52,'+3'],[ico('cloth',32),'Tuch',28,'+5',1]]);
const SMITH=chain('Schmiede','good',[[ico('iron',32),'Eisen',36,'−2'],[ico('tools',32),'Werkzeug',6,'+6',1],[ico('weapons',32),'Waffen',12,'']]);
const warn=t=>`<p class="azs-folk-move label" data-tone="warn" role="status">${ico('warning',28)}<span>${t}</span></p>`;
const calm=t=>`<p class="azs-folk-move label" role="status">${ico('success',28)}<span>${t}</span></p>`;
const goods=`<section class="azs-game-mapp azs-trade-win azs-trade-list" role="dialog" aria-labelledby="goods-title" data-ui>
<header>${own('trade-goods',48)}<div><h1 class="title-md" id="goods-title" tabindex="-1">Waren</h1><p class="body">Vorrat und Änderung je Minute</p></div></header>
${warn('Brot stockt: Es fehlt ein Kornfeld.')}
${BREAD}${CLOTH}${SMITH}
<div class="azs-trade-foot"><p class="body">Korn gibt es auch am Markt.</p>${deskBtn({icon:own('trade-market',24),word:'Markt öffnen'})}</div>
${shut('Waren schließen')}</section>`;

/* ---------- Bauleiste mit 22 Kacheln ---------- */
const TILES=[['way','Weg',[5],'','je 20 m'],['house','Wohnhaus',[25],'v'],['woodcutter','Holzfäller',[15],'v'],['fisher','Fischer',[20],'v'],['garden','Garten',[20],'v'],['dairy','Käserei',[40,15],'v'],['grainField','Kornfeld',[20],'v'],['mill','Wassermühle',[80,40],'v'],['bakery','Backhaus',[40,20],'v'],['well','Brunnen',[10,20],'v'],['quarry','Steinbruch',[25],'h'],['ironMine','Eisengrube',[30,15],'h'],['flaxField','Flachsfeld',[20],'h'],['weaver','Weberei',[40,20],'h'],['forge','Schmiede',[40,30],'h'],['storehouse','Lagerhaus',[40,20],'t'],['market','Markt',[30,20],'t'],['landing','Anlegestelle',[30,10],'t'],['tavern','Schenke',[35,20,20],'t'],['green','Festwiese',[30,0,10],'t'],['barracks','Waffenhaus',[50,40],'d'],['tower','Wachturm',[20,50],'d']];
if(TILES.length!==22)throw new Error('Kacheln');
const GOODS=[['wood','Holz'],['stone','Stein'],['coin','Münzen']];
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const price=(c,s=16)=>`<span class="azs-folk-price">${c.map((n,i)=>n?`<span>${n}${vor(GOODS[i][0],s)}</span>`:'').join('')}</span>`;
const tile=([k,n,c,,per],on)=>`<li><button type="button" class="az-build-tile" aria-label="${n}, kostet ${words(c)}${per?' '+per:''}" aria-pressed="${on}"><span class="az-build-art"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="az-build-name name">${n}</span><span class="az-build-cost caption">${price(c)}${per?` <span>${per}</span>`:''}</span></button></li>`;
const CATS=[['','Alle'],['v','Versorgung'],['h','Handwerk'],['t','Handel'],['d','Verteidigung']];
const bar=(pick,cat='')=>{const list=cat?TILES.filter(t=>t[3]===cat):TILES;return `<div class="az-build" data-open="true"><div class="az-build-panel"><div class="az-build-cats" role="group" aria-label="Kategorie">${CATS.map(([k,c])=>`<button type="button" class="az-build-cat label" aria-pressed="${k===cat}">${c}</button>`).join('')}</div><ul class="az-build-tiles azs-folk-tiles azs-trade-tiles"${cat?' data-few="true"':''} style="--n:${list.length}">${list.map(t=>tile(t,t[0]===pick)).join('')}</ul>${shut('Bauen schließen')}</div></div>`};
const place=(k,text,tone='success')=>{const [,n,c]=TILES.find(t=>t[0]===k);return `<div class="azs-game-place azs-folk-place" role="group" aria-label="${n} platzieren"><div class="azs-game-place__head"><span class="title-sm">${n}</span><span class="azs-game-preis label">${c.map((v,i)=>v?`<span>${v} ${GOODS[i][1]}</span>${vor(GOODS[i][0])}`:'').join('')}</span></div>
<p class="azs-game-ok body" role="status">${ico(tone,24)}<span>${text}</span></p>
<div class="azs-game-place__row">${deskBtn({icon:own('rotate',24),word:'Drehen',key:'R'})}${deskBtn({word:'Abbrechen',key:'Esc'})}</div>
${deskBtn({icon:HAMMER,word:'Bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:(tone==='error'?'aria-disabled="true" ':'')+`aria-label="${n} bauen"`})}</div>`};
const mapBtns=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
const flag=([x,y],img,k=1.500)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
const marks=s=>`<svg class="azs-folk-marks" viewBox="0 0 2160 1350" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
const build=(n,title,img,alt,svg,h,hint,band,panel)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt,pos:'50% 100%',marks:svg?marks(svg):''})}
${head(h)}
${deskNews()}
<div class="azs-game-dock"><div class="azs-game-over">${hint?`<p class="azs-game-hint label" data-ui>${hint}</p>`:'<span></span>'}${mapBtns('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${band}
${panel}</section></div>`,'azs-desk--play azs-game-bau'));

/* ---------- Gebäudefenster ---------- */
const v=n=>`<span class="value">${n}</span>`;
const fact=(img,label,note='',bad=false,cls='')=>`<div class="azs-game-fact ${cls}">${img}<span class="azs-lines"><span class="label">${label}</span>${note?`<span class="caption ${bad?'azs-warn':'azs-dim'}">${bad?ico('warning',20):''}${note}</span>`:''}</span></div>`;
// stop: Grund des Stillstands, steht wie bisher unter den Leuten
const crew=(a,b,stop='')=>`<div class="azs-game-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',32).repeat(a)}${own('worker-missing',32).repeat(b-a)}<span class="label">${a} von ${b}</span></span>${stop?`<span class="caption azs-warn">${ico('warning',20)}Steht still: ${stop}</span>`:a<b?`<span class="caption azs-warn">${ico('warning',20)}${b-a} Arbeiter fehl${b-a>1?'en':'t'}</span>`:'<span class="caption azs-dim">voll besetzt</span>'}</span></div>`;
const flowIn=(img,name,a,b,note='Eingang',bad=false)=>fact(img,`${v(a)} von ${b} ${name}`,note,bad);
const flowOut=(img,name,a,b,note)=>fact(img,`${v(a)} von ${b} ${name}`,note,false,'azs-trade-out');
const actions=(work=true)=>`<div class="azs-row azs-end">${work?`<button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="false" aria-label="Vorrang"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>`:''}${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>`;
const nameBtn=(k,n,does)=>`<button type="button" class="azs-game-name" aria-label="${n}, ${does}, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${n}</span><span class="body azs-dim">${does}</span></span>${ico('info',20)}</button>`;
const panel=(k,n,does,top,low='',work=true)=>`<section class="azs-game-tafel azs-trade-panel" aria-label="${n}" data-ui>
<div class="azs-trade-line">${nameBtn(k,n,does)}${top}${actions(work)}</div>
${low?`<div class="azs-trade-line">${low}</div>`:''}</section>`;
const PICK=(pick)=>`<div class="azs-trade-pick"><div class="azs-join" role="group" aria-label="Was die Schmiede macht">${[['tools','Werkzeug'],['weapons','Waffen']].map(([i,n])=>`<button type="button" class="az-btn az-btn--secondary azs-dbtn label" aria-pressed="${i===pick}">${ico(i,24)}<span>${n}</span></button>`).join('')}</div></div>`;
const SHIP=['wood','stone','iron','grain','flax','flour','cloth','tools','weapons'];
const ship=pick=>`<div class="azs-trade-pick azs-trade-pick--goods"><span class="caption azs-dim">Ware: <strong>${WARES[pick][0]}</strong></span><div class="azs-join" role="group" aria-label="Ware für das Floß">${SHIP.map(k=>`<button type="button" class="az-btn az-btn--secondary" aria-pressed="${k===pick}" aria-label="${WARES[k][0]}">${WARES[k][2]}</button>`).join('')}</div></div>`;
const keep=n=>`<div class="azs-trade-pick"><span class="caption azs-dim">Bleibt im Lager</span><div class="azs-trade-stock"><button type="button" class="az-btn az-btn--secondary" aria-label="10 weniger behalten">−</button><span class="value" role="status">${n}</span><button type="button" class="az-btn az-btn--secondary" aria-label="10 mehr behalten">+</button></div></div>`;
const chosen=(n,title,k,alt,p,h={})=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/trade-'+k,alt,pos:'50% 100%'})}
${head(h)}
${deskNews()}
${p}
${mapBtns()}`));

/* ---------- Tafeln ---------- */
const WORLD='Dorf vor der Burg mit Markt, Schmiede, Mühle und Anlegestelle, ein beladenes Floß fährt den Fluss hinab';
write('DeskMarket',deskPage('Auenzwist: Markt',`${stage({img:'screens/trade-market',alt:'Gewählter Markt mit Marktkreuz, vier Ständen und Waage',pos:'50% 100%'})}
${head()}
${news('azs-trade-beside--market')}
${market}
${panel('market','Markt','Kauft und verkauft Waren','','',false)}
${mapBtns()}`,'azs-desk--play azs-game-main'));
write('DeskGoods',deskPage('Auenzwist: Warenübersicht',`${stage({img:'screens/trade-calm',alt:WORLD,pos:'50% 100%'})}
${head({open:true})}
${news('azs-trade-beside--list',deskMsg('Das Floß brachte 1.190 Münzen.','success'))}
${goods}
${deskRest()}`,'azs-desk--play azs-game-main'));
build('DeskTradeTiles','Bauen, alle 22 Gebäude','trade-calm',WORLD,'',{},'',bar(''),'');
build('DeskTradeBuild','Anlegestelle bauen','trade-plan','Blaue Vorschau am Ufer. Helle Winkel auf dem Wasser zeigen, wohin das Floß fährt',flag([850,792],'Icons/success'),{},'Linksklick auf den Bauplatz baut.',bar('landing','t'),place('landing','Guter Platz, der Fluss trägt ein Floß.'));
const DMILL=panel('mill','Wassermühle','Mahlt 4 Korn zu 4 Mehl',crew(3,3,'kein Korn'),flowIn(ico('grain',40),'Korn',0,12,'Es fehlt ein Kornfeld',true)+flowOut(ico('flour',40),'Mehl',4,12,'0 je Minute, sonst 9'));
chosen('DeskMill','Wassermühle steht still','mill','Gewählte Wassermühle am Fluss',DMILL);
const DFORGE=panel('forge','Schmiede','Macht aus 2 Eisen 2 Werkzeug oder Waffen',crew(2,2),flowIn(ico('iron',40),'Eisen',4,6)+flowOut(ico('tools',40),'Werkzeug',2,6,'6 je Minute, bis 20 im Lager')+PICK('tools'));
chosen('DeskSmithy','Schmiede','forge','Gewählte Schmiede mit offener Halle und Esse',DFORGE);
const load=(a,pay,when)=>fact(own('trade-raft',40),`${v(a)} von 20 an Bord`,when)+fact(vor('coin',34),`${v('+'+n1000(pay))} Münzen`,'30 Sekunden nach der Abfahrt');
const DLAND=panel('landing','Anlegestelle','Schickt Waren flussabwärts zum Verkauf',crew(1,1),ship('cloth')+keep(10)+load(16,raftPay(70,16),'fährt in 1:20'));
chosen('DeskLanding','Anlegestelle','landing','Gewählte Anlegestelle mit beladenem Floß, ein zweites fährt den Fluss hinab',DLAND);

/* ---------- Übersicht aller Texte und Zustände ---------- */
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const li=(n,b,c='azs-folk-facts')=>`<li><h3 class="caption azs-dim">${n}</h3><div class="${c}">${b}</div></li>`;
const CAUSE=['Brot stockt: Es fehlt ein Kornfeld.','Brot stockt: Es fehlt eine Mühle.','Brot stockt: Im Kornfeld fehlen Leute.','Tuch stockt: Die Weberei hat keinen Weg zum Lager.','Tuch stockt: Das Lager ist voll.','Die Schmiede stockt: Es kommt zu wenig Eisen.'];
const VAR=[['Betrieb läuft',crew(3,3)],['Vorprodukt fehlt',crew(3,3,'kein Korn')],['Lager voll',crew(2,2,'Lager voll')],['Niemand da',crew(0,2,'keine Leute')],['Kein Weg',crew(2,2,'kein Weg zum Lager')],['Schmiede am Ziel',crew(2,2,'genug Waffen')],['Eingang, Kette reißt',flowIn(ico('flour',40),'Mehl',0,9,'Es fehlt eine Mühle',true)],['Kornfeld, kein Eingang',fact(ico('grain',40),v(4)+' Korn je Minute','bei voller Besetzung 8')],['Floß liegt bereit',fact(own('trade-raft',40),v(4)+' von 20 an Bord','fährt ab 10')],['Floß unterwegs',fact(own('trade-raft',40),'Floß unterwegs','nächstes in 1:45')],['Nichts übrig',fact(own('trade-raft',40),v(0)+' von 20 an Bord','kein Tuch über 10',true)],['Niemand am Steg',crew(0,1,'keine Leute')]];
const DEAL=[['Frei',deal('buy','Holz',96,'')+trend(0)],['Teurer nach Käufen',deal('buy','Eisen',buy(30,6),'')+trend(6)],['Gedrückt nach Verkäufen',deal('sell','Tuch',sell(70,-2),'')+trend(-2)],['Zu wenig Münzen',deal('buy','Tuch',840,'zu wenig Münzen')],['Lager voll',deal('buy','Stein',156,'Lager voll')],['Zu wenig Ware',deal('sell','Mehl',209,'nur 4 da')],['Keine Ware',deal('sell','Korn',82,'nichts da')],['Kein Markt',calm('Baue einen Markt, dann kannst du handeln.').replace('success','info')]];
const PLACE=[['landing','Guter Platz, der Fluss trägt ein Floß.','success'],['landing','Hier trägt das Wasser kein Floß.','error'],['mill','Die Mühle braucht fließendes Wasser.','error'],['market','Guter Platz. Ein Markt genügt.','success']];
const PIC=['grainField','mill','bakery','flaxField','weaver','forge','market','landing'];
write('TradeMarks',page('Auenzwist: Waren und Handel, Texte und Zustände',1440,1760,`<main class="azs-folk-page azs-trade-page"><h1 class="title-lg">Waren und Handel: Texte und Zustände</h1>
${sect('Engpass, die erste Ursache in der Kette gilt',`<ul class="azs-folk-grid azs-folk-grid--3">${CAUSE.map(t=>`<li>${warn(t)}</li>`).join('')}<li>${calm('Alle Ketten laufen.')}</li></ul>`)}
${sect('Ketten in der Warenübersicht',`<div class="azs-trade-chains">${BREAD}${chain('Brot','good',[[ico('grain',32),'Korn',18,'+2'],[ico('flour',32),'Mehl',11,'+3',1],[ico('bread',32),'Brot',96,'+21',1]])}${chain('Tuch','none',[[ico('flax',32),'Flachs',0,''],[ico('cloth',32),'Tuch',0,'',1]]).replace(/ data-empty="true"/g,'')}</div>`)}
${sect('Markt',`<ul class="azs-folk-grid azs-folk-grid--4">${DEAL.map(([n,b])=>li(n,b,'azs-trade-cell')).join('')}</ul>`)}
${sect('Gebäudefenster, weitere Zustände',`<ul class="azs-folk-grid azs-folk-grid--4">${VAR.map(([n,b])=>li(n,b)).join('')}</ul>`)}
${sect('Bauband',`<ul class="azs-folk-grid azs-folk-grid--4 azs-folk-bands">${PLACE.map(p=>`<li>${place(...p)}</li>`).join('')}</ul>`)}
${sect('Meldungen',`<ul class="azs-folk-grid azs-folk-grid--3"><li>${deskMsg('Dein Floß ist abgefahren.')}</li><li>${deskMsg('Das Floß brachte 1.190 Münzen.','success')}</li><li>${deskMsg('Brot stockt: Es fehlt ein Kornfeld.','warning')}</li></ul>`)}
${sect('Kachelbilder',`<ul class="azs-trade-pic">${PIC.map(k=>`<li><img src="./assets/Ritterkarte/${k}.jpg" alt=""/><span class="caption">${TILES.find(t=>t[0]===k)[1]}</span></li>`).join('')}</ul>`)}
${sect('Warenzeichen',`<ul class="azs-trade-signs">${[['grain','Korn'],['flour','Mehl'],['flax','Flachs'],['cloth','Tuch'],['tools','Werkzeug'],['weapons','Waffen']].map(([i,n])=>`<li>${ico(i,48)}${ico(i,24)}<span class="caption">${n}</span></li>`).join('')}${[['goods','Waren'],['market','Markt'],['raft','Floß']].map(([i,n])=>`<li>${own('trade-'+i,48)}${own('trade-'+i,24)}<span class="caption">${n}</span></li>`).join('')}</ul>`)}</main>`,'azs-desk'));
