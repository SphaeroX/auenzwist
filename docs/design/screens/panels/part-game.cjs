// Bereich game: Spiel auf dem Desktop, Karte, Forschung und Partieende
const L=require('./lib.cjs');require('./game-icons.cjs');const M=require('./game-map.cjs');
const {ico,own,crest,TOP,TAB,SIGN,tool,close,page,put,buildBar,kbd,keys,deskBtn,stage,deskHead,deskNews,deskRest,deskPage,HAMMER}=L;
const g=(n,s)=>own('game-'+n,s);
const vor=(n,s=22,alt='')=>`<img src="./assets/Ritterkarte/${n}.svg" alt="${alt}" width="${s}" height="${s}"/>`;
const shut=(label,key='Esc')=>close(label).replace('<button ',`<button${keys(key)} `);

/* ---------- Spiel auf dem Desktop ---------- */
const S={calm:'screens/desk-calm',build:'screens/desk-build',sel:'screens/desk-selected',troops:'screens/desk-troops',letter:'screens/desk-letter'};
put('DeskMain',deskPage('Auenzwist: Überblick',`${stage({img:S.calm,alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${deskHead()}
${deskNews()}
${deskRest()}`,'azs-desk--play azs-game-main'));

// Offene Tafel unten: rechts bleiben Karte und Burg erreichbar
const right=`<div class="azs-drest azs-game-right"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
// Knopf mit Zeichen über dem Wort, Taste oben rechts
const dtool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
const hint=t=>`<p class="azs-game-hint label" data-ui>${t}</p>`;
const bild=`<span class="azs-game-bild"><img src="./assets/Ritterkarte/mill.jpg" alt=""/></span>`;

const bar=buildBar().replace('Wassermühle, kostet 80 Holz, 40 Stein" aria-pressed="false"','Wassermühle, kostet 80 Holz, 40 Stein" aria-pressed="true"').replace(/<button type="button" class="az-close"/,`<button${keys('Esc')} type="button" class="az-close"`);
if(!/Stein" aria-pressed="true"/.test(bar))throw new Error('DeskBuild: Mühle nicht gewählt');
put('DeskBuild',deskPage('Auenzwist: Wassermühle bauen',`${stage({img:S.build,alt:'Vorschau der Wassermühle am Ufer, daneben eine Baustelle',pos:'50% 100%'})}
${deskHead()}
${deskNews()}
<div class="azs-game-dock"><div class="azs-game-over">${hint('Linksklick auf den Bauplatz baut.')}${right.replace('azs-drest azs-game-right','azs-drest azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${bar}
<div class="azs-game-place" role="group" aria-label="Wassermühle platzieren"><div class="azs-game-place__head"><span class="title-sm">Wassermühle</span><span class="azs-game-preis label"><span>80 Holz</span>${vor('wood')}<span>40 Stein</span>${vor('stone')}</span></div>
<p class="azs-game-ok body" role="status">${ico('success',24)}<span>Guter Platz, die Strömung reicht.</span></p>
<div class="azs-game-place__row">${deskBtn({icon:own('rotate',24),word:'Drehen',key:'R'})}${deskBtn({word:'Abbrechen',key:'Esc'})}</div>
${deskBtn({icon:HAMMER,word:'Mühle bauen',key:'Eingabe',kind:'',cls:'az-btn--block'})}</div></section></div>`,'azs-desk--play azs-game-bau'));

put('DeskBuilding',deskPage('Auenzwist: Wassermühle',`${stage({img:S.sel,alt:'Gewählte Wassermühle, ein Karren bringt Korn',pos:'50% 100%'})}
${deskHead()}
${deskNews()}
<section class="azs-game-tafel" aria-label="Gebäude" data-ui>
<button type="button" class="azs-game-name" aria-label="Wassermühle, mahlt Korn zu Mehl, Erklärung öffnen">${bild}<span class="azs-lines"><span class="title-sm">Wassermühle</span><span class="body azs-dim">Mahlt Korn zu Mehl</span></span>${ico('info',20)}</button>
<div class="azs-game-fact">${ico('flour',40)}<span class="azs-lines"><span class="label"><span class="value">6</span> Mehl je Minute</span><span class="caption azs-dim">bei voller Besetzung 9</span></span></div>
<div class="azs-game-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',32)}${own('worker',32)}${own('worker-missing',32)}<span class="label">2 von 3</span></span><span class="caption azs-warn">${ico('warning',20)}1 Arbeiter fehlt</span></span></div>
<div class="azs-row azs-end"><button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="false" aria-label="Vorrang"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>
</section>
${right}`));

put('DeskTroops',deskPage('Auenzwist: Ritter zu Fuß',`${stage({img:S.troops,alt:'Zwölf Ritter von Binsenfurt im Schildwall, gegenüber die Vorhut von Sturmhut'})}
${deskHead()}
${deskNews()}
<div class="azs-game-stack">${hint('Rechtsklick auf den Boden: bewegen. Angreifen erst nach Ende der Frist.')}
<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="Ritter zu Fuß, 12 von 12 Mann, Moral 82 Prozent, standhaft, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">Ritter zu Fuß</span><span class="label">12 von 12 Mann</span><span class="body">Moral 82&nbsp;%, standhaft</span></span>${ico('info',20)}</button>
<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join">${dtool(own('line',30),'Linie','','aria-pressed="false"')}${dtool(own('wedge',30),'Keil','','aria-pressed="false"')}${dtool(own('shieldwall',30),'Schildwall','','aria-pressed="true"')}</div>${kbd('F')}</div>
<div class="azs-row azs-end">${dtool(own('hold',30),'Halten','H','aria-pressed="false"')}${dtool(own('retreat',30),'Rückzug','X')}${dtool(own('several',30),'Mehrere','V','aria-pressed="false"')}${dtool(own('group',30),'Gruppe','','aria-expanded="false"')}${shut('Auswahl aufheben')}</div>
</section></div>
${right}`));

put('DeskLetter',deskPage('Auenzwist: Fehdebrief',`${stage({img:S.letter,alt:'Reiter von Sturmhut an der Weide am Westufer',pos:'40% 40%'})}
${deskHead()}
${deskNews({letter:'open'})}
${deskRest()}`));

/* ---------- Karte ---------- */
const poly=pts=>pts.map(p=>p.map(v=>v.toFixed(0)).join(',')).join(' ');
const ort=(x,z,t,c='')=>`<span class="azs-game-ort place ${c}" style="${M.at(x,z)}">${t}</span>`;
const wap=(x,z,h)=>`<img class="azs-game-wap" style="${M.at(x,z)}" src="./assets/Ritterkarte/crest-${h}.svg" alt=""/>`;
const grp=(x,z,n,i)=>`<span class="azs-game-grp value" style="${M.at(x,z)}">${n}</span>`;
// Märkte auf dem Handy: römische Ziffer im Bild und in der Zeile darunter, damit sie nicht wie Gruppen aussehen
const mkt=(x,z,n)=>`<span class="azs-game-mkt" style="${M.at(x,z)}">${n}</span>`;
const karte=(cam,klein)=>{const v=poly(M.view(cam,klein?800/360:1.6));return `<div class="azs-game-karte" tabindex="0" role="application" aria-label="Kartenbild. Pfeiltasten bewegen eine Marke, Eingabe springt dorthin."><div class="azs-game-karte__in"><img src="./assets/screens/game-map.svg" alt="" width="720" height="600"/>
<svg viewBox="0 0 720 600" aria-hidden="true"><polygon points="${v}" fill="#f8f1e0" fill-opacity=".22" stroke="#2a211b" stroke-width="${klein?9:7}"></polygon><polygon points="${v}" fill="none" stroke="#f8f1e0" stroke-width="${klein?5:4}"></polygon></svg>
${wap(-150,-288,'sturmhut')}${wap(-88,-34,'binsenfurt')}${wap(...[M.MARKT.bruecke[0]+23,M.MARKT.bruecke[1]-22],'binsenfurt')}${wap(M.MARKT.west[0]-30,M.MARKT.west[1]-14,'sturmhut')}
${klein?ort(-196,146,'Aue')+mkt(168,-24,'I')+mkt(-142,-164,'II')+mkt(-112,46,'III'):`${ort(118,14,'Brückenmarkt','azs-game-ort--r')}${ort(-196,-118,'Westmarkt')}${ort(-170,22,'Furtmarkt')}${ort(-68,86,'Aue','azs-game-ort--fluss')}${ort(-76,-150,'Tannwald')}`}${ort(klein?96:92,klein?-252:-226,'Westufer')}
${klein?grp(68,-190,1)+grp(126,-190,2):grp(73,-190,1)+grp(113,-190,2)}</div></div>`};
const recht=(ort,haus,name,nr)=>`<li>${haus?crest(haus,'az-crest--sm'):'<span class="azs-game-frei" aria-hidden="true"></span>'}<span class="azs-lines"><span class="name">${ort}</span><span class="caption">${nr?`<b class="azs-game-mkt">${nr}</b> `:''}${name}</span></span></li>`;
const rechte=nr=>`<ul aria-label="Marktrechte" class="azs-game-rechte">${recht('Brückenmarkt','binsenfurt','Binsenfurt',nr&&'I')}${recht('Westmarkt','sturmhut','Sturmhut',nr&&'II')}${recht('Furtmarkt','','frei',nr&&'III')}</ul>`;
const G3='aria-disabled="true" aria-label="Gruppe 3 ist noch nicht gemerkt."';
put('DeskMap',deskPage('Auenzwist: Karte',`${stage({img:S.calm,alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${deskHead()}
${deskNews({msg:SIGN})}
<section class="azs-game-mapp" role="dialog" aria-labelledby="map-title" data-ui>
<div class="azs-game-kopf"><h1 class="title-md" id="map-title" tabindex="-1">Karte</h1></div>
<div class="azs-game-mapp__mid">${karte([60,67,107,8,11,2,39])}
<div class="azs-game-mapp__btn">${deskBtn({icon:g('naeher',24),word:'Näher',key:'T'})}${deskBtn({icon:g('weiter',24),word:'Weiter weg',key:'G'})}${deskBtn({icon:g('links',24),word:'Links drehen',key:'Q'})}${deskBtn({icon:g('rechts',24),word:'Rechts drehen',key:'E'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}
<div class="azs-game-grps"><button type="button" class="az-btn az-btn--secondary"${keys('1')} aria-label="Gruppe 1, Ritter zu Fuß">${ico('troops',24)}<span class="value">1</span></button><button type="button" class="az-btn az-btn--secondary"${keys('2')} aria-label="Gruppe 2, Bogenschützen">${own('bow',24)}<span class="value">2</span></button><button type="button" class="az-btn az-btn--secondary"${keys('3')} ${G3}><span class="value">3</span></button></div></div></div>
<h2 class="title-sm">Marktrechte</h2>${rechte()}
<p class="body azs-game-satz">Wer alle drei Marktrechte zehn Minuten lang hält, gewinnt.<br/>Oder du eroberst die gegnerische Marktburg.</p>
${shut('Karte schließen','K')}</section>
${deskRest({map:true})}`,'azs-desk--play azs-game-main'));

const REST_L=`<div class="azs-rest"><div class="azs-row"><button type="button" class="az-btn azs-build label">${HAMMER}Bauen</button>
<button type="button" class="az-btn az-btn--secondary azs-squad" aria-label="Gruppe 1, Ritter zu Fuß">${ico('troops',28)}<span class="value" aria-hidden="true">1</span></button>
<button type="button" class="az-btn az-btn--secondary azs-squad" aria-label="Gruppe 2, Bogenschützen">${own('bow',28)}<span class="value" aria-hidden="true">2</span></button></div></div>`;
const ptool=(img,w,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-ptool" ${extra}>${img}<span>${w}</span></button>`;
put('PhoneMap',page('Auenzwist: Karte',800,360,`${L.world('calm','Heuernte vor der Burg am Fluss')}
${TOP.replace(/<p class="azs-time[\s\S]*<\/p>/,'')}
<div class="azs-news">${TAB}${SIGN}</div>
${REST_L}
<section class="azs-game-pmap" role="dialog" aria-labelledby="map-title" data-ui>
<div class="azs-game-kopf"><h1 class="title-sm" id="map-title">Karte</h1><p class="caption">Sommer, <strong>16:20</strong></p></div>
<div class="azs-game-pmap__mid">${karte([44.96,37.95,66.9,24.66,1.35,23.75,26.05],true)}
<div class="azs-game-pmap__btn">${ptool(g('naeher',22),'Näher')}${ptool(g('weiter',22),'Weiter weg')}${ptool(g('links',22),'Links','aria-label="Links drehen"')}${ptool(g('rechts',22),'Rechts','aria-label="Rechts drehen"')}${ptool(own('castle',22),'Burg')}<div class="azs-game-pgrp">${[[1,'Gruppe 1, Ritter zu Fuß'],[2,'Gruppe 2, Bogenschützen']].map(([n,a])=>`<button type="button" class="az-btn az-btn--secondary" aria-label="${a}"><span class="value">${n}</span></button>`).join('')}<button type="button" class="az-btn az-btn--secondary" ${G3}><span class="value">3</span></button></div></div></div>
${rechte(1)}
${close('Karte schließen')}</section>`));

/* ---------- Forschung ---------- */
const WEGE=[['Handel','trade','2 von 5',2,[['marktordnung','Marktordnung'],['stapelplatz','Stapelplatz'],[['zollrecht','Zollrecht'],['geleitrecht','Geleitrecht']],['wechselstube','Wechselstube'],[['soldvertraege','Soldverträge'],['markttag','Markttag']]]],
['Festungsbau','','1 von 5',1,[['bauhuette','Bauhütte'],['fallgatter','Fallgatter'],[['wassergraben','Wassergraben'],['zwinger','Zwinger']],['hurden','Hurden'],[['bergfried','Bergfried'],['vorwerk','Vorwerk']]]],
['Kriegskunst','weapons','0 von 5',0,[['schmiedekunst','Schmiedekunst'],['marschordnung','Marschordnung'],[['lanzenangriff','Lanzenangriff'],['spiesswall','Spießwall']],['feldlager','Feldlager'],[['ruestmeister','Rüstmeister'],['einschliessung','Einschließung']]]]];
const KOST=[[60,'1:00'],[120,'2:00'],[200,'3:00'],[300,'4:00'],[420,'5:00']];
const wegIcon=(w,s)=>w[1]?ico(w[1],s):own('castle',s);
const ST={done:['Erforscht',ico('success',20)],open:['Möglich',''],locked:['Gesperrt',g('schloss',20)]};
const step=([id,name],st,sel,s)=>`<button type="button" class="azs-game-step" data-state="${st}" aria-pressed="${sel}" tabindex="${sel?0:-1}" ${st==='locked'?'aria-disabled="true"':''}>${g(id,s)}<span class="azs-game-step__t"><span class="name">${name}</span><span class="caption">${ST[st][1]}${ST[st][0]}</span></span></button>`;
const cell=(w,i,s)=>{const st=i<w[3]?'done':i===w[3]?'open':'locked',e=w[4][i],pair=Array.isArray(e[0]);return `<div class="azs-game-cell">${pair?`${step(e[0],st,e[0][0]==='zollrecht',s)}<span class="azs-game-oder caption">oder</span>${step(e[1],st,false,s)}`:step(e,st,false,s)}</div>`};
const river=f=>`<span class="az-river azs-game-fluss" style="--az-fill:${f}" aria-hidden="true"><span class="az-river__current"></span></span>`;
const kosten=(k)=>`<span class="azs-game-kost">${vor('coin',20)}<span class="value">${k[0]}</span><span class="azs-game-kost__z">${g('zeit',20)}${k[1]}</span></span>`;
const EFFEKT='Fremde Flöße und Karren zahlen dir Münzen, wenn sie an deiner Anlegestelle vorbeikommen.',VERZICHT='Damit verzichtest du in dieser Partie auf das Geleitrecht.';
put('DeskResearch',deskPage('Auenzwist: Forschung',`${stage({img:S.calm,alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${deskHead()}
<section class="azs-game-fo" role="dialog" aria-labelledby="fo-title" data-ui>
<div class="azs-game-fo__main"><header class="azs-game-fo__head">${ico('research',48)}<div><h1 class="title-lg" id="fo-title">Forschung</h1><p class="body">Die Schreibstube ist frei.</p></div></header>
<div class="azs-game-tree"><div class="azs-game-stufen"><span></span>${KOST.map((k,i)=>`<div><span class="label">Stufe ${i+1}</span>${kosten(k)}</div>`).join('')}</div>
${WEGE.map((w,wi)=>`<div class="azs-game-weg" role="group" aria-label="${w[0]}, ${w[2]}"><div class="azs-game-weg__h">${wegIcon(w,48)}<h2 class="title-sm">${w[0]}</h2><span class="caption">${w[2]}</span></div><div class="azs-game-weg__s">${river(['47%','24%','0%'][wi])}${w[4].map((_,i)=>cell(w,i,32)).join('')}</div></div>`).join('')}</div></div>
<aside class="azs-game-vor" aria-label="Zollrecht"><div class="azs-game-vor__bild"><img src="./assets/screens/desk-calm.jpg" alt="Standbild: Ein Lastkahn mit Fässern vor dem Wassertor"/></div>
<div class="azs-game-vor__in"><p class="label azs-game-kick">Handel, Stufe 3</p><h2 class="title-md">Zollrecht</h2><p class="body">${EFFEKT}</p>
<ul class="azs-game-preisliste body"><li>${vor('coin',28)}<strong>200 Münzen</strong></li><li>${g('zeit',28)}<strong>3:00 Minuten</strong></li></ul><p class="body azs-dim">Danach bleiben dir 312 Münzen.</p>
<p class="azs-game-verzicht body">${ico('warning',28)}<span>${VERZICHT}</span></p>
<button type="button" class="az-btn az-btn--block label">Zollrecht erforschen</button></div>${close('Forschung schließen').replace('<button ',`<button${keys('N')} `)}</aside>
</section>`));

put('PhoneResearch',page('Auenzwist: Forschung',800,360,`<section class="azs-game-pfo" role="dialog" aria-labelledby="fo-title">
<nav class="azs-game-tabs" role="tablist" aria-label="Wege">${WEGE.map((w,i)=>`<button type="button" role="tab" aria-selected="${!i}" class="azs-game-tab">${wegIcon(w,30)}<span><span class="compact-label">${w[0]}</span><span class="compact-min">${w[2]}</span></span></button>`).join('')}</nav>
<div class="azs-game-pweg" role="tabpanel" aria-label="Handel">${river('47%')}${KOST.map((k,i)=>`<div class="azs-game-pcell"><span class="azs-game-pkost compact-min">${vor('coin',16)}${k[0]}<span>${k[1]}</span></span>${cell(WEGE[0],i,28)}</div>`).join('')}</div>
<div class="azs-game-pvor"><div class="azs-game-pvor__t" tabindex="0"><p><span class="compact-title">Zollrecht</span> <span class="caption azs-dim">Handel, Stufe 3</span></p><p class="compact-body azs-game-pwarn">${ico('warning',20)}<span>${VERZICHT}</span></p><p class="compact-body">${EFFEKT}</p></div>
<div class="azs-game-pvor__k"><p class="label">${vor('coin',22)}200 Münzen ${g('zeit',22)}3:00 Minuten</p><p class="caption azs-dim">Danach bleiben dir 312 Münzen.</p><button type="button" class="az-btn az-btn--block label">Zollrecht erforschen</button></div></div>
<header class="azs-game-pfo__head">${ico('research',28)}<h1 class="title-sm" id="fo-title">Forschung</h1><p class="caption">Die Schreibstube ist frei.</p><p class="azs-game-pfo__geld label" aria-label="512 Münzen">${vor('coin',24)}<span class="value">512</span></p><p class="caption">Sommer, <strong>16:20</strong></p><button type="button" class="azs-top__btn" aria-label="Pause">${ico('pause',22)}</button>${close('Forschung schließen')}</header>
</section>`));

/* ---------- Partieende ---------- */
const NB='\u202f';
const ZEILEN=['Marktrechte am Ende','Bewohner am Ende','Gefallene','Eingenommene Münzen','Erforschte Stufen'];
const SIEG={wappen:'binsenfurt',titel:'Binsenfurt hat gesiegt.',grund:'Du hast alle drei Marktrechte zehn Minuten lang gehalten.',zeit:['Frühling','38:10'],z:[[3,0],[71,44],[29,47],[`1${NB}860`,`1${NB}120`],[9,5]],v:[['17:50','Die Fehde beginnt.'],['23:40','Im zweiten Winter geht dir das Brot aus.'],['28:10','Du hältst alle drei Marktrechte.']],s:'Ohne Brot sank die Stimmung auf 41&nbsp;%, und neun Bewohner zogen fort.'};
const NIED={wappen:'sturmhut',titel:'Deine Marktburg ist gefallen.',grund:'Sturmhut hat das Westtor gebrochen und die Burg genommen.',zeit:['Herbst','31:40'],z:[[1,2],[38,66],[52,33],[`1${NB}010`,`1${NB}690`],[6,7]],v:[['17:50','Die Fehde beginnt.'],['26:20','Sturmhut hält das zweite Marktrecht.'],['29:30','Das Westtor bricht.']],s:'Am Westtor stand kein Trupp, als der Angriff begann.'};
const tab=(e,gr)=>`<table class="azs-game-tab2"><thead><tr class="label"><td></td>${[['binsenfurt','Binsenfurt'],['sturmhut','Sturmhut']].map(([c,n])=>`<th scope="col"><span>${crest(c,gr)}${n}</span></th>`).join('')}</tr></thead><tbody>${ZEILEN.map((n,i)=>`<tr><th scope="row" class="body">${n}</th><td class="value">${e.z[i][0]}</td><td class="value">${e.z[i][1]}</td></tr>`).join('')}</tbody></table>`;
const lauf=(e,T)=>`<h2 class="${T}">Verlauf</h2><ol class="azs-game-lauf body">${e.v.map(([z,t])=>`<li><strong>${z}</strong><span>${t}</span></li>`).join('')}</ol><h2 class="${T}">Was schlecht lief</h2><p class="body">${e.s}</p>`;
const KNOPF=`<button type="button" class="az-btn label">Noch eine Partie</button><button type="button" class="az-btn az-btn--secondary label">Zur Startseite</button>`;
const ende=(n,titel,bild,alt,e,cls)=>put(n,deskPage(titel,`${stage({img:bild,alt,veil:true})}
<main class="azs-game-end ${cls}" role="dialog" aria-labelledby="end-title" aria-describedby="end-why" data-ui>
<header>${crest(e.wappen)}<div><h1 class="title-lg" id="end-title" tabindex="-1">${e.titel}</h1><p class="body" id="end-why">${e.grund}</p><p class="label azs-dim">${e.zeit[0]}, <strong>${e.zeit[1]}</strong></p></div></header>
<div class="azs-game-end__in">${tab(e,'az-crest--sm')}<div class="azs-game-end__text">${lauf(e,'title-sm')}</div></div>
<footer>${KNOPF}</footer></main>`,cls));
ende('DeskEnd','Auenzwist: Sieg','screens/end-win','Unter dem Banner von Binsenfurt handeln Bauern und Händler auf dem Markt vor der Burg, Wachen stehen dabei',SIEG,'azs-game--sieg');
ende('DeskDefeat','Auenzwist: Niederlage','screens/end-loss','Burghof mit dem Tuch von Sturmhut am Bergfried, Bewohner ziehen ab',NIED,'azs-game--nied');
const pende=(n,titel,bild,alt,e)=>put(n,page(titel,800,360,`<div class="azs-stage"><img src="./assets/screens/${bild}.jpg" alt="Standbild: ${alt}"/></div><div class="azs-veil"></div>
<main class="azs-game-pend" role="dialog" aria-labelledby="end-title" aria-describedby="end-why">
<header>${crest(e.wappen)}<div><h1 class="title-md" id="end-title">${e.titel}</h1><p class="body" id="end-why">${e.grund}</p></div><p class="azs-game-pend__zeit label">${e.zeit[0]}, <strong>${e.zeit[1]}</strong></p></header>
<div class="azs-game-pend__in" tabindex="0">${tab(e,'az-crest--sm')}<div>${lauf(e,'compact-title')}</div>${L.MORE}</div>
<footer><button type="button" class="az-btn az-btn--secondary label">Zur Startseite</button><button type="button" class="az-btn label">Noch eine Partie</button></footer></main>`));
pende('PhoneEnd','Auenzwist: Sieg','end-win','Unter dem Banner von Binsenfurt handeln Bauern und Händler auf dem Markt vor der Burg, Wachen stehen dabei',SIEG);
pende('PhoneDefeat','Auenzwist: Niederlage','end-loss','Burghof mit dem Tuch von Sturmhut am Bergfried, Bewohner ziehen ab',NIED);

/* ---------- Menü ---------- */
const dmenu=(n,titel,online)=>put(n,deskPage(titel,`<div inert="">${stage({img:S.calm,alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${deskHead({online})}
${deskRest()}</div><div class="azs-veil"></div>
<section class="azs-menuw azs-menuw--desk" role="dialog" aria-modal="true" aria-labelledby="menu-title" aria-describedby="menu-text" data-ui><header><h1 class="title-lg" id="menu-title" tabindex="-1">Menü</h1><p class="body" id="menu-text">${online?'Die Partie läuft weiter.':'Die Partie ist angehalten.'}</p></header>
${deskBtn({word:'Fortsetzen',key:'Esc',kind:''})}${online?'':`<div class="azs-tempo"><span class="label" id="tempo">Tempo</span><div class="azs-join" role="group" aria-labelledby="tempo">${[['Langsam',false],['Normal',true],['Schnell',false]].map(([w,on])=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${on}">${w}</button>`).join('')}</div></div>
${deskBtn({word:'Speichern'})}`}${deskBtn({word:'Einstellungen'})}${deskBtn({word:'Partie verlassen'})}</section>`,'azs-desk--play azs-game-main'));
dmenu('DeskMenu','Auenzwist: Menü',false);dmenu('DeskMenuOnline','Auenzwist: Menü, online',true);
