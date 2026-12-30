// Bereich match (Task_17): Marktrechte, Siegbild der Eroberung, Startseite mit Landgröße, Spielstände, Partie verlassen, Einführung, Ton und Grafik
// Eigenes Stylesheet assets/ds/match.css, damit die abgenommenen Tafeln unberührt bleiben. Texte aus docs/research/Task_17-full-match.md.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs'),M=require('./game-map.cjs');
const {OUT,save,ico,own,crest,close,CH,put,page,kbd,keys,deskBtn,stage,deskHead,deskMsg,deskRest,deskPage}=L;
save(path.join(OUT,'assets/ds/match.css'),fs.readFileSync(path.join(__dirname,'match.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
// more: weitere Stylesheets, die eine Tafel braucht (houses, settings)
const write=(n,s,more=[])=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+[...more,'match'].map(f=>`<link rel="stylesheet" href="./assets/ds/${f}.css">`).join('')))};
const g=(n,s)=>own('game-'+n,s);
const PLAY='azs-desk--play azs-game-main';
const CALM={img:'screens/desk-calm',alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'};
const shut=(label,key='Esc')=>close(label).replace('<button ',`<button${keys(key)} `);
const inGame=(b,head={})=>`<div inert="">${stage(CALM)}
${deskHead({time:'38:10',season:'Frühling',...head})}
${deskRest()}</div><div class="azs-veil"></div>
${b}`;
const START={img:'screens/start',alt:'Burg von Binsenfurt am Fluss im Morgennebel'};
const atStart=b=>`<div inert="">${stage(START)}</div><div class="azs-veil"></div>
${b}`;

/* ---------- Lasche der Marktrechte ---------- */
// who: Wappen des Hauses, sonst das Marktzeichen. warn: Warnfarbe
const rightsTab=({text,who='',warn=false,cls=''})=>`<button type="button" class="az-dialog-tab azs-match-tab ${warn?'azs-match-tab--warn ':''}${cls}" aria-expanded="false"${keys('K')}>${who?crest(who,'az-crest--sm'):own('trade-market',28)}<span class="az-dialog-tab__text label">${text}</span>${kbd('K')}</button>`;
const feudTab=t=>`<button type="button" class="az-dialog-tab" aria-expanded="false"${keys('L')}>${crest('sturmhut','az-crest--sm')}<span class="az-dialog-tab__text label">${t}</span>${kbd('L')}${CH}</button>`;
const news=(...parts)=>`<div class="azs-dnews">${parts.join('')}</div>`;
const TABS=[
 ['Gegner hält alle drei',{text:'Sturmhut hält alle Märkte: noch 7:40',who:'sturmhut',warn:true}],
 ['Du hältst alle drei',{text:'Du hältst alle Märkte: noch 7:40',who:'binsenfurt'}],
 ['Gegner nimmt dir einen Markt',{text:'Westmarkt in Gefahr: noch 0:32',warn:true}],
 ['Du nimmst einen Markt',{text:'Westmarkt: noch 0:32'}],
 ['Beide stehen dort',{text:'Westmarkt umkämpft'}],
 ['Sonst',{text:'Märkte: du 1, Sturmhut 1'}]];
const play=(n,title,o,parts)=>write(n,deskPage('Auenzwist: '+title,`${stage(o)}
${deskHead({time:'24:10',season:'Herbst'})}
${news(...parts)}
${deskRest()}`,PLAY));
const TROOPS={img:'screens/desk-troops',alt:'Zwölf Ritter von Binsenfurt im Schildwall, gegenüber die Vorhut von Sturmhut'};
play('DeskRightsTab','Lasche der Marktrechte',CALM,[rightsTab(TABS[5][1]),deskMsg('Das Marktrecht am Brückenmarkt gehört dir.','success')]);
play('DeskRightsWarn','Marktrechte in Gefahr',TROOPS,[feudTab('Sturmhut rückt an: noch 1:20'),rightsTab({...TABS[0][1],text:'Sturmhut hält alle Märkte: noch 9:58'}),deskMsg('Sturmhut hält alle drei Marktrechte. Nimm ihm eines, sonst gewinnt er in 10:00.','warning')]);

/* ---------- Karte mit Marktrechten ---------- */
const NAME={binsenfurt:'Binsenfurt',sturmhut:'Sturmhut'};
const poly=pts=>pts.map(p=>p.map(v=>v.toFixed(0)).join(',')).join(' ');
const ort=(x,z,t,c='')=>`<span class="azs-game-ort place ${c}" style="${M.at(x,z)}">${t}</span>`;
const wap=(x,z,h)=>h?`<img class="azs-game-wap" style="${M.at(x,z)}" src="./assets/Ritterkarte/crest-${h}.svg" alt=""/>`:'';
const grp=(x,z,n)=>`<span class="azs-game-grp value" style="${M.at(x,z)}">${n}</span>`;
const [BX,BZ]=M.MARKT.bruecke,[WX,WZ]=M.MARKT.west,FURT=Object.entries(M.MARKT).find(([k])=>!['bruecke','west'].includes(k))[1];
const karte=([b,w,f])=>{const v=poly(M.view([60,67,107,8,11,2,39],1.6));return `<div class="azs-game-karte" tabindex="0" role="application" aria-label="Kartenbild. Pfeiltasten bewegen eine Marke, Eingabe springt dorthin."><div class="azs-game-karte__in"><img src="./assets/screens/game-map.svg" alt="" width="720" height="600"/>
<svg viewBox="0 0 720 600" aria-hidden="true"><polygon points="${v}" fill="#f8f1e0" fill-opacity=".22" stroke="#2a211b" stroke-width="7"></polygon><polygon points="${v}" fill="none" stroke="#f8f1e0" stroke-width="4"></polygon></svg>
${wap(-150,-288,'sturmhut')}${wap(-88,-34,'binsenfurt')}${wap(BX+23,BZ-22,b)}${wap(WX-30,WZ-14,w)}${wap(FURT[0]+30,FURT[1]-4,f)}
${ort(118,14,'Brückenmarkt','azs-game-ort--r')}${ort(-196,-118,'Westmarkt')}${ort(-170,22,'Furtmarkt')}${ort(-68,86,'Aue','azs-game-ort--fluss')}${ort(-76,-150,'Tannwald')}${ort(92,-226,'Westufer')}
${grp(73,-190,1)+grp(113,-190,2)}</div></div>`};
const recht=(name,h)=>`<li>${h?crest(h,'az-crest--sm'):'<span class="azs-game-frei" aria-hidden="true"></span>'}<span class="azs-lines"><span class="name">${name}</span><span class="caption">${h?NAME[h]:'frei'}</span></span></li>`;
const mapPanel=({holds,note='',warn=false})=>`<section class="azs-game-mapp azs-match-map" role="dialog" aria-labelledby="map-title" data-ui>
<div class="azs-game-kopf"><h1 class="title-md" id="map-title" tabindex="-1">Karte</h1></div>
<div class="azs-game-mapp__mid">${karte(holds)}
<div class="azs-game-mapp__btn">${deskBtn({icon:g('naeher',24),word:'Näher',key:'T'})}${deskBtn({icon:g('weiter',24),word:'Weiter weg',key:'G'})}${deskBtn({icon:g('links',24),word:'Links drehen',key:'Q'})}${deskBtn({icon:g('rechts',24),word:'Rechts drehen',key:'E'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}
<div class="azs-game-grps"><button type="button" class="az-btn az-btn--secondary"${keys('1')} aria-label="Gruppe 1, Ritter zu Fuß">${ico('troops',24)}<span class="value">1</span></button><button type="button" class="az-btn az-btn--secondary"${keys('2')} aria-label="Gruppe 2, Bogenschützen">${own('bow',24)}<span class="value">2</span></button><button type="button" class="az-btn az-btn--secondary"${keys('3')} aria-disabled="true" aria-label="Gruppe 3 ist noch nicht gemerkt."><span class="value">3</span></button></div></div></div>
<div class="azs-match-row"><h2 class="title-sm">Marktrechte</h2>${note?`<p class="label azs-match-term${warn?' azs-match-term--warn':''}">${warn?ico('warning',22):''}<span>${note}</span></p>`:''}</div>
<ul aria-label="Marktrechte" class="azs-game-rechte">${['Brückenmarkt','Westmarkt','Furtmarkt'].map((n,i)=>recht(n,holds[i])).join('')}</ul>
<p class="body azs-game-satz">Stehst du 45 Sekunden allein an einem Markt, gehört dir sein Marktrecht. Du gewinnst, wenn die Marktburg von Sturmhut fällt oder du alle drei Marktrechte insgesamt zehn Minuten hältst.</p>
${shut('Karte schließen','K')}</section>`;
// Solange die Karte offen ist, fehlt die Lasche der Marktrechte: Die Karte sagt dasselbe
const map=(n,title,o,parts,time)=>write(n,deskPage('Auenzwist: '+title,`${stage(CALM)}
${deskHead(time)}
${news(...parts)}
${mapPanel(o)}
${deskRest({map:true})}`,PLAY));
map('DeskMapRights','Karte, Gegner hält alle Marktrechte',{holds:['sturmhut','sturmhut','sturmhut'],note:'Sturmhut hält alle drei. Noch 7:40.',warn:true},[feudTab('Sturmhut rückt an: noch 1:20')],{time:'24:10',season:'Herbst'});
map('DeskMapRest','Karte, Frist ruht',{holds:['binsenfurt','sturmhut','binsenfurt'],note:'Deine Frist ruht bei 7:40.'},[],{time:'26:30',season:'Herbst'});
map('DeskMapPeace','Karte im Frieden',{holds:['','',''],note:'Marktrechte gibt es erst nach dem Frieden.'},[feudTab('Fehdebrief: noch 3 Tage')],{});

/* ---------- Partieende ---------- */
const NB='\u202f';
const ROWS=['Bewohner am Ende','Soldaten am Ende','Gefallene','Eingenommene Münzen','Gebäude am Ende','Marktrechte am Ende'];
const ende=(n,title,bild,alt,e,cls)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:bild,alt,veil:true})}
<main class="azs-game-end azs-match-end ${cls}" role="dialog" aria-labelledby="end-title" aria-describedby="end-why" data-ui>
<header>${crest(e.crest)}<div><h1 class="title-lg" id="end-title" tabindex="-1">${e.title}</h1><p class="body" id="end-why">${e.why}</p>${e.saying?`<p class="body azs-match-saying">${crest('sturmhut','az-crest--sm')}<span>„${e.saying}“</span></p>`:''}<p class="label azs-dim">Nach <strong>${e.time}</strong> Minuten</p></div></header>
<div class="azs-game-end__in"><table class="azs-game-tab2"><thead><tr class="label"><td></td>${['binsenfurt','sturmhut'].map(h=>`<th scope="col"><span>${crest(h,'az-crest--sm')}${NAME[h]}</span></th>`).join('')}</tr></thead><tbody>${ROWS.map((r,i)=>`<tr><th scope="row" class="body">${r}</th><td class="value">${e.z[i][0]}</td><td class="value">${e.z[i][1]}</td></tr>`).join('')}</tbody></table>
<div class="azs-game-end__text"><h2 class="title-sm">Verlauf</h2><ol class="azs-game-lauf body">${e.v.map(([z,t])=>`<li><strong>${z}</strong><span>${t}</span></li>`).join('')}</ol>${e.bad?`<h2 class="title-sm">Was schlecht lief</h2><p class="body">${e.bad}</p>`:''}</div></div>
<footer><button type="button" class="az-btn label">Noch eine Partie</button><button type="button" class="az-btn az-btn--secondary label">Zur Startseite</button></footer></main>`,cls));
const COINS=[`1${NB}860`,`1${NB}120`];
ende('DeskEndCastle','Sieg durch Eroberung','screens/end-castle','Burghof von Sturmhut mit dem Tuch von Binsenfurt am Bergfried, ein Trupp von Binsenfurt hält den Hof, die Besatzung zieht ab',
 {crest:'binsenfurt',title:'Binsenfurt hat gesiegt.',why:'Du hast die Marktburg von Sturmhut erobert.',saying:'Der Widder ist gefallen. Sturmhut beugt das Knie.',time:'34:50',z:[[71,38],[46,0],[29,63],COINS,[34,19],[2,1]],
  v:[['8:20','Dein erster Trupp steht bereit.'],['8:40','Sturmhut sagt dir Fehde an.'],['19:40','Sturmhut greift zum ersten Mal an.'],['23:40','Deinem Volk geht die Nahrung aus.'],['34:50','Die Fehde ist entschieden.']],bad:'Es fehlte an Nahrung. Die Stimmung sank auf 41&nbsp;%.'},'azs-game--sieg azs-match--castle');
const WIN='Unter dem Banner von Binsenfurt handeln Bauern und Händler auf dem Markt vor der Burg, Wachen stehen dabei';
ende('DeskEndRights','Sieg durch Marktrechte','screens/end-win',WIN,
 {crest:'binsenfurt',title:'Binsenfurt hat gesiegt.',why:'Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten.',time:'38:10',z:[[71,44],[52,31],[29,47],COINS,[36,24],[3,0]],
  v:[['8:40','Sturmhut sagt dir Fehde an.'],['19:40','Sturmhut greift zum ersten Mal an.'],['23:40','Deinem Volk geht die Nahrung aus.'],['28:10','Du hältst alle drei Marktrechte.'],['38:10','Die Fehde ist entschieden.']],bad:'Es fehlte an Nahrung. Die Stimmung sank auf 41&nbsp;%.'},'azs-game--sieg');
ende('DeskDefeatRights','Niederlage durch Marktrechte','screens/end-loss','Burghof mit dem Tuch von Sturmhut am Bergfried, Bewohner ziehen ab',
 {crest:'sturmhut',title:'Sturmhut hat gesiegt.',why:'Sturmhut hat alle drei Marktrechte insgesamt zehn Minuten gehalten.',time:'31:40',z:[[38,66],[12,48],[52,33],[`1${NB}010`,`1${NB}690`],[21,33],[0,3]],
  v:[['8:40','Sturmhut sagt dir Fehde an.'],['18:10','Sturmhut greift zum ersten Mal an.'],['21:40','Sturmhut hält alle drei Marktrechte.'],['31:40','Die Fehde ist entschieden.']],bad:'Du hattest keinen Trupp, als Sturmhut angriff.'},'azs-game--nied');

/* ---------- Startseite mit Landgröße ---------- */
const start=fs.readFileSync(path.join(OUT,'DeskStartHouses.dc.html'),'utf8');
const swap=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('Vorlage passt nicht: '+a.slice(0,60));return s.replace(a,()=>b)};
const landPick=big=>`<div class="azs-house-field"><span class="label" id="land">Karte</span><div class="azs-join" role="group" aria-labelledby="land">${[['kleine Karte',!big],['große Karte',big]].map(([t,on])=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${on}">${t}</button>`).join('')}</div></div>`;
const RESUME=`<button type="button" class="az-btn az-btn--secondary azs-menu-go azs-match-resume">${crest('binsenfurt')}<span class="azs-menu-go__text"><span class="azs-menu-go__word">Partie fortsetzen</span><span class="caption">Binsenfurt gegen Sturmhut, 16:20</span></span></button>`;
const startLand=(title,{resume=false,big=false}={})=>{
 let s=swap(start,'<title>Auenzwist: Startseite mit Hauswahl</title>',`<title>Auenzwist: ${title}</title>`);
 s=swap(s,'azs-house-start"','azs-house-start azs-match-start"');
 s=swap(s,'<span class="caption azs-dim azs-house-one">Dieselbe Zahl ergibt dieselbe Karte.</span>','');
 s=swap(s,'\n</div></div>\n<div class="azs-menu-smalls">',`\n${landPick(big)}</div></div>\n<div class="azs-menu-smalls">`);
 s=swap(s,'</span>Einführung</button>',`</span>Einführung</button><button type="button" class="azs-menu-small label">${own('menu-load',24)}Spielstand laden</button>`);
 if(big)s=swap(s,'leicht, kleine Karte','leicht, große Karte');
 if(resume)s=swap(s,'</span></button></div>\n<div class="azs-house-field"><span class="label" id="level">',`</span></button>${RESUME}</div>\n<div class="azs-house-field"><span class="label" id="level">`);
 return s.replace('<link rel="stylesheet" href="./assets/ds/houses.css">','')};
write('DeskStartLand',startLand('Partie einrichten mit Landgröße',{big:true}),['houses']);
write('DeskStartResume',startLand('Startseite mit gesicherter Partie',{resume:true}),['houses']);

/* ---------- Spielstände ---------- */
const SAVES=[
 {own:'binsenfurt',foe:'sturmhut',kind:'leicht, kleine Karte',time:'16:20',at:'heute, 18:42',auto:true},
 {own:'binsenfurt',foe:'sturmhut',kind:'leicht, kleine Karte',time:'12:05',at:'heute, 18:31'},
 {own:'quendelstein',foe:'garbenau',kind:'mittel, große Karte',time:'38:10',at:'27. Dezember, 20:15'},
 {own:'garbenau',foe:'binsenfurt',kind:'schwer, große Karte',time:'9:40',at:'21. Dezember, 17:03',bad:'Aus einer anderen Fassung'},
 {own:'sturmhut',foe:'quendelstein',kind:'leicht, kleine Karte',time:'22:50',at:'18. Dezember, 21:26',bad:'Beschädigt'}];
const HOUSE={...NAME,garbenau:'Garbenau',quendelstein:'Quendelstein'};
const saveRow=(s,i)=>{const who=`${HOUSE[s.own]} gegen ${HOUSE[s.foe]}, ${s.time}`;return `<li class="azs-match-save"><span class="azs-match-pair">${crest(s.own)}${crest(s.foe)}</span><span class="azs-lines"><span class="name">${HOUSE[s.own]} gegen ${HOUSE[s.foe]}</span><span class="caption azs-dim">${s.kind}, ${s.at}</span></span>
<span class="azs-match-when"><span class="value">${s.time}</span>${s.auto?'<span class="caption azs-dim">Selbsttätig gesichert</span>':s.bad?`<span class="caption azs-match-bad">${ico('warning',18)}${s.bad}</span>`:'<span class="caption azs-dim">Minuten gespielt</span>'}</span>
<span class="azs-row">${deskBtn({word:'Laden',kind:i?'secondary':'',attrs:`aria-label="Laden: ${who}"${s.bad?' aria-disabled="true"':''}`})}${deskBtn({word:'Als Datei sichern',attrs:`aria-label="Als Datei sichern: ${who}"`})}${deskBtn({word:'Löschen',attrs:`aria-label="Löschen: ${who}"`})}</span></li>`};
const EMPTY='<div class="azs-match-empty"><p class="title-sm">Noch keine Spielstände.</p><p class="body azs-dim">Sichere eine Partie im Menü mit „Speichern“ oder lade eine Datei.</p></div>';
const savesWindow=({list=SAVES,note=''}={})=>`<section class="azs-menuw azs-match-saves" role="dialog" aria-modal="true" aria-labelledby="saves-title" data-ui><header><h1 class="title-lg" id="saves-title" tabindex="-1">Spielstände</h1></header>
${list.length?`<ul class="azs-match-list" aria-label="Spielstände">${list.map(saveRow).join('')}</ul>`:EMPTY}
${note?`<p class="az-note az-note--error body azs-match-note" role="alert">${ico('error',24)}<span>${note}</span></p>`:''}
<footer>${deskBtn({icon:own('menu-load',24),word:'Datei laden'})}${deskBtn({word:'Fertig',key:'Esc',kind:list.length?'secondary':''})}</footer></section>`;
const PROBLEM={file:'Diese Datei ist kein Spielstand von Auenzwist.',version:'Dieser Spielstand stammt aus einer anderen Fassung des Spiels. Seitdem haben sich die Regeln geändert, die Partie lässt sich nicht fortsetzen.',damaged:'Dieser Spielstand ist beschädigt und lässt sich nicht laden.'};
const ask=({title,text,buttons,id='ask',wide=false})=>`<section class="azs-menuw azs-match-ask${wide?' azs-match-ask--wide':''}" role="alertdialog" aria-modal="true" aria-labelledby="${id}-title" aria-describedby="${id}-text" data-ui><h1 class="title-md" id="${id}-title">${title}</h1><p class="body" id="${id}-text">${text}</p><div class="azs-menuw__row">${buttons}</div></section>`;
write('DeskSaves',deskPage('Auenzwist: Spielstände',atStart(savesWindow()),''));
write('DeskSavesEmpty',deskPage('Auenzwist: Noch keine Spielstände',atStart(savesWindow({list:[]})),''));
write('DeskSavesError',deskPage('Auenzwist: Spielstand lässt sich nicht laden',atStart(savesWindow({note:PROBLEM.version})),''));
const DELETE=ask({title:'Spielstand löschen?',text:'Quendelstein gegen Garbenau, 38:10. Gelöschte Spielstände kommen nicht zurück.',buttons:deskBtn({word:'Löschen',kind:'danger'})+deskBtn({word:'Behalten',key:'Esc',cls:'az-is-focus'})});
write('DeskSavesDelete',deskPage('Auenzwist: Spielstand löschen',atStart(DELETE),''));
const PROVE=`<section class="azs-menuw azs-match-ask" role="dialog" aria-modal="true" aria-labelledby="prove-title" aria-describedby="prove-text" data-ui><h1 class="title-md" id="prove-title" tabindex="-1">Die Partie wird nachgerechnet.</h1><p class="body azs-match-wait" id="prove-text" role="status">${own('menu-wait',32)}<span>Das kann einige Sekunden dauern.</span></p><div class="azs-menuw__row">${deskBtn({word:'Abbrechen',key:'Esc'})}</div></section>`;
write('DeskSavesProve',deskPage('Auenzwist: Partie wird nachgerechnet',atStart(PROVE),''));

/* ---------- Menü und „Partie verlassen“ ---------- */
const TEMPO=`<div class="azs-tempo"><span class="label" id="tempo">Tempo</span><div class="azs-join" role="group" aria-labelledby="tempo">${[['Langsam',false],['Normal',true],['Schnell',false]].map(([w,on])=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${on}">${w}</button>`).join('')}</div></div>`;
const pair=(...b)=>`<div class="azs-menuw__row">${b.map(word=>deskBtn({word})).join('')}</div>`;
write('DeskMenuSave',deskPage('Auenzwist: Menü mit Speichern',inGame(`<section class="azs-menuw azs-menuw--desk azs-match-menu" role="dialog" aria-modal="true" aria-labelledby="menu-title" aria-describedby="menu-text" data-ui><header><h1 class="title-lg" id="menu-title" tabindex="-1">Menü</h1><p class="body" id="menu-text">Die Partie ist angehalten.</p></header>
${deskBtn({word:'Fortsetzen',key:'Esc',kind:''})}${TEMPO}
${deskBtn({word:'Speichern'})}${pair('Tasten und Maus','Einstellungen')}${deskBtn({word:'Einführung zeigen'})}
<div class="azs-match-leave">${pair('Partie verlassen','Partie aufgeben')}</div></section>`),PLAY));
write('DeskLeave',deskPage('Auenzwist: Partie verlassen',inGame(ask({title:'Partie verlassen?',text:'Du kannst sie später auf der Startseite fortsetzen.',buttons:deskBtn({word:'Speichern und verlassen',kind:'',cls:'az-is-focus'})+deskBtn({word:'Weiterspielen',key:'Esc'})})),PLAY));
write('DeskLeaveUnsaved',deskPage('Auenzwist: Partie verlassen ohne Speicher',inGame(ask({title:'Partie verlassen?',text:'Die Partie lässt sich hier nicht speichern. Ohne Datei ist sie verloren.',wide:true,buttons:deskBtn({word:'Als Datei sichern',kind:'',cls:'az-is-focus'})+deskBtn({word:'Trotzdem verlassen',kind:'danger'})+deskBtn({word:'Weiterspielen',key:'Esc'})})),PLAY));

/* ---------- Einführung ---------- */
const guide=({step,title,text,skip='Überspringen'})=>`<section class="azs-game-tafel azs-match-guide" aria-labelledby="guide-title" data-ui><p class="caption azs-dim">${step}</p><h2 class="title-sm" id="guide-title">${title}</h2><p class="body">${text}</p>${skip?`<button type="button" class="azs-menu-link label">${skip}</button>`:''}</section>`;
const guided=(n,title,o,parts,time)=>write(n,deskPage('Auenzwist: '+title,`${stage(CALM)}
${deskHead(time)}
${news(...parts)}
${guide(o)}
${deskRest()}`,PLAY));
guided('DeskGuide','Einführung, erster Schritt',{step:'Erste Schritte, 1 von 6',title:'Baue einen Holzfäller',text:'Öffne „Bauen“ (B) und setze ihn nahe an den Wald. Arbeiter kommen von selbst.'},[],{season:'Frühling',time:'0:20'});
guided('DeskGuideRights','Einführung, Rat zu den Marktrechten',{step:'Rat für die Fehde',title:'Halte die drei Märkte',text:'Es gibt noch einen Weg zum Sieg: Halte alle drei Märkte. Wo sie liegen, zeigt die Karte (K).'},[rightsTab({text:'Märkte: du 0, Sturmhut 0'}),deskMsg('Die Märkte sind frei. Wer 45 Sekunden allein an einem steht, hält sein Marktrecht.')],{time:'9:40'});

/* ---------- Einstellungen mit Reitern ---------- */
const AREAS=['Tasten','Ton','Grafik'];
const tabs=on=>`<div class="azs-match-tabs" role="tablist" aria-label="Bereiche der Einstellungen">${AREAS.map(a=>`<button type="button" role="tab" id="tab-${a}" aria-controls="area-${a}" aria-selected="${a===on}" tabindex="${a===on?0:-1}" class="label">${a}</button>`).join('')}</div>`;
const setHead=on=>`<header class="azs-set-head"><h1 class="title-lg" id="set-title" tabindex="-1">Einstellungen</h1>${tabs(on)}</header>`;
const setDone=(text='')=>`<footer class="azs-set-foot"><p class="body azs-dim">${text}</p>${deskBtn({word:'Fertig',key:'Esc',kind:'',cls:'azs-set-done'})}</footer>`;
const area=(on,body,foot)=>`<section class="azs-menuw azs-set azs-match-set" role="dialog" aria-modal="true" aria-labelledby="set-title" data-ui>
${setHead(on)}
<div class="azs-match-area" role="tabpanel" id="area-${on}" aria-labelledby="tab-${on}">${body}</div>
${setDone(foot)}</section>`;
const toggle=(word,on,icon)=>`<button type="button" class="azs-set-switch label" role="switch" aria-checked="${on}"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span>${icon}${word}</button>`;
const slider=(label,v,off)=>`<div class="az-slider${off?' az-slider--disabled':''}"><label class="az-slider__label label" for="v-${v}">${label}</label><output class="az-slider__value value" for="v-${v}">${v}&nbsp;%</output><span class="az-slider__rail" style="--az-pos:${v}"><span class="az-river" aria-hidden="true"><span class="az-river__current"></span></span><input class="az-slider__input" id="v-${v}" type="range" min="0" max="100" value="${v}" aria-valuetext="${v} Prozent"${off?' disabled=""':''}/></span></div>`;
const sound=(word,label,v,on,hint)=>`<section class="azs-match-sound">${toggle(word,on,ico(on?'sound-on':'sound-off',24))}<p class="body azs-dim">${hint}</p>${slider(label,v,!on)}</section>`;
const FIGHT='Waffen, Pfeile und Mauern, je näher, desto lauter.',MUSIC='Ruhig im Frieden, angespannt im Kampf.';
const tone=(m=true)=>area('Ton',sound('Kampfgeräusche','Lautstärke der Kampfgeräusche',70,true,FIGHT)+sound('Musik','Lautstärke der Musik',40,m,MUSIC),'');
const LEVELS=[['Selbsttätig','Wählt nach deiner Grafikkarte und senkt die Stufe, wenn das Bild stockt.'],['Einfach','Für schwache Grafikkarten. Weniger Bildpunkte und Einzelheiten.'],['Mittel','Alle Einzelheiten und ein schärferes Bild.'],['Hoch','Weiche Schatten und das schärfste Bild. Für starke Grafikkarten.']];
const graphics=area('Grafik',`<h2 class="title-sm" id="gfx">Darstellung</h2><div class="azs-match-levels" role="radiogroup" aria-labelledby="gfx">${LEVELS.map(([w,t],i)=>`<button type="button" role="radio" class="az-btn az-btn--secondary" aria-checked="${!i}" tabindex="${i?-1:0}"><span class="azs-match-dot" aria-hidden="true"></span><span class="azs-lines"><span class="label">${w}</span><span class="body azs-dim">${t}</span></span></button>`).join('')}</div>`,'Gilt ab der nächsten Partie.');
{const s=fs.readFileSync(path.join(OUT,'DeskSettings.dc.html'),'utf8').replace('<link rel="stylesheet" href="./assets/ds/settings.css">','');
 const a=swap(swap(s,'<title>Auenzwist: Einstellungen</title>','<title>Auenzwist: Einstellungen, Reiter Tasten</title>'),'<header class="azs-set-head"><h1 class="title-lg" id="set-title" tabindex="-1">Einstellungen</h1></header>',setHead('Tasten'));
 write('DeskSettingsTabs',a,['settings'])}
write('DeskSettingsTone',deskPage('Auenzwist: Einstellungen, Ton',inGame(tone()),PLAY),['settings']);
write('DeskSettingsGraphics',deskPage('Auenzwist: Einstellungen, Grafik',inGame(graphics),PLAY),['settings']);

/* ---------- Zustände und Meldungen ---------- */
const TERMS=[['Gegner hält alle drei','Sturmhut hält alle drei. Noch 7:40.',1],['Du hältst alle drei','Du hältst alle drei. Noch 7:40.'],['Deine Frist ruht','Deine Frist ruht bei 7:40.'],['Frist des Gegners ruht','Die Frist von Sturmhut ruht bei 7:40.'],['Vor dem Ende des Friedens','Marktrechte gibt es erst nach dem Frieden.']];
const MSG=[['info','Die Märkte sind frei. Wer 45 Sekunden allein an einem steht, hält sein Marktrecht.'],['success','Das Marktrecht am Westmarkt gehört dir.'],['warning','Sturmhut hat dir das Marktrecht am Westmarkt genommen.'],['info','Sturmhut hält nun das Marktrecht am Westmarkt.'],['warning','Sturmhut hält alle drei Marktrechte. Nimm ihm eines, sonst gewinnt er in 10:00.'],['success','Die Partie ist gespeichert.'],['error','Dein Browser speichert hier nichts. Sichere die Partie als Datei.']];
const demo=(t,b)=>`<li><h3 class="label azs-dim">${t}</h3>${b}</li>`;
write('MatchStates',page('Auenzwist: Zustände der Partie',1440,1214,`<main class="azs-match-states"><section><h2 class="title-md">Lasche der Marktrechte, die oberste zutreffende Zeile gilt</h2><ul class="azs-match-demo">${TABS.map(([t,o])=>demo(t,rightsTab(o))).join('')}${demo('Zeiger darüber',rightsTab({...TABS[5][1],cls:'az-is-hover'}))}${demo('Fokus',rightsTab({...TABS[5][1],cls:'az-is-focus'}))}${demo('Gedrückt',rightsTab({...TABS[5][1],cls:'az-is-pressed'}))}</ul></section>
<section><h2 class="title-md">Frist auf der Karte</h2><ul class="azs-match-demo azs-match-demo--four">${TERMS.map(([t,x,w])=>demo(t,`<p class="label azs-match-term${w?' azs-match-term--warn':''}">${w?ico('warning',22):''}<span>${x}</span></p>`)).join('')}</ul></section>
<section><h2 class="title-md">Meldungen</h2><ul class="azs-match-demo">${MSG.map(([k,t])=>`<li>${deskMsg(t,k)}</li>`).join('')}</ul></section>
<section><h2 class="title-md">Fehler im Fenster „Spielstände“</h2><ul class="azs-match-demo">${Object.values(PROBLEM).map(t=>`<li><p class="az-note az-note--error body azs-match-note">${ico('error',24)}<span>${t}</span></p></li>`).join('')}</ul></section>
<section><h2 class="title-md">Musik aus</h2><div class="azs-match-one">${sound('Musik','Lautstärke der Musik',40,false,MUSIC)}</div></section></main>`,'azs-desk'),['settings']);
