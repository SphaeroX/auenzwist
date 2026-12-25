// Spielansicht Handy, Hinweis im Hochformat und Bedientabelle
const fs=require('fs'),path=require('path');
const {W,TOP_ON,HAMMER,own,ico,crest,TOP,TAB,MSG,SIGN,MAP,REST,BRIEF,tool,world,thumb,cost,close,buildBar,page,put}=require('./lib.cjs');

put('Main',page('Auenzwist: Überblick',800,360,`${world('calm','Heuernte vor der Burg am Fluss')}
${TOP}
<div class="azs-news">${TAB}${MSG}</div>
${REST}`));

put('PhoneBuild',page('Auenzwist: Wassermühle bauen',800,360,`${world('build','Vorschau der Wassermühle am Ufer, daneben eine Baustelle',`<button type="button" class="azs-grip" style="left:380px;top:183px" aria-label="Vorschau verschieben">${own('move',28)}</button>`,'azs-world--build')}
${TOP}
<div class="azs-news">${TAB}${SIGN}</div>${MAP}
<section class="azs-zone azs-zone--place" aria-label="Bauen">
<button type="button" class="azs-name" aria-label="Wassermühle, kostet 80 Holz und 40 Stein, Erklärung öffnen">${thumb}<span class="azs-lines"><span class="name">Wassermühle</span>${cost}</span></button>
<p class="azs-site caption" role="status">${ico('success',24)}<span>Guter Platz, die Strömung reicht.</span></p>
<div class="azs-row azs-end">${tool(own('rotate'),'Drehen')}<button type="button" class="az-btn az-btn--secondary label">Abbrechen</button><button type="button" class="az-btn label">Mühle bauen</button></div>
</section>`));

put('PhoneBuilding',page('Auenzwist: Wassermühle',800,360,`${world('selected','Gewählte Wassermühle, ein Karren bringt Korn','','azs-world--build')}
${TOP}
<div class="azs-news">${TAB}${SIGN}</div>${MAP}
<section class="azs-zone azs-zone--house" aria-label="Gebäude">
<button type="button" class="azs-name" aria-label="Wassermühle, mahlt Korn zu Mehl, Erklärung öffnen">${thumb}<span class="azs-lines"><span class="name">Wassermühle</span><span class="caption azs-dim">Mahlt Korn zu Mehl</span></span></button>
<div class="azs-fact">${ico('flour',32)}<span class="azs-lines"><span class="label"><span class="value">6</span> Mehl je Minute</span><span class="caption azs-dim">bei voller Besetzung 9</span></span></div>
<div class="azs-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',26)}${own('worker',26)}${own('worker-missing',26)}<span class="label">2 von 3</span></span><span class="caption azs-warn">${ico('warning',20)}1 Arbeiter fehlt</span></span></div>
<div class="azs-row azs-end"><button type="button" class="az-btn az-btn--secondary azs-tool azs-switch" aria-pressed="false" aria-label="Vorrang"><span>Vorrang</span><span class="azs-switch__state"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span>aus</span></button><button type="button" class="az-btn az-btn--danger label azs-raze">Abreißen</button>${close('Auswahl aufheben')}</div>
</section>`));

const TROOP=`<section class="azs-zone azs-zone--troop" aria-label="Trupp">
<button type="button" class="azs-name" aria-label="Ritter zu Fuß, 12 von 12 Mann, Moral 82 Prozent, standhaft, Erklärung öffnen"><span class="azs-pic">${crest('binsenfurt','azs-crest')}${ico('info',20)}</span><span class="azs-lines"><span class="name">Ritter zu Fuß</span><span class="caption">12 von 12 Mann</span><span class="caption azs-moral">Moral 82&nbsp;%, standhaft</span></span></button>
<div class="azs-join" role="group" aria-label="Formation">${tool(own('line'),'Linie','aria-pressed="false"')}${tool(own('wedge'),'Keil','aria-pressed="false"')}${tool(own('shieldwall'),'Schildwall','aria-pressed="true"')}</div>
<div class="azs-row azs-end">${tool(own('hold'),'Halten','aria-pressed="false"')}${tool(own('retreat'),'Rückzug')}${tool(own('several'),'Mehrere','aria-pressed="false"')}${tool(own('group'),'Gruppe','aria-expanded="false"')}${close('Auswahl aufheben')}</div>
</section>`;
put('PhoneTroops',page('Auenzwist: Ritter zu Fuß',800,360,`${world('troops','Zwölf Ritter von Binsenfurt im Schildwall, gegenüber die Vorhut von Sturmhut')}
${TOP}
<div class="azs-news">${TAB}${SIGN}</div>${MAP}
<div class="azs-dock"><p class="azs-hint caption">Boden antippen: bewegen. Angreifen erst nach Ende der Frist.</p>
${TROOP}</div>`));

put('PhoneLetter',page('Auenzwist: Fehdebrief',800,360,`${world('letter','Reiter von Sturmhut an der Weide am Westufer','','azs-world--top')}
${TOP}
<div class="azs-news">${BRIEF}</div>
${REST}`));

put('PhoneLetterTroops',page('Auenzwist: Fehdebrief bei gewähltem Trupp',800,360,`${world('troops-letter','Zwölf Ritter von Binsenfurt im Schildwall, rechts neben dem geöffneten Brief')}
${TOP}
<div class="azs-news">${BRIEF}</div>${MAP}
<div class="azs-dock">${TROOP}</div>`));

const bar=buildBar();
put('PhoneBuildPick',page('Auenzwist: Bauen',800,360,`${world('calm','Freies Ufer vor der Burg')}
${TOP}
<div class="azs-news">${TAB}${SIGN}</div>${MAP}
<section class="azs-pick" aria-label="Bauen">${bar}</section>`));

// Drei Fassungen des Satzes: Einzelspieler, online, außerhalb einer Partie (CONTROLS.md 4.5)
const portrait=(n,titel,satz)=>put(n,page(titel,360,800,`<img class="azs-portrait__view" src="./assets/screens/troops.jpg" alt="Standbild: Ritter von Binsenfurt mit Banner"/>
<main class="azs-portrait__sheet">
<img class="azs-portrait__mark" src="./assets/Ritterkarte/wordmark.svg" alt="Auenzwist" width="922" height="226"/>
<svg class="azs-turn" viewBox="0 0 200 120" aria-hidden="true"><rect x="28" y="12" width="50" height="96" rx="7" stroke-dasharray="4 4"></rect><path d="M88 22C112 14 134 22 143 40"></path><path class="azs-turn__tip" d="M148 51L135 43L149 36Z"></path><rect class="azs-turn__new" x="88" y="58" width="96" height="50" rx="7"></rect><path class="azs-turn__river" d="M97 88C112 78 122 96 138 87S162 76 175 84"></path><path class="azs-turn__tower" d="M112 80V68H115V70.500H118V68H121V70.500H124V68H127V80Z"></path></svg>
<h1 class="title-md">Dreh dein Handy quer.</h1>
<p class="body">Auenzwist braucht die Breite.${satz?`<br/>${satz.trim()}`:""}</p>
</main>`,'azs-portrait'));
portrait('PhonePortrait','Auenzwist: Handy drehen',' Deine Partie ist angehalten.');
portrait('PhonePortraitOnline','Auenzwist: Handy drehen, online',' Die Partie läuft weiter.');

// Schreibstube gewählt: zweiter Weg zur Forschung
put('PhoneScribe',page('Auenzwist: Schreibstube',800,360,`${world('scriptorium','Gewählte Schreibstube vor der Burg, davor zwei Schreiber','','azs-world--build')}
${TOP}
<div class="azs-news">${TAB}${SIGN}</div>${MAP}
<section class="azs-zone azs-zone--house" aria-label="Gebäude">
<button type="button" class="azs-name" aria-label="Schreibstube, keine Forschung läuft, Erklärung öffnen"><span class="azs-pic azs-pic--sign">${ico('research',44)}${ico('info',20)}</span><span class="azs-lines"><span class="name">Schreibstube</span><span class="caption azs-dim">Keine Forschung läuft</span></span></button>
<div class="azs-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',26)}${own('worker',26)}<span class="label">2 von 2</span></span><span class="caption azs-dim">voll besetzt</span></span></div>
<div class="azs-row azs-end"><button type="button" class="az-btn label azs-study">Forschung</button><button type="button" class="az-btn az-btn--secondary azs-tool azs-switch" aria-pressed="false" aria-label="Vorrang"><span>Vorrang</span><span class="azs-switch__state"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span>aus</span></button><button type="button" class="az-btn az-btn--danger label azs-raze">Abreißen</button>${close('Auswahl aufheben')}</div>
</section>`));

/* ---------- Menü ---------- */
const mbtn=(t,c='az-btn--secondary ')=>`<button type="button" class="az-btn ${c}label">${t}</button>`;
const TEMPO=`<div class="azs-tempo"><span class="label" id="tempo">Tempo</span><div class="azs-join" role="group" aria-labelledby="tempo">${[['Langsam',0],['Normal',1],['Schnell',0]].map(([t,on])=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${!!on}">${t}</button>`).join('')}</div></div>`;
const pmenu=(n,titel,online)=>put(n,page(titel,800,360,`<div inert="">${world('calm','Heuernte vor der Burg am Fluss')}
${online?TOP_ON:TOP}
${REST}</div><div class="azs-veil"></div>
<section class="azs-menuw azs-menuw--phone${online?' azs-menuw--online':''}" role="dialog" aria-modal="true" aria-labelledby="menu-title" aria-describedby="menu-text" data-ui><header><h1 class="title-md" id="menu-title" tabindex="-1">Menü</h1><p class="label" id="menu-text">${online?'Die Partie läuft weiter.':'Die Partie ist angehalten.'}</p></header>
<div class="azs-menuw__row">${mbtn('Fortsetzen','')}${mbtn('Forschung')}</div>${online?'':TEMPO}
<div class="azs-menuw__row">${online?'':mbtn('Speichern')}${mbtn('Einstellungen')}${mbtn('Partie verlassen')}</div></section>`));
pmenu('PhoneMenu','Auenzwist: Menü');pmenu('PhoneMenuOnline','Auenzwist: Menü, online',true);

// Bedientabelle direkt aus CONTROLS.md, damit nichts auseinanderläuft
const md=fs.readFileSync(path.join(W,'CONTROLS.md'),'utf8').split('## 1. Bedientabelle')[1].split('### Feinheiten')[0];
const rows=md.split(/\r?\n/).filter(l=>l.startsWith('|')).slice(2).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()));
const KEYS=/(?<![\wäöüß-])(Umschalt|Pfeiltasten|Eingabe|Leertaste|Rücktaste|Esc|Entf|Tab|Komma|Punkt|[WASDTGQERVFHXBOICKPLMN]|[123])(?![\wäöüß-])/g;
const key=t=>t.replace(KEYS,'<kbd class="azs-key">$1</kbd>');
const groups=[['Karte',0,3],['Auswahl',3,8],['Truppen',8,13],['Bauen',13,18],['Gebäude und Abbrechen',18,21],['Ansicht und Partie',21,28],['Karte, Forschung und Partieende',28,99]];
const cap=t=>t.replace(/^wie Maus$/,'Knopf mit Kreuz, bei Vorschau „Abbrechen“, bei Mauern „Fertig“');
let tb='';for(const [g,a,b] of groups){tb+=`<tbody><tr><th class="azs-ctl__group title-sm" colspan="4" scope="colgroup">${g}</th></tr>\n`+rows.slice(a,b).map(r=>`<tr><th scope="row" class="label">${r[0]}</th><td>${r[1]}</td><td>${key(r[2])}</td><td>${cap(r[3])}</td></tr>`).join('\n')+'</tbody>\n'}
console.log('Bedienzeilen',rows.length,rows.map(r=>r[0]).join(' / '));
const CTL_H=2572; // gemessene Höhe, steht auch in canvas.json
put('Controls',page('Auenzwist: Bedienung',1200,0,`<h1 class="title-lg">Bedienung</h1>
<table class="azs-ctl body"><thead><tr class="label"><th scope="col">Aktion</th><th scope="col">Maus</th><th scope="col">Tastatur</th><th scope="col">Touch</th></tr></thead>
${tb}</table>`,'azs-controls',CTL_H));
