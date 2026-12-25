// Bereich settings (Task 06): Fenster „Einstellungen“ mit Tastenbelegung und Gruppenwahl „Merken als“
// Eigenes Stylesheet assets/ds/settings.css, damit die abgenommenen Tafeln unberührt bleiben.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,crest,close,put,page,kbd,keys,deskBtn,stage,deskHead,deskNews,deskRest,deskPage}=L;
save(path.join(OUT,'assets/ds/settings.css'),fs.readFileSync(path.join(__dirname,'settings.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+'<link rel="stylesheet" href="./assets/ds/settings.css">'))};

/* ---------- Fenster „Einstellungen“ ---------- */
const GROUPS=[
 [['Karte','',[['Nach oben','W'],['Nach links','A'],['Nach unten','S'],['Nach rechts','D'],['Links drehen','Q'],['Rechts drehen','E'],['Näher','T'],['Weiter weg','G'],['Zur Burg','C'],['Übersichtskarte','K']]]],
 [['Bauen','',[['Bauen öffnen','B'],['Vorschau drehen','R'],['Vorrang','O'],['Abreißen','Entf']]],
  ['Partie','',[['Pause','P'],['Langsamer','Komma'],['Schneller','Punkt'],['Fehdebrief','L'],['Erklärung','I'],['Menü','M']]]],
 [['Trupp','',[['Formation wechseln','F'],['Halten','H'],['Rückzug','X'],['Auffüllen','U'],['Zusammenlegen','J'],['Entlassen','Entf'],['Mehrere','V']]],
  ['Gruppen','Mit Umschalt merkst du sie.',[['Gruppe 1','1'],['Gruppe 2','2'],['Gruppe 3','3']]]]];
// Erklärung an der Zeile: Baustein Tooltip. up: über der Zeile, für die unteren Zeilen
const tip=(text,{error=false,up=false}={})=>`<span class="az-tooltip azs-set-tip ${up?'':'az-tooltip--below '}${error?'az-tooltip--error':''}" role="${error?'alert':'status'}">${error?`<span class="az-tooltip__reason body">${ico('error',24)}<span>${text}</span></span>`:`<span class="body">${text}</span>`}</span>`;
// o: key neue Taste, tip, error, listen (Aufnahme), off (gesperrt), none (keine Taste), cls für die Zustandstafel
const row=([name,def],o={})=>{
 const key=o.key||def,changed=!!o.key||!!o.none,cap=o.listen&&!o.error?'Taste drücken':o.none?'Keine':o.pressed||key;
 return `<li class="azs-set-row${o.tip?' az-tooltip-host az-is-open':''}"><button type="button" class="azs-set-btn ${o.cls||''}"${o.listen?' aria-pressed="true"':''}${o.off?' aria-disabled="true"':''} aria-label="${name}, ${o.none?'keine Taste':'Taste '+key}, ändern"><span class="azs-lines"><span class="azs-set-name">${name}</span>${changed?`<span class="caption azs-dim">Standard: ${def}</span>`:''}</span><span class="azs-set-cap label"${o.pressed?' data-bad':''}>${cap}</span></button>${changed?`<button type="button" class="az-close" aria-label="${name} auf ${def} zurücksetzen"${o.off?' aria-disabled="true"':''}>${own('menu-reload',22)}</button>`:''}${o.tip?tip(o.tip,o):''}</li>`};
const columns=(over,off)=>`<div class="azs-set-cols" role="region" aria-label="Tastenbelegung">${GROUPS.map(col=>`<div>${col.map(([t,sub,rows])=>`<section class="azs-set-group"><h3 class="title-sm">${t}</h3>${sub&&!off?`<p class="caption azs-dim">${sub}</p>`:''}<ul>${rows.map(r=>row(r,{...over[r[0]],off})).join('')}</ul></section>`).join('')}</div>`).join('')}</div>`;
const toggle=on=>`<button type="button" class="azs-set-switch label" role="switch" aria-checked="${on}" aria-describedby="off-why"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span>Tastenkürzel aus</button>`;
const FIX='Fest belegt: Pfeiltasten, Eingabe, Rücktaste, Esc und Tab.';
const foot=(text,reset='off')=>`<footer class="azs-set-foot"><p class="azs-lines"><span class="label" role="status">${text}</span><span class="caption azs-dim">${FIX}</span></p><div class="azs-row">${deskBtn({word:reset==='undo'?'Zurücksetzen widerrufen':'Alle zurücksetzen',attrs:reset==='off'?'aria-disabled="true"':''})}${deskBtn({word:'Fertig',key:'Esc',kind:'',cls:'azs-set-done'})}</div></footer>`;
const dialog=({over={},off=false,status='Alle Tasten stehen auf Standard.',reset='off'}={})=>`<section class="azs-menuw azs-set" role="dialog" aria-modal="true" aria-labelledby="set-title" data-ui>
<header class="azs-set-head"><h1 class="title-lg" id="set-title" tabindex="-1">Einstellungen</h1></header>
<div class="azs-set-bar"><div><h2 class="title-sm">Tastenbelegung</h2><p class="body azs-dim">${off?'Schalte die Tastenkürzel ein, um Tasten zu ändern.':'Wähle eine Aktion und drück dann die neue Taste.'}</p></div><div class="azs-set-off">${toggle(off)}<p class="caption azs-dim" id="off-why">Hilft bei Vorlese- und Spracheingabe.</p></div></div>
${columns(over,off)}
${foot(status,reset)}</section>`;
const inGame=b=>`<div inert="">${stage({img:'screens/desk-calm',alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${deskHead()}
${deskRest()}</div><div class="azs-veil"></div>
${b}`;
const atStart=b=>`<div inert="">${stage({img:'screens/start',alt:'Burg von Binsenfurt am Fluss im Morgennebel'})}</div><div class="azs-veil"></div>
${b}`;
const PLAY='azs-desk--play azs-game-main';
write('DeskSettings',deskPage('Auenzwist: Einstellungen',inGame(dialog()),PLAY));
const NEW={'Zur Burg':{key:'Pos1'},Pause:{key:'Einfg'},Rückzug:{key:'Y'}};
write('DeskSettingsStart',deskPage('Auenzwist: Einstellungen, Tasten geändert',atStart(dialog({over:NEW,status:'3 Tasten geändert.',reset:'on'})),''));
write('DeskSettingsKey',deskPage('Auenzwist: Einstellungen, Taste aufnehmen',inGame(dialog({over:{Halten:{listen:true,tip:'Drück die neue Taste für „Halten“. Esc&nbsp;bricht&nbsp;ab.'}}})),PLAY));
write('DeskSettingsTaken',deskPage('Auenzwist: Einstellungen, Taste schon belegt',inGame(dialog({over:{Halten:{listen:true,error:true,pressed:'F',tip:'F ist schon mit „Formation wechseln“ belegt. Drück eine andere Taste.'}}})),PLAY));
write('DeskSettingsOff',deskPage('Auenzwist: Einstellungen, Tastenkürzel aus',inGame(dialog({off:true,status:'Die Tastenkürzel sind aus.'})),PLAY+' azs-set-silent'));

/* ---------- Gruppenwahl ---------- */
const squad=(name,men,icon,note='')=>({name,men,icon,note});
const RITTER=squad('Ritter zu Fuß','12 Mann',ico('troops',32),'gerade gewählt'),BOGEN=squad('Bogenschützen','8 Mann',own('bow',32)),BEIDE=squad('2 Trupps','20 Mann',own('several',32));
const slot=(n,s,cls='')=>`<button type="button" class="az-btn az-btn--secondary azs-set-slot ${cls}" aria-label="Als Gruppe ${n} merken, ${s?`bisher ${s.name}, ${s.men}${s.note?', '+s.note:''}`:'noch frei'}"><span class="azs-set-num value">${n}</span>${s?`${s.icon}<span class="azs-lines"><span class="label">${s.name}</span><span class="caption azs-dim">${s.men}${s.note?', '+s.note:''}</span></span>`:'<span class="azs-lines"><span class="label azs-dim">Noch frei</span></span>'}</button>`;
const choice=list=>`<section class="azs-game-tafel azs-set-choice" role="dialog" aria-labelledby="group-title" aria-describedby="group-text" data-ui><header><h2 class="title-sm" id="group-title">Merken als</h2><p class="body azs-dim" id="group-text">${list.some(Boolean)?'Eine belegte Gruppe wird ersetzt.':'Mit der Ziffer rufst du sie später ab.'}</p><span class="azs-set-keys caption azs-dim">${kbd('Umschalt')}+${kbd('1')}${kbd('2')}${kbd('3')}</span></header><div class="azs-set-slots">${list.map((s,i)=>slot(i+1,s)).join('')}</div>${close('Gruppenwahl schließen').replace('<button ',`<button${keys('Esc')} `)}</section>`;
const dtool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
// Trupptafel wie DeskTroops, „Gruppe“ offen. Die Hinweiszeile entfällt, solange die Auflage offen ist (CONTROLS.md 3.0)
const troops=list=>`${stage({img:'screens/desk-troops',alt:'Zwölf Ritter von Binsenfurt im Schildwall, gegenüber die Vorhut von Sturmhut'})}
${deskHead()}
${deskNews()}
<div class="azs-game-stack">${choice(list)}
<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="Ritter zu Fuß, 12 von 12 Mann, Moral 82 Prozent, standhaft, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">Ritter zu Fuß</span><span class="label">12 von 12 Mann</span><span class="body">Moral 82&nbsp;%, standhaft</span></span>${ico('info',20)}</button>
<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join">${dtool(own('line',30),'Linie','','aria-pressed="false"')}${dtool(own('wedge',30),'Keil','','aria-pressed="false"')}${dtool(own('shieldwall',30),'Schildwall','','aria-pressed="true"')}</div>${kbd('F')}</div>
<div class="azs-row azs-end">${dtool(own('hold',30),'Halten','H','aria-pressed="false"')}${dtool(own('retreat',30),'Rückzug','X')}${dtool(own('several',30),'Mehrere','V','aria-pressed="false"')}${dtool(own('group',30),'Gruppe','','aria-expanded="true"')}${close('Auswahl aufheben').replace('<button ',`<button${keys('Esc')} `)}</div>
</section></div>
<div class="azs-drest azs-game-right"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
write('DeskGroups',deskPage('Auenzwist: Gruppe merken',troops([RITTER,BOGEN,null])));
write('DeskGroupsEmpty',deskPage('Auenzwist: Gruppe merken, alle frei',troops([null,null,null])));

/* ---------- Zustände im Einzelnen ---------- */
const H=['Halten','H'],one=(t,b)=>`<li><h3 class="label azs-dim">${t}</h3><ul>${b}</ul></li>`;
const ROWS=[['Standard',row(H)],['Zeiger darüber',row(H,{cls:'az-is-hover'})],['Fokus',row(H,{cls:'az-is-focus'})],['Geändert',row(H,{key:'Y'})],['Ohne Taste',row(H,{none:true})],['Gesperrt',row(H,{off:true})],
 ['Aufnahme läuft',row(H,{listen:true,tip:'Drück die neue Taste für „Halten“. Esc&nbsp;bricht&nbsp;ab.'})],
 ['Schon belegt',row(H,{listen:true,error:true,pressed:'F',tip:'F ist schon mit „Formation wechseln“ belegt. Drück eine andere Taste.'})],
 ['Fest belegt',row(H,{listen:true,error:true,pressed:'Eingabe',tip:'Eingabe ist fest belegt. Drück eine andere Taste.'})],
 ['Nicht möglich',row(H,{listen:true,error:true,pressed:'F5',tip:'F5 gehört dem Browser. Drück eine andere Taste.'})],
 ['Zurücksetzen geht nicht',row(H,{key:'Y',error:true,tip:'H gehört jetzt zu „Rückzug“. Ändere zuerst diese Taste.'})]];
const FEET=[['Nichts geändert',foot('Alle Tasten stehen auf Standard.')],['Geändert',foot('1 Taste geändert.','on')],['Nach „Alle zurücksetzen“',foot('Alle Tasten stehen wieder auf Standard.','undo')]];
const SLOTS=[['Noch frei',slot(3,null)],['Belegt',slot(2,BOGEN)],['Mehrere Trupps',slot(2,BEIDE)],['Enthält die Auswahl',slot(1,RITTER)],['Zeiger darüber',slot(2,BOGEN,'az-is-hover')],['Fokus',slot(2,BOGEN,'az-is-focus')]];
write('SettingsStates',page('Auenzwist: Zustände der Einstellungen',1440,1100,`<main class="azs-set-states"><section><h2 class="title-md">Zeile der Tastenbelegung</h2><ul class="azs-set-demo">${ROWS.map(r=>one(...r)).join('')}</ul></section>
<section><h2 class="title-md">Fußzeile</h2><ul class="azs-set-demo azs-set-demo--foot">${FEET.map(([t,b])=>`<li><h3 class="label azs-dim">${t}</h3>${b}</li>`).join('')}</ul></section>
<section><h2 class="title-md">Platz der Gruppenwahl</h2><ul class="azs-set-demo azs-set-demo--slots">${SLOTS.map(([t,b])=>`<li><h3 class="label azs-dim">${t}</h3>${b}</li>`).join('')}</ul></section></main>`,'azs-desk'));
