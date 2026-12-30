// Bereich houses (Task_16): Startseite des Spiels mit Hauswahl
// Eigenes Stylesheet assets/ds/houses.css, damit die abgenommene Tafel DeskStart unberührt bleibt.
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,put,stage,deskPage}=L;
save(path.join(OUT,'assets/ds/houses.css'),fs.readFileSync(path.join(__dirname,'houses.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+'<link rel="stylesheet" href="./assets/ds/houses.css">'))};

/* ---------- Schild für „Zugelost“: gevierter Schild in den Feldfarben der vier Häuser ---------- */
const SHIELD='M18 16C52 18 188 18 222 16C225 112 200 210 120 266C40 210 15 112 18 16Z';
save(path.join(OUT,'assets/Ritterkarte/crest-drawn.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" role="img" aria-label="Zugelostes Haus"><clipPath id="s"><path d="${SHIELD}"/></clipPath><g clip-path="url(#s)"><path d="M0 0H120V130H0Z" fill="#27496D"/><path d="M120 0H240V130H120Z" fill="#8E2A23"/><path d="M0 130H120V280H0Z" fill="#3F5B2E"/><path d="M120 130H240V280H120Z" fill="#E3DED2"/><path d="M120 0V280M0 130H240" stroke="#2A211B" stroke-width="5"/></g><path d="${SHIELD}" fill="none" stroke="#2A211B" stroke-width="6" stroke-linejoin="round"/></svg>\n`);

/* ---------- Texte. Die Stile stehen in docs/research/Task_16-opponent-war.md, 6.1 und 15 ---------- */
const HOUSES={
 garbenau:['Garbenau','Reiche Händler.','Sie treiben Handel und sagen dir spät Fehde an.'],
 sturmhut:['Sturmhut','Angriffslustige Ritter.','Ab „mittel“ kommen sie früher, immer mit mehr Rittern.'],
 binsenfurt:['Binsenfurt','Herren des Flusses.','Viele Schützen, kleine Heere überfallen deine Höfe.'],
 quendelstein:['Quendelstein','Festungsbauer.','Sie bauen mehr Türme und greifen seltener an.']};
const DRAWN='Das Los bestimmt deinen Gegner. Sein Wappen verrät ihn.';
const crest=n=>`<img class="az-crest" src="./assets/Ritterkarte/crest-${n}.svg" alt="" width="240" height="280"/>`;
const choice=(n,word,on)=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${on}">${crest(n)}${word}</button>`;
const pick=(id,label,list,line)=>`<div class="azs-house-field"><span class="label" id="${id}">${label}</span><div class="azs-house-pick" role="group" aria-labelledby="${id}">${list.join('')}</div><span class="caption azs-dim">${line}</span></div>`;
const LEVELS={leicht:'Der Gegner lässt dir Zeit zum Aufbauen.',mittel:'Der Gegner rüstet zügig und greift früher an.',schwer:'Der Gegner greift am frühesten an und stellt das größte Heer.'};
const small=(img,t)=>`<button type="button" class="azs-menu-small label">${img}${t}</button>`;
const start=({me,foe,level})=>{
 const against=foe?`Gegen ${HOUSES[foe][0]}`:'Gegner zugelost';
 return `<main class="azs-menu-start azs-menu-paper azs-house-start" data-ui><div class="azs-house-cols"><div>
<h1 class="azs-menu-h1"><img class="azs-menu-mark" src="./assets/Ritterkarte/wordmark.svg" alt="Auenzwist" width="922" height="226"/></h1>
<p class="azs-menu-claim body">Baue am Fluss, versorge dein Volk und nimm die Marktburg deines Gegners.</p>
<div class="azs-menu-gos"><button type="button" class="az-btn azs-menu-go">${crest(foe||'drawn')}<span class="azs-menu-go__text"><span class="azs-menu-go__word">Partie beginnen</span><span class="caption">${against}, ${level}, kleine Karte</span></span></button></div>
<div class="azs-house-field"><span class="label" id="level">Schwierigkeit</span><div class="azs-join" role="group" aria-labelledby="level">${Object.keys(LEVELS).map(n=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${n===level}">${n}</button>`).join('')}</div><span class="caption azs-dim">${LEVELS[level]} Er hat dieselben Waren und sieht dasselbe wie du.</span></div>
<div class="azs-house-field"><label class="label" for="seed">Startwert der Karte</label><div class="azs-row"><input id="seed" class="azs-house-seed label" value="48213"/><button type="button" class="az-btn az-btn--secondary label">Andere Karte</button></div><span class="caption azs-dim azs-house-one">Dieselbe Zahl ergibt dieselbe Karte.</span></div>
</div><div>
${pick('own','Dein Haus',Object.keys(HOUSES).map(n=>choice(n,HOUSES[n][0],n===me)),`${HOUSES[me][1]} Das ändert nur Name, Wappen und Farbe.`)}
${pick('foe','Gegner',[...Object.keys(HOUSES).filter(n=>n!==me).map(n=>choice(n,HOUSES[n][0],n===foe)),choice('drawn','Zugelost',!foe)],foe?HOUSES[foe].slice(1).join(' '):DRAWN)}
</div></div>
<div class="azs-menu-smalls"><button type="button" class="azs-menu-switch label" role="switch" aria-checked="true"><span class="azs-menu-switch__track"><span></span></span>Einführung</button>${small(own('menu-learn',24),'Tasten und Maus')}${small(ico('settings',24),'Einstellungen')}</div>
<footer class="azs-menu-foot caption"><span>Kostenlos. Ohne Konto, ohne Käufe, ohne Werbung.</span></footer></main>`};
const back=stage({img:'screens/start',alt:'Burg von Binsenfurt am Fluss im Morgennebel'}).replace('azs-stage"','azs-stage azs-house-far"');
write('DeskStartHouses',deskPage('Auenzwist: Startseite mit Hauswahl',`${back}\n${start({me:'binsenfurt',foe:'sturmhut',level:'leicht'})}`,'azs-menu'));
write('DeskStartDrawn',deskPage('Auenzwist: Startseite, Gegner zugelost',`${back}\n${start({me:'sturmhut',foe:null,level:'schwer'})}`,'azs-menu'));
