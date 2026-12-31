// Bereich research (Task_18): Schreibstube, Forschungsfenster in allen Zuständen, Bauten und Bedienung der Stufen, Auswertung mit „Erforschte Stufen“
// Eigenes Stylesheet assets/ds/research.css, dazu folk.css bis match.css. Vorhandene Tafeln bleiben unberührt. Vom Agenten entschieden (Auftrag vom 2026-12-25).
const fs=require('fs'),path=require('path');
const L=require('./lib.cjs');
const {OUT,save,ico,own,crest,res,close,put,page,kbd,keys,deskBtn,stage,deskHead,deskNews,deskMsg,deskPage,deskRest,HAMMER}=L;
save(path.join(OUT,'assets/ds/research.css'),fs.readFileSync(path.join(__dirname,'research.src.css'),'utf8'));
const LINK='<link rel="stylesheet" href="./assets/ds/screens.css">';
const write=(n,s)=>{if(!s.includes(LINK))throw new Error(n+': Stylesheet fehlt');put(n,s.replace(LINK,LINK+['folk','trade','war','line','wall','siege','match','research'].map(c=>`<link rel="stylesheet" href="./assets/ds/${c}.css">`).join('')))};
const vor=(n,s=22)=>`<img src="./assets/Ritterkarte/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const g=(n,s=26)=>own('game-'+n,s);
const shut=(l,k='Esc')=>close(l).replace('<button ',`<button${keys(k)} `);
const v=n=>`<span class="value">${n}</span>`;

/* ---------- Werte aus docs/research/Task_18-research.md. Je Stufe: Name mit Fall, Wirkung, „So geht es“ ---------- */
const COST=[40,70,110,150,200],TIME=['1:00','1:30','2:00','2:30','3:00'];
const S={
 marktordnung:['Marktordnung','die Marktordnung','Merke Preise vor. Der Markt kauft oder verkauft, sobald sie erreicht sind.','Lege im Marktfenster je Ware Preis und Bestand fest.'],
 stapelplatz:['Stapelplatz','den Stapelplatz','Waren lagern an der Anlegestelle und fahren mit dem nächsten Floß.','Wähle an der Anlegestelle zwei Waren. Zwei Flöße legen zugleich ab.'],
 zollrecht:['Zollrecht','das Zollrecht','Fremde Flöße und Karren zahlen dir Münzen, wenn sie an deiner Anlegestelle vorbeikommen.','Fremde Kaufleute ziehen vorbei, solange dort jemand arbeitet und kein Feind in der Nähe steht.'],
 geleitrecht:['Geleitrecht','das Geleitrecht','Deine Flöße und Karren fahren auch während einer Fehde unbehelligt.','Dein Markt schickt nun auch Karren über Land. Zoll und Einschließung halten sie nicht auf.'],
 wechselstube:['Wechselstube','die Wechselstube','Fehlt dir beim Bauen eine Ware, kannst du sie mit Münzen bezahlen.','Schalte es beim Bauen ein. Die Vorschau nennt den Preis.'],
 soldvertraege:['Soldverträge','die Soldverträge','Du wirbst Trupps für Münzen an statt aus deinem Volk.','Söldner wohnen und essen nicht bei dir. Auffüllen lassen sie sich nicht.'],
 markttag:['Markttag','den Markttag','Du kannst selbst einen Markttag ausrufen, der Händler und Gäste bringt.','Eine Minute lang bringt dein Verkauf mehr, und dein Volk feiert.'],
 bauhuette:['Bauhütte','die Bauhütte','Arbeiter bessern beschädigte Mauern und Tore von selbst aus.','Das kostet Holz oder Stein und ruht, solange Feinde nahe sind.'],
 fallgatter:['Fallgatter','das Fallgatter','Du kannst ein Tor sofort schließen, auch wenn Feinde darin stehen.','Wähle das Tor. Feinde darunter werden verletzt und hinausgedrängt.'],
 wassergraben:['Wassergraben','den Wassergraben','Du kannst Gräben ziehen. Leitern und Rammen kommen nicht hinüber.','Ziehe ihn dicht vor deine Mauer. Die Zufahrt zum Tor bleibt trocken.'],
 zwinger:['Zwinger','den Zwinger','Vor der Mauer darf eine zweite, niedrige stehen. Schützen schießen über sie hinweg.','Deine Leute steigen hinüber, Feinde müssen sie einreißen.'],
 hurden:['Hurden','die Hurden','Hölzerne Vorbauten auf der Mauer. Schützen treffen Feinde direkt am Mauerfuß.','Dort schützen weder Schirm noch Schildwall, und ein Mann genügt für die Steine.'],
 bergfried:['Bergfried','den Bergfried','Eine Besatzung im Bergfried hält die Marktburg, auch wenn das Tor gefallen ist.','Schicke einen Trupp zu Fuß hinein. Die Burg fällt erst mit seinem letzten Mann.'],
 vorwerk:['Vorwerk','das Vorwerk','Du kannst einen befestigten Turm fern der Burg bauen und besetzen.','Ein Trupp vor Ort baut ihn. Halte Abstand zu Märkten und Burgen.'],
 schmiedekunst:['Schmiedekunst','die Schmiedekunst','Du kannst die Schmiede bauen. Sie macht aus Eisen Werkzeug und Waffen.','Mit Schmiede bildest du auch Schildknechte aus, mit Kornfeld dazu Ritter zu Pferd.'],
 marschordnung:['Marschordnung','die Marschordnung','Mehrere Trupps gehen gleich schnell und kommen gemeinsam an.','Das gilt nun auch, wenn sie von verschiedenen Orten aufbrechen.'],
 lanzenangriff:['Lanzenangriff','den Lanzenangriff','Ritter zu Pferd durchbrechen im Keil eine Linie.','Sie brauchen Anlauf und einen Angriffsbefehl. Schildwälle halten stand.'],
 spiesswall:['Spießwall','den Spießwall','Spießknechte setzen die Spieße ein und halten Reiter auf.','Befiehl „Halten“. Von hinten bleiben sie verwundbar.'],
 feldlager:['Feldlager','das Feldlager','Trupps sammeln sich im Lager und müssen nicht zur Burg zurück.','Ein Trupp zu Fuß schlägt es auf. Hier heilen Verwundete, neue Männer kommen nicht.'],
 ruestmeister:['Rüstmeister','den Rüstmeister','Pioniere bauen Belagerungsgerät auch mitten im Gefecht.','Jeder Trupp zu Fuß in der Nähe packt mit an.'],
 einschliessung:['Einschließung','die Einschließung','Umstellst du eine Burg, kommen keine Waren mehr hinein.','Stelle auf allen vier Seiten einen Trupp auf. Ein freies Viertel hebt sie auf.']};
const WAYS=[['Handel','trade',['marktordnung','stapelplatz',['zollrecht','geleitrecht'],'wechselstube',['soldvertraege','markttag']]],
 ['Festungsbau','',['bauhuette','fallgatter',['wassergraben','zwinger'],'hurden',['bergfried','vorwerk']]],
 ['Kriegskunst','weapons',['schmiedekunst','marschordnung',['lanzenangriff','spiesswall'],'feldlager',['ruestmeister','einschliessung']]]];
const CELL=2,placeOf=id=>{for(const[w,[n,,l]]of WAYS.entries())for(const[i,e]of l.entries())if([].concat(e).includes(id))return {w,n,i,other:[].concat(e).find(o=>o!==id)};throw new Error(id)};
if(Object.keys(S).length!==21||COST.reduce((a,b)=>a+b)!==570)throw new Error('Stufen');

/* ---------- Kopfzeile, wie in den Tafeln von Task_10 bis 14 ---------- */
const head=({time='16:20',wood=240,stone=118,coin=512,food=164,folk='48 von 54'}={})=>{const list=[res('wood','Holz',wood,'+6',`Holz: ${wood}, steigt um 6 je Minute`),res('stone','Stein',stone,'+2',`Stein: ${stone}, steigt um 2 je Minute`),res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute'),res('bread','Nahrung',food,'+9',`Nahrung: ${food}, steigt um 9 je Minute`),res('coin','Münzen',coin,'+12',`Münzen: ${coin}, steigt um 12 je Minute`),res('population','Volk',folk,'',`Volk: ${folk}`).replace('Ritterkarte/population','Icons/population'),res('mood','Stimmung','74&nbsp;%','','Stimmung: 74 Prozent, Gründe zeigen').replace('Ritterkarte/mood','Icons/mood-good').replace('class="az-res-btn"','class="az-res-btn azs-folk-open" aria-expanded="false"')].join('\n');
 const btn=`<button type="button" class="azs-dhead__btn azs-folk-open azs-trade-goods label" aria-expanded="false" aria-label="Waren">${own('trade-goods',30)}<span>Waren</span></button>`;
 const s=deskHead({time}).replace(/<ul class="az-res"[\s\S]*?<\/ul>/,`<ul class="az-res" aria-label="Vorräte">\n${list}\n</ul>`).replace('Sommer, <strong>','<strong>').replace('<p class="azs-dtime',btn+'<p class="azs-dtime');
 if(!s.includes('trade-goods')||s.includes('Sommer')||!s.includes(time))throw new Error('Kopfzeile');return s};
const mapBtns=(cls='azs-game-right')=>`<div class="azs-drest ${cls}"><div class="azs-drow">${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:'aria-expanded="false"'})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
const hbar=(share,label)=>`<span class="azs-war-bar" role="progressbar" aria-label="${label}" aria-valuenow="${share}"><span style="width:${share}%"></span></span>`;
const status=(text,tone)=>`<p class="azs-game-ok body${tone==='error'?' azs-line-bad':tone==='warning'?' azs-wall-warn':''}" role="status">${ico(tone,24)}<span>${text}</span></p>`;

/* ---------- Forschungsfenster: Aufbau wie DeskResearch, neue Preise, Zeile „So geht es“ ---------- */
const WORD={done:['Erforscht',()=>ico('success',20)],open:['Möglich',()=>''],locked:['Gesperrt',()=>g('schloss',20)],shut:['Ausgeschlossen',()=>'']};
const stateOf=(id,o)=>{const p=placeOf(id);if(o.known.includes(id))return'done';if(o.run&&o.run.id===id)return'run';if(p.other&&(o.known.includes(p.other)||o.run&&o.run.id===p.other))return'shut';const before=p.i?[].concat(WAYS[p.w][2][p.i-1]):[];return p.i&&!before.some(b=>o.known.includes(b))?'locked':'open'};
const stepBtn=(id,st,sel,run)=>`<button type="button" class="azs-game-step" data-state="${st}" aria-pressed="${sel}" tabindex="${sel?0:-1}"${st==='locked'||st==='shut'?' aria-disabled="true"':''}>${g(id,32)}<span class="azs-game-step__t"><span class="name">${S[id][0]}</span>${st==='run'?`<span class="caption">Läuft, noch ${run.left}</span>${hbar(run.share,'Fortschritt der Forschung')}`:`<span class="caption">${WORD[st][1]()}${WORD[st][0]}</span>`}</span></button>`;
const kosten=i=>`<span class="azs-game-kost">${vor('coin',20)}<span class="value">${COST[i]}</span><span class="azs-game-kost__z">${g('zeit',20)}${TIME[i]}</span></span>`;
const FILL=['0%','24%','47%','71%','94%','100%'];
const tree=o=>`<div class="azs-game-tree"><div class="azs-game-stufen"><span></span>${COST.map((_,i)=>`<div><span class="label">Stufe ${i+1}</span>${kosten(i)}</div>`).join('')}</div>
${WAYS.map(([n,icon,list])=>{const k=list.filter(e=>[].concat(e).some(id=>o.known.includes(id))).length;return `<div class="azs-game-weg" role="group" aria-label="${n}, ${k} von 5"><div class="azs-game-weg__h">${icon?ico(icon,48):own('castle',48)}<h2 class="title-sm">${n}</h2><span class="caption">${k} von 5</span></div><div class="azs-game-weg__s"><span class="az-river azs-game-fluss" style="--az-fill:${FILL[k]}" aria-hidden="true"><span class="az-river__current"></span></span>${list.map(e=>`<div class="azs-game-cell">${[].concat(e).map(id=>stepBtn(id,stateOf(id,o),id===o.sel,o.run)).join('<span class="azs-game-oder caption">oder</span>')}</div>`).join('')}</div></div>`}).join('')}</div>`;
// Bildausschnitt: Mitte (x, y) in Anteilen des Weltbilds, w = Breite des ganzen Bilds im Rahmen
const pic=([img,x,y,w,alt])=>`<div class="azs-game-vor__bild azs-research-pic"><img src="./assets/screens/${img}.jpg" alt="Standbild: ${alt}" style="width:${w}px;height:${Math.round(w*.625)}px;left:calc(50% - ${Math.round(w*x)}px);top:calc(50% - ${Math.round(w*.625*y)}px)"/></div>`;
const crewLine=(a,note)=>`<div class="azs-research-crew"><span class="azs-crew">${own('worker',32).repeat(a)}${own('worker-missing',32).repeat(2-a)}<span class="label">${a} von 2</span></span>${note}</div>`;
const refuse=(why,tail='')=>`<div class="azs-research-why">${status(why,'error')}${tail?`<p class="caption azs-dim">${tail}</p>`:''}</div>`;
const NEEDS=['Erforsche zuerst Stufe 1.','Erforsche zuerst Stufe 2.','Erforsche zuerst Stufe 3.','Erforsche zuerst Stufe 4.'];
const preview=o=>{const id=o.sel,p=placeOf(id),st=stateOf(id,o),cost=COST[p.i],[n,,does,how]=S[id];
 const off=st==='shut'?refuse(`Ausgeschlossen, du hast ${S[p.other][1]} gewählt.`):st==='locked'?refuse(NEEDS[p.i-1]):!o.room?refuse('Du brauchst eine Schreibstube.','Sie kostet 40 Holz und 30 Stein.'):cost>o.coin?refuse(`Es fehlen ${cost-o.coin} Münzen.`):'';
 const price=`<ul class="azs-game-preisliste body"><li>${vor('coin',28)}<strong>${cost} Münzen</strong></li><li>${g('zeit',28)}<strong>${TIME[p.i]} Minuten</strong></li></ul>`;
 const give=p.other&&(st==='open')?`<p class="azs-game-verzicht body">${ico('warning',28)}<span>Damit verzichtest du in dieser Partie auf ${S[p.other][1]}.</span></p>`:'';
 const low=st==='run'?`<div class="azs-research-run"><p class="label" role="status">Läuft, noch ${o.run.left}</p>${hbar(o.run.share,n+', Fortschritt')}${crewLine(2,'<span class="caption azs-dim">Mit einem Schreiber dauert es doppelt so lang.</span>')}</div>`
  :`${price}${off?'':`<p class="body azs-dim">Danach bleiben dir ${o.coin-cost} Münzen.</p>`}${give}${off}<button type="button" class="az-btn az-btn--block label"${off?' aria-disabled="true"':''}>${n} erforschen</button>`;
 return `<aside class="azs-game-vor azs-research-vor" aria-label="${n}">${pic(o.pic)}
<div class="azs-game-vor__in"><p class="label azs-game-kick">${p.n}, Stufe ${p.i+1}</p><h2 class="title-md">${n}</h2><p class="body">${does}</p><p class="azs-research-how caption"><strong>So geht es:</strong> ${how}</p>
${low}</div>${shut('Forschung schließen','N')}</aside>`};
const research=(n,title,o)=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/desk-calm',alt:'Die eigene Burg am Fluss mit Dorf, Baustelle und Lastkahn'})}
${head({coin:o.coin,time:o.time})}
<section class="azs-game-fo azs-research-win" role="dialog" aria-labelledby="fo-title" data-ui>
<div class="azs-game-fo__main"><header class="azs-game-fo__head">${ico('research',48)}<div><h1 class="title-lg" id="fo-title">Forschung</h1><p class="body">${o.line||'Die Schreibstube ist frei.'}</p></div></header>
${tree(o)}</div>
${preview(o)}
</section>`));
const P0=['marktordnung','stapelplatz','bauhuette'];
research('DeskResearchRun','Forschung läuft',{sel:'zollrecht',known:P0,run:{id:'zollrecht',left:'1:40',share:17},room:true,coin:402,time:'16:40',line:'Die Schreibstube arbeitet am Zollrecht, noch 1:40.',pic:['desk-calm',.136,.788,1440,'Ein Lastkahn mit Fässern vor dem Wassertor']});
research('DeskResearchLocked','Forschung, Stufe gesperrt',{sel:'hurden',known:[...P0,'zollrecht','fallgatter'],room:true,coin:512,time:'20:10',pic:['research-hoard',.44,.18,900,'Hölzerne Hurden auf der Mauer, darunter schieben Männer von Sturmhut ein Schutzdach heran']});
research('DeskResearchShut','Forschung, Stufe ausgeschlossen',{sel:'geleitrecht',known:[...P0,'zollrecht'],room:true,coin:512,time:'18:30',pic:['trade-calm',.67,.60,1500,'Ein Karren mit Fässern auf dem Weg zur Brücke']});
research('DeskResearchPoor','Forschung, zu wenig Münzen',{sel:'wassergraben',known:[...P0,'fallgatter'],room:true,coin:22,time:'19:20',pic:['research-moat',.12,.42,1500,'Ein Wassergraben mit Schilf vor der eigenen Mauer']});
research('DeskResearchNone','Forschung ohne Schreibstube',{sel:'schmiedekunst',known:[],room:false,coin:120,time:'9:10',line:'Du hast noch keine Schreibstube.',pic:['trade-forge',.33,.47,1300,'Eine Schmiede mit offener Halle und Esse']});

/* ---------- Tafeln der Gebäude und Trupps ---------- */
const nameBtn=(img,n,sub)=>`<button type="button" class="azs-game-name" aria-label="${n}, ${sub}, Erklärung öffnen"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${img}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${n}</span><span class="body azs-dim">${sub}</span></span>${ico('info',20)}</button>`;
const fact=(img,label,note='',bad=false,cls='')=>`<div class="azs-game-fact ${cls}">${img}<span class="azs-lines"><span class="label">${label}</span>${note?`<span class="caption ${bad?'azs-warn':'azs-dim'}">${bad?ico('warning',20):''}${note}</span>`:''}</span></div>`;
const crew=(a,b,{none='keine Leute',who='Arbeiter'}={})=>`<div class="azs-game-fact"><span class="azs-lines"><span class="azs-crew">${own('worker',32).repeat(a)}${own('worker-missing',32).repeat(b-a)}<span class="label">${a} von ${b}</span></span>${a===b?'<span class="caption azs-dim">voll besetzt</span>':`<span class="caption azs-warn">${ico('warning',20)}${a?`Es fehlt ein ${who}`:none}</span>`}</span></div>`;
const prio=(on=false)=>`<button type="button" class="az-btn az-btn--secondary azs-game-switch label"${keys('O')} aria-pressed="${on}" aria-label="Vorrang"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Vorrang</span>${kbd('O')}</button>`;
const ends=({work=false,raze=true}={})=>`<div class="azs-row azs-end">${work?prio():''}${raze?deskBtn({word:'Abreißen',key:'Entf',kind:'danger'}):''}${shut('Auswahl aufheben')}</div>`;
const line=b=>`<div class="azs-trade-line">${b}</div>`;
const lines=(n,...l)=>`<section class="azs-game-tafel azs-trade-panel azs-research-panel" aria-label="${n}" data-ui>${l.map(line).join('\n')}</section>`;
const tafel=(n,b)=>`<section class="azs-game-tafel" aria-label="${n}" data-ui>${b}</section>`;
const note=(img,t,tone='')=>`<p class="azs-game-hint azs-war-note label"${tone?` data-tone="${tone}"`:''} role="status">${img}<span>${t}</span></p>`;
const hint=t=>`<p class="azs-game-hint label">${t}</p>`;
const stack=(notes,...parts)=>`<div class="azs-game-stack azs-war-stack"><div class="azs-war-notes" data-ui>${notes}</div>
${parts.join('\n')}</div>`;
const hp=(now,max,word='Unversehrt')=>`<div class="azs-game-fact azs-wall-hp"><span class="azs-lines"><span class="label">${word}</span>${hbar(Math.round(now/max*100),`${now} von ${max} Trefferpunkten`)}<span class="caption azs-dim">${now} von ${max} Trefferpunkte</span></span></div>`;
// Handlung einer Stufe: Knopf und darunter Preis oder Grund
const act=(word,sub,{off=false,on,kind='secondary',icon='',cls=''}={})=>`<div class="azs-research-act ${cls}">${deskBtn({icon,word,kind,attrs:(off?'aria-disabled="true"':'')+(on===undefined?'':` aria-pressed="${on}"`)})}<span class="caption ${off?'azs-research-off':'azs-dim'}">${sub}</span></div>`;
const coins=n=>`<span class="azs-research-coins">${n}${vor('coin',18)}</span>`;
const marks=(s,fit='xMidYMid')=>`<svg class="azs-line-marks" viewBox="0 0 2160 1350" preserveAspectRatio="${fit} slice" aria-hidden="true">${s}</svg>`;
const flag=([x,y],img)=>`<g transform="translate(${x} ${y}) scale(1.5)"><path d="M-6-22H6L0-14Z" fill="var(--parchment-100)" stroke="var(--ink)"/><rect x="-21" y="-64" width="42" height="42" rx="3" fill="var(--parchment-100)" stroke="var(--ink)"/><image href="./assets/${img}.svg" x="-16" y="-59" width="32" height="32"/></g>`;
const ARROWS='<path d="M0-6.500V6.500M-6.500 0H6.500" fill="none" stroke="var(--parchment-100)" stroke-width="2.400"/><path d="M0-11.500 4-6.500H-4ZM0 11.500-4 6.500H4ZM-11.500 0-6.500-4V4ZM11.500 0 6.500 4V-4Z" fill="var(--parchment-100)"/>';
const grip=([x,y],on)=>`<g transform="translate(${x} ${y}) scale(1.5)">${on?`<circle r="18" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="15" fill="var(--woad-600)"/>${ARROWS}`:'<circle r="13" fill="var(--parchment-100)" stroke="var(--ink)" stroke-width="1.500"/><circle r="5.500" fill="var(--woad-600)"/>'}</g>`;
const OK='Icons/success';
const desk=(n,title,img,alt,body,{svg='',news='',right=mapBtns(),pos='50% 0%',h={}}={})=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt,pos,marks:svg?marks(svg,pos==='50% 0%'?'xMidYMin':pos==='50% 100%'?'xMidYMax':'xMidYMid'):''})}
${head(h)}
${news}
${body}
${right}`));

/* ---------- Schreibstube gewählt ---------- */
const STUDY=deskBtn({icon:ico('research',24),word:'Forschung',key:'N',kind:'',cls:'azs-research-go'});
const runFact=(label,share,sub,bad)=>`<div class="azs-game-fact azs-research-work"><span class="azs-lines"><span class="label">${label}</span>${share===null?'':hbar(share,label)}<span class="caption ${bad?'azs-warn':'azs-dim'}">${bad?ico('warning',20):''}${sub}</span></span></div>`;
const scribe=(a,f,sub='Erforscht neue Künste')=>lines('Schreibstube',nameBtn('scriptorium','Schreibstube',sub)+crew(a,2,{who:'Schreiber',none:'Niemand schreibt'})+ends({work:true}),f+`<div class="azs-row azs-end">${STUDY}</div>`);
desk('DeskScribe','Schreibstube gewählt','research-scribe','Gewählte Schreibstube vor der Burg, steinernes Erdgeschoss unter Fachwerk, davor zwei Schreiber',scribe(2,runFact('Zollrecht, noch 1:40',17,'2 Schreiber, volles Tempo')),{h:{coin:402,time:'16:40'}});

/* ---------- Bauleiste ---------- */
const GOODS=[['wood','Holz'],['stone','Stein']];
const words=c=>c.map((n,i)=>n?`${n} ${GOODS[i][1]}`:'').filter(Boolean).join(', ');
const price=(c,s=16)=>`<span class="azs-folk-price">${c.map((n,i)=>n?`<span>${n}${vor(GOODS[i][0],s)}</span>`:'').join('')}</span>`;
const LOCK='<svg class="az-build-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 11V7.500a4.500 4.500 0 0 1 9 0V11" fill="none" stroke="var(--ink)" stroke-width="2"></path><path d="M4.500 10.500H19.500V17Q19.500 21.500 12 22Q4.500 21.500 4.500 17Z" fill="var(--iron-600)" stroke="var(--ink)" stroke-width="1.200"></path><path d="M12 14v4" stroke="var(--parchment-100)" stroke-width="2.200" stroke-linecap="round"></path></svg>';
const PER=' je 20 m';
const CRAFT=[['quarry','Steinbruch',[25,0]],['ironMine','Eisengrube',[30,15]],['flaxField','Flachsfeld',[20,0]],['weaver','Weberei',[40,20]],['forge','Schmiede',[40,30],'locked'],['scriptorium','Schreibstube',[40,30]]];
const WALLS=extra=>[['palisade','Palisade',[20,0],'',PER],['wall','Mauer',[0,140],'',PER],['gate','Tor',[12,0],'','ab'],['wallTower','Mauerturm',[10,60]],['postern','Nebentor',[8,25]],extra,['barracks','Waffenhaus',[50,40]],['tower','Wachturm',[20,50]]];
const tile=([k,n,c,state='',per=''],on)=>`<li><button type="button" class="az-build-tile" aria-label="${n}, kostet ${per==='ab'?'ab ':''}${words(c)}${per&&per!=='ab'?' je 20 Meter':''}${state?', noch nicht erforscht':''}" aria-pressed="${on}"${state?' data-state="locked" aria-disabled="true"':''}><span class="az-build-art"><img src="./assets/Ritterkarte/${k}.jpg" alt=""/></span>${state?LOCK:''}<span class="az-build-name name">${n}</span><span class="az-build-cost caption">${state?'Noch nicht erforscht':`${per==='ab'?'<span class="azs-wall-from">ab</span>':''}${price(c)}${per&&per!=='ab'?`<span>${per}</span>`:''}`}</span></button></li>`;
// Wechselstube: Schalter rechts in der Zeile der Rubriken
const swap=on=>`<button type="button" class="azs-research-swap label" aria-pressed="${on}"><span class="azs-switch__track"><span class="azs-switch__knob"></span></span><span>Fehlendes mit Münzen bezahlen</span></button>`;
const bar=(tiles,cat,pick,sw)=>`<div class="az-build" data-open="true"><div class="az-build-panel"><div class="az-build-cats" role="group" aria-label="Kategorie">${['Alle','Versorgung','Handwerk','Handel','Verteidigung'].map(c=>`<button type="button" class="az-build-cat label" aria-pressed="${c===cat}">${c}</button>`).join('')}${sw===undefined?'':swap(sw)}</div><ul class="az-build-tiles azs-folk-tiles azs-trade-tiles azs-wall-tiles azs-research-tiles" data-few="true" style="--n:${tiles.length}">${tiles.map(t=>tile(t,t[0]===pick)).join('')}</ul>${shut('Bauen schließen')}</div></div>`;
const build=(n,title,img,alt,svg,hintText,band,panel,h={})=>write(n,deskPage('Auenzwist: '+title,`${stage({img:'screens/'+img,alt,pos:'50% 100%',marks:svg?marks(svg,'xMidYMax'):''})}
${head(h)}
<div class="azs-game-dock"><div class="azs-game-over"><p class="azs-game-hint label" data-ui>${hintText}</p>${mapBtns('azs-game-inline')}</div>
<section class="azs-game-band" aria-label="Bauen" data-ui>${band}
${panel}</section></div>`,'azs-desk--play azs-game-bau'));
const place=(n,top,text,tone,row,extra='')=>`<div class="azs-game-place azs-research-place" role="group" aria-label="${n}"><div class="azs-game-place__head"><span class="title-sm">${n}</span><span class="azs-game-preis label">${top}</span></div>
${extra}${status(text,tone)}
<div class="azs-game-place__row">${row}</div>
${deskBtn({icon:HAMMER,word:n+' bauen',key:'Eingabe',kind:'',cls:'az-btn--block',attrs:tone==='error'?'aria-disabled="true"':''})}</div>`;
const both=c=>c.map((x,i)=>x?`<span>${x} ${GOODS[i][1]}</span>${vor(GOODS[i][0])}`:'').join('');
const DRAG=deskBtn({icon:own('move',24),word:'Ende wechseln',key:'R'})+deskBtn({word:'Fertig',key:'Esc'}),PULL='Linksklick oder Pfeiltasten setzen das Ende.';
build('DeskScribeBuild','Schreibstube bauen','folk-plan','Blaue Bauvorschau auf freiem Grund im Dorf vor der Burg','','Die Schreibstube öffnet dir die drei Wege der Forschung.',bar(CRAFT,'Handwerk','scriptorium'),place('Schreibstube',both([40,30]),'Guter Platz.','success',deskBtn({icon:own('rotate',24),word:'Drehen',key:'R'})+deskBtn({word:'Abbrechen',key:'Esc'})),{time:'9:10',coin:120});
// Punkte aus der Kamera der Szene (render-source/research)
build('DeskMoat','Wassergraben ziehen','research-moat','Vor der eigenen Mauer liegt links des Tors ein Wassergraben mit Schilf, rechts sind vier Felder blau geplant',flag([1662,470],OK)+grip([1190,563])+grip([2083,552],true),PULL+' Die Zufahrt zum Tor bleibt trocken.',bar(WALLS(['moat','Wassergraben',[20,0],'',PER]),'Verteidigung','moat'),place('Wassergraben',`<span>16 m, 16 Holz</span>${vor('wood')}`,'Dicht vor deiner Mauer.','success',DRAG),{time:'22:40',stone:340});
const swapFor=(miss,value)=>Math.ceil(miss*value*140/1000);
if(swapFor(372,13)!==678)throw new Error('Wechselstube weicht vom Plan ab');
const HAVE=40,NEED=4*14,MISS=NEED-HAVE;
build('DeskWard','Zwinger ziehen, Fehlendes mit Münzen bezahlen','research-ward','Vor der eigenen Mauer steht links des Tors eine niedrige Zwingermauer, rechts sind vier Felder blau geplant',flag([1580,575],OK)+grip([1080,605])+grip([2014,594],true),PULL,bar(WALLS(['outerWall','Zwinger',[0,70],'',PER]),'Verteidigung','outerWall',true),place('Zwinger',`<span>16 m, ${NEED} Stein</span>${vor('stone')}`,'Dicht vor deiner Mauer.','success',DRAG,`<p class="azs-research-plus label" role="status">${vor('coin',22)}<span>dazu ${swapFor(MISS,13)} Münzen für ${MISS} Stein</span></p>`),{time:'26:10',stone:HAVE});

/* ---------- Handel: Vormerken, Karren und Markttag, Stapel und Zoll, Söldner ---------- */
const WARES=[['wood','Holz',8,vor('wood',28),240],['stone','Stein',13,vor('stone',28),118],['iron','Eisen',30,vor('iron',28),36],['food','Nahrung',10,vor('bread',28),164],['grain','Korn',15,ico('grain',28),0],['flour','Mehl',38,ico('flour',28),4],['flax','Flachs',15,ico('flax',28),52],['cloth','Tuch',80,ico('cloth',28),28],['tools','Werkzeug',38,ico('tools',28),6],['weapons','Waffen',38,ico('weapons',28),12]];
const W=Object.fromEntries(WARES.map(w=>[w[0],w]));
// Preise wie crates/sim/src/trade.rs: Kaufen 120 % und 8 je Stand, Verkaufen 80 % und 4 je Stand, Floß 110 %
const buy=(m,p)=>Math.ceil(m*(120+8*Math.max(p,0))/100),sell=(m,p,s=80)=>Math.floor(m*(s+4*Math.min(p,0))/100),raft=(k,n)=>n/10*Math.floor(W[k][2]*110/100);
if(sell(8,0)!==6||sell(8,0,110)!==8||raft('wood',20)!==16)throw new Error('Preise weichen vom Plan ab');
const NOW={iron:6,food:-3,cloth:-2};
const trend=p=>p?`<span class="azs-trade-trend caption" data-dir="${p>0?'down':'up'}">${L.arrow()}${p>0?'hoch, fällt':'niedrig, steigt'}</span>`:'<span class="azs-trade-trend caption">üblich</span>';
const deal=(kind,n,c,why)=>`<button type="button" class="az-btn az-btn--secondary label" ${why?'aria-disabled="true" ':''}aria-label="10 ${n} ${kind==='buy'?'kaufen, kostet':'verkaufen, bringt'} ${c} Münzen${why?', gesperrt: '+why:''}"><span class="azs-trade-cost">${kind==='buy'?'':'+'}${c}${vor('coin',18)}</span>${why?`<span class="azs-trade-why">${why}</span>`:''}</button>`;
const ORDERS={wood:['Verkaufen','ab 6, über 100'],iron:['Kaufen','bis 36, unter 60'],cloth:['Verkaufen','ab 64, über 10']};
const order=(k,n,open)=>{const o=ORDERS[k];return `<button type="button" class="az-btn az-btn--secondary label azs-research-order" aria-expanded="${open}"${o?' data-on="true"':''} aria-label="${n} vormerken, ${o?`${o[0]} ${o[1]} Stück`:'aus'}">${o?`<span>${o[0]}</span><span class="azs-trade-why">${o[1]}</span>`:'<span>Aus</span>'}</button>`};
const row=([k,n,m,img,stock],open)=>{const p=NOW[k]||0,s=sell(m,p);return `<tr${k===open?' data-open="true"':''}><th scope="row" class="label"><span class="azs-trade-ware">${img}${n}</span></th><td class="value">${stock}</td><td>${trend(p)}</td><td>${deal('buy',n,buy(m,p),'')}</td><td>${deal('sell',n,s,stock===0?'nichts da':stock<10?`nur ${stock} da`:'')}</td><td>${order(k,n,k===open)}</td></tr>`};
const market=open=>`<section class="azs-game-mapp azs-trade-win azs-trade-market azs-research-market" role="dialog" aria-labelledby="market-title" data-ui>
<header>${own('trade-market',48)}<div><h1 class="title-md" id="market-title" tabindex="-1">Markt</h1><p class="body">Kaufen macht teurer, Verkaufen drückt den Preis. Beides legt sich.</p></div></header>
<table class="azs-game-tab2 azs-trade-tab"><thead><tr class="caption"><th scope="col">Ware</th><th scope="col">Vorrat</th><th scope="col">Preis</th><th scope="col">10 kaufen</th><th scope="col">10 verkaufen</th><th scope="col">Vormerken</th></tr></thead><tbody>
${WARES.map(w=>row(w,open)).join('\n')}</tbody></table>
${shut('Markt schließen')}</section>`;
const stepper=(label,n,unit,less,more)=>`<div class="azs-trade-pick azs-research-stepper"><span class="caption azs-dim">${label}</span><div class="azs-trade-stock"><button type="button" class="az-btn az-btn--secondary" aria-label="${less}">−</button><span class="value" role="status">${n}</span><button type="button" class="az-btn az-btn--secondary" aria-label="${more}">+</button>${unit?`<span class="caption azs-dim">${unit}</span>`:''}</div></div>`;
const preset=(k,mode,a,b,say)=>`<section class="azs-game-tafel azs-research-preset" role="group" aria-labelledby="preset-title" data-ui><h2 class="title-sm" id="preset-title">${W[k][3]}${W[k][1]} vormerken</h2>
<div class="azs-join" role="group" aria-label="Vormerken">${['Kaufen','Verkaufen','Aus'].map(m=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${m===mode}">${m}</button>`).join('')}</div>
<div class="azs-research-two">${a}${b}</div><p class="body">${say}</p></section>`;
const SELLWOOD=preset('wood','Verkaufen',stepper('Münzen je 10, ab',6,'','Niedrigerer Preis','Höherer Preis'),stepper('Im Lager bleiben',100,'','10 weniger behalten','10 mehr behalten'),'Der Markt verkauft je Sekunde 10 Holz, solange der Preis stimmt.');
const marketPanel=(...l)=>lines('Markt',nameBtn('market','Markt','Kauft und verkauft Waren')+l[0],...l.slice(1));
write('DeskPreset',deskPage('Auenzwist: Markt, Preise vormerken',`${stage({img:'screens/trade-market',alt:'Gewählter Markt mit Marktkreuz, vier Ständen und Waage',pos:'50% 100%'})}
${head()}
${market('wood')}
${SELLWOOD}
${tafel('Markt',nameBtn('market','Markt','Kauft und verkauft Waren')+ends())}
${mapBtns()}`,'azs-desk--play azs-game-main azs-research-trade'));
const SHIP=['wood','stone','iron','grain','flax','flour','cloth','tools','weapons'];
const ship=(label,pick,aria)=>`<div class="azs-trade-pick azs-trade-pick--goods"><span class="caption azs-dim">${label}: <strong>${pick.map(k=>W[k][1]).join(' und ')}</strong></span><div class="azs-join" role="group" aria-label="${aria}">${SHIP.map(k=>`<button type="button" class="az-btn az-btn--secondary" aria-pressed="${pick.includes(k)}" aria-label="${W[k][1]}">${W[k][3]}</button>`).join('')}</div></div>`;
const keep=(label,n)=>stepper(label,n,'','10 weniger behalten','10 mehr behalten');
const CARGO=raft('cloth',10);
const cartFact=own('research-cart',40);
const DAY=(o={})=>act('Markttag ausrufen',o.sub||`${coins(40)}<span>20 Nahrung, 60 s</span>`,{off:!!o.off,icon:g('markttag',24)});
const OPENMARKET=deskBtn({icon:own('trade-market',24),word:'Markt öffnen'});
const CART=marketPanel(`<div class="azs-row azs-end">${OPENMARKET}${DAY()}${deskBtn({word:'Abreißen',key:'Entf',kind:'danger'})}${shut('Auswahl aufheben')}</div>`,ship('Karren',['cloth'],'Ware für den Karren')+keep('Bleibt im Lager',10)+fact(cartFact,`${v(10)} Tuch`,'fährt in 0:35')+fact(vor('coin',34),`${v('+'+CARGO)} Münzen`,'60 s nach Abfahrt'));
desk('DeskCart','Markt mit Karren und Markttag','trade-market','Gewählter Markt mit Marktkreuz, vier Ständen und Waage',CART,{pos:'50% 100%',h:{time:'29:30'}});
const TOLL=(a,b,bad)=>fact(own('research-toll',40),a,b,bad);
const STAPLE=(toll)=>lines('Anlegestelle',nameBtn('landing','Anlegestelle','Schickt Waren flussabwärts')+crew(1,1)+fact(own('research-staple',40),'Im Stapel: 20 Holz, 10 Tuch','Platz für je 30')+toll+ends({work:true}),ship('Waren',['wood','cloth'],'Bis zu zwei Waren für die Flöße')+keep('Holz bleibt',100)+keep('Tuch bleibt',10)+fact(own('trade-raft',40),'Zwei Flöße','fahren in 1:20')+fact(vor('coin',34),`${v('+'+(raft('wood',20)+CARGO))} Münzen`,'30 s nach Abfahrt'));
desk('DeskStaple','Anlegestelle mit Stapel und Zoll','trade-landing','Gewählte Anlegestelle mit beladenem Floß, ein zweites fährt den Fluss hinab',STAPLE(TOLL('Zoll: 8 Münzen','je Kaufmann')),{right:mapBtns('azs-game-right azs-research-lift'),pos:'50% 100%',h:{time:'21:00'}});
const hire=(k,n,men,icon,vs,why)=>`<button type="button" class="az-btn az-btn--secondary azs-war-troop" ${why?'aria-disabled="true" ':''}aria-label="${n}, ${men} Mann, für 120 Münzen Sold${why?'. Gesperrt: '+why:''}"><span class="azs-war-troop__top">${own(icon,32)}<span class="azs-lines"><span class="label">${n} <span class="caption azs-war-men">${men} Mann</span></span><span class="azs-war-price"><span>120${vor('coin',18)}</span></span></span></span>${why?`<span class="azs-war-why caption">${own('welt-schloss',20)}<span>${why}</span></span>`:`<span class="azs-war-vs caption"><span>stark</span>${vs[0]}<span>schwach</span>${vs[1]}</span>`}</button>`;
const V=n=>own(n,22),VS={spear:[V('welt-ritter')+V('welt-reiter'),V('welt-schild')],archer:[V('welt-ritter')+V('welt-pionier'),V('welt-reiter')+V('welt-schild')]};
const hireBox=why=>`<div class="azs-war-grid azs-research-hire">${hire('spear','Spießknechte',12,'welt-spiess',VS.spear,why)}${hire('archer','Bogenschützen',10,'bow',VS.archer,why)}</div>`;
const HIRE=`<section class="azs-game-tafel azs-war-train azs-research-sold" aria-labelledby="train-title" data-ui><div class="azs-war-pick"><header class="azs-research-tabs"><h1 class="title-sm" id="train-title">Trupp aufstellen</h1><div class="azs-join" role="group" aria-label="Woher die Männer kommen">${['Aus deinem Volk','Für Sold anwerben'].map((w,i)=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${!!i}">${w}</button>`).join('')}</div></header>${hireBox('')}</div>
<div class="azs-war-about"><h2 class="title-sm">Söldner</h2><p class="body">Wohnen und essen nicht bei dir. Auffüllen lassen sie sich nicht.</p><p class="caption azs-dim">Sofort bereit, danach 40 s Ruhe</p></div></section>`;
desk('DeskHire','Söldner anwerben','war-barracks','Gewähltes Waffenhaus mit überdachter Werkstatt, daneben stehen Trupps bereit',stack('',HIRE,tafel('Waffenhaus',nameBtn('barracks','Waffenhaus','Rüstet Trupps aus')+fact(ico('population',40),v(3)+' frei','Bewohner ohne Arbeit')+ends())),{pos:'50% 50%',h:{time:'31:20',folk:'86 von 92'}});

/* ---------- Festungsbau: Fallgatter, Hurden, Vorwerk, Bergfried ---------- */
const MODE={auto:'Selbsttätig',open:'Offen',shut:'Zu'};
const modes=on=>`<div class="azs-wall-mode" role="group" aria-label="Torstellung, wechseln mit R"><div class="azs-join">${Object.keys(MODE).map(k=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool" aria-pressed="${k===on}">${own('wall-gate-'+k,30)}<span class="label">${MODE[k]}</span></button>`).join('')}</div>${kbd('R')}</div>`;
const drop=(sub,off)=>act('Fallgatter',sub,{off,icon:g('fallgatter',24)});
const gate=(on,d,now=1600)=>lines('Tor',nameBtn('gate','Tor','In der Steinmauer')+hp(now,1600)+ends(),modes(on)+d);
desk('DeskPortcullis','Fallgatter gefallen','research-drop','Das Fallgatter ist unten, Staub steigt auf, davor weichen Männer von Sturmhut zurück, einer sitzt verletzt am Boden',stack(note(g('fallgatter',26),'Drei Feinde standen darunter. Sie sind verletzt und wieder draußen.','good'),gate('shut',drop('Noch 12 Sekunden',true))),{h:{time:'27:15',stone:340}});
const length=(a,b)=>`<div class="azs-game-fact"><span class="azs-lines"><span class="label">${a}</span><span class="caption azs-dim">${b}</span></span></div>`;
const wall=(sub,a)=>tafel('Mauer',nameBtn('wall','Mauer',sub)+hp(2400,2400)+length(v(20)+' m lang','5 Stück')+a+ends());
const RIM=JSON.parse(fs.readFileSync(path.join(__dirname,'wall-points.json'),'utf8')).selected.rim;
const rim=[['var(--ink)',7],['var(--parchment-100)',4]].map(([c,b])=>`<path d="M${RIM.map(q=>q.join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="${b}" stroke-linejoin="round"/>`).join('');
desk('DeskHoard','Hurden bauen','wall-selected','Fertige Steinmauer, das Stück rechts vom Tor ist am Fuß mit heller Linie umrandet',stack('',wall('Trägt Trupps, 5 m hoch',act('Hurden bauen','50 Holz, 40 s',{icon:g('hurden',24)}))),{svg:rim,pos:'50% 50%',h:{time:'28:00',stone:340}});
desk('DeskHoardDone','Mauer mit Hurden','research-hoard','Gewählte Mauer mit hölzernen Hurden und Schindeldach, darunter schieben Männer von Sturmhut ein Schutzdach heran',stack(note(g('hurden',26),'Am Mauerfuß hilft kein Schirm. Ein Mann genügt für die Steine.','good'),wall('Trägt Hurden',act('Hurden stehen','5 von 5 Stück',{off:true,icon:g('hurden',24)}))),{h:{time:'29:10',stone:340}});
const tool=(img,word,key,extra='')=>`<button type="button" class="az-btn az-btn--secondary azs-game-tool"${keys(key)} ${extra}>${img}<span class="label">${word}</span>${kbd(key)}</button>`;
const squad=(name,men,morale)=>`<section class="azs-game-tafel azs-game-tafel--trupp" aria-label="Trupp" data-ui>
<button type="button" class="azs-game-name" aria-label="${name}, ${men}, Moral ${morale} Prozent, standhaft, Erklärung öffnen">${crest('binsenfurt')}<span class="azs-lines"><span class="title-sm">${name}</span><span class="label">${men}</span><span class="body">Moral ${morale}&nbsp;%, standhaft</span></span>${ico('info',20)}</button>
<div class="azs-game-form" role="group" aria-label="Formation, wechseln mit F"><div class="azs-join azs-war-join">${[['line','Linie'],['wedge','Keil'],['shieldwall','Schildwall']].map(([i,n])=>`<span class="az-tooltip-host">${tool(own(i,30),n,'',`aria-pressed="${n==='Linie'}"`)}</span>`).join('')}</div>${kbd('F')}</div>
<div class="azs-row azs-end">${tool(own('hold',30),'Halten','H','aria-pressed="false"')}${tool(own('retreat',30),'Rückzug','X')}${tool(own('several',30),'Mehrere','V','aria-pressed="false"')}${tool(own('group',30),'Gruppe','','aria-expanded="false"')}${shut('Auswahl aufheben')}</div>
</section>`;
const sbtn=(word,key,o='')=>deskBtn({word,key,attrs:o});
// Tafel „Mannstärke“ wie bisher, die Aufträge der Stufen stehen in einer eigenen Zeile darunter
const strength=(...a)=>`<section class="azs-game-tafel azs-war-strength azs-research-strength" aria-label="Mannstärke" data-ui><div class="azs-row">${sbtn('Entlassen','Entf','aria-disabled="true"')}${sbtn('Auffüllen','U','aria-pressed="false" aria-disabled="true"')}${sbtn('Zusammenlegen','J','aria-disabled="true"')}${sbtn('Belagerung','R','aria-expanded="false"')}</div><div class="azs-research-orders">${a.join('')}</div></section>`;
const FORT=(o={})=>act('Vorwerk bauen',o.sub||'120 Stein, 30 Holz',{...o,icon:g('vorwerk',24)}),CAMP=(o={})=>act('Lager aufschlagen',o.sub||'40 Holz, 20 s',{...o,icon:g('feldlager',24)}),KEEP=(o={})=>act('In den Bergfried',o.sub||'nahe am Burgtor',{...o,icon:g('bergfried',24)});
const aim=({n,img,c,text,tone='success',sub})=>`<section class="azs-game-tafel azs-siege-aim" aria-label="${n}, Vorschau" data-ui><div class="azs-siege-name"><span class="azs-game-bild"><img src="./assets/Ritterkarte/${img}.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">${n}</span><span class="label">${c}</span></span></div>
<div class="azs-lines azs-siege-say">${status(text,tone)}<span class="caption azs-dim">${sub}</span></div>
<div class="azs-row azs-end">${deskBtn({word:'Abbrechen',key:'Esc'})}${deskBtn({icon:HAMMER,word:n+' bauen',key:'Eingabe',kind:'',attrs:tone==='error'?'aria-disabled="true"':''})}</div></section>`;
desk('DeskFort','Vorwerk setzen','research-fort','Zwölf Mann stehen neben einem geplanten Vorwerk, blau gezeichnet mit vier Turmecken und Zinnen',stack(hint('Linksklick oder Pfeiltasten setzen das Vorwerk. Der Trupp baut es selbst.'),aim({n:'Vorwerk',img:'outwork',c:'120 Stein, 30 Holz',text:'Freier Grund, genug Abstand.',sub:'Fertig in 25 s, Platz für 16 Mann'}),squad('Spießknechte','12 von 12 Mann',84)),{svg:flag([1449,70],OK),h:{time:'33:00',stone:340}});
desk('DeskCamp','Feldlager gewählt','research-camp','Gewähltes Feldlager mit drei Zelten, Kochfeuer und dem Banner von Binsenfurt, daneben ruhen Verwundete',stack(note(g('feldlager',26),'Rückzug (X) führt hierher, wenn das Lager näher ist als die Burg.'),tafel('Feldlager',nameBtn('fieldCamp','Feldlager','Zuflucht für deine Trupps')+hp(400,400)+fact(own('retreat',36),v(3)+' Verwundete','erholen sich hier')+ends())),{h:{time:'24:30'}});
const castle=(now,word,a,sub)=>tafel('Marktburg',`<button type="button" class="azs-game-name" aria-label="Marktburg, ${sub}, Erklärung öffnen"><span class="azs-game-bild azs-research-burg"><img src="./assets/screens/desk-calm.jpg" alt=""/></span><span class="azs-lines"><span class="title-sm">Marktburg</span><span class="body azs-dim">${sub}</span></span>${ico('info',20)}</button>`+hp(now,6000,word)+a+ends({raze:false}));
const GUARD=(n,off,sub)=>fact(own('welt-spiess',36),`${v(n)} Spießknechte`,'Besatzung im Bergfried')+act('Ausrücken',sub||'zum Burgtor',{off,icon:own('hold',24)});
desk('DeskKeep','Besatzung im Bergfried','desk-calm','Die eigene Burg am Fluss, über dem Bergfried weht das Banner von Binsenfurt',stack(note(g('bergfried',26),'Die Burg fällt erst mit dem letzten Mann der Besatzung.'),castle(3900,'Beschädigt',GUARD(12),'Sitz deines Hauses')),{pos:'50% 0%',h:{time:'34:20'}});

/* ---------- Auswertung: „Erforschte Stufen“ an der Stelle von „Gebäude am Ende“ ---------- */
const NB='\u202f';
const ROWS=[['Bewohner am Ende',71,44],['Soldaten am Ende',52,31],['Gefallene',29,47],['Eingenommene Münzen',`1${NB}860`,`1${NB}120`],['Erforschte Stufen',9,5],['Marktrechte am Ende',3,0]];
const RUN=[['8:40','Sturmhut sagt dir Fehde an.'],['19:40','Sturmhut greift zum ersten Mal an.'],['23:40','Deinem Volk geht die Nahrung aus.'],['28:10','Du hältst alle drei Marktrechte.'],['38:10','Die Fehde ist entschieden.']];
write('DeskEndResearch',deskPage('Auenzwist: Auswertung mit erforschten Stufen',`${stage({img:'screens/end-win',alt:'Unter dem Banner von Binsenfurt handeln Bauern und Händler auf dem Markt vor der Burg, Wachen stehen dabei',veil:true})}
<main class="azs-game-end azs-match-end azs-game--sieg" role="dialog" aria-labelledby="end-title" aria-describedby="end-why" data-ui>
<header>${crest('binsenfurt')}<div><h1 class="title-lg" id="end-title" tabindex="-1">Binsenfurt hat gesiegt.</h1><p class="body" id="end-why">Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten.</p><p class="label azs-dim">Nach <strong>38:10</strong> Minuten</p></div></header>
<div class="azs-game-end__in"><table class="azs-game-tab2"><thead><tr class="label"><td></td>${[['binsenfurt','Binsenfurt'],['sturmhut','Sturmhut']].map(([h,n])=>`<th scope="col"><span>${crest(h,'az-crest--sm')}${n}</span></th>`).join('')}</tr></thead><tbody>${ROWS.map(([r,a,b])=>`<tr><th scope="row" class="body">${r}</th><td class="value">${a}</td><td class="value">${b}</td></tr>`).join('')}</tbody></table>
<div class="azs-game-end__text"><h2 class="title-sm">Verlauf</h2><ol class="azs-game-lauf body">${RUN.map(([z,t])=>`<li><strong>${z}</strong><span>${t}</span></li>`).join('')}</ol><h2 class="title-sm">Was schlecht lief</h2><p class="body">Es fehlte an Nahrung. Die Stimmung sank auf 41&nbsp;%.</p></div></div>
<footer><button type="button" class="az-btn label">Noch eine Partie</button><button type="button" class="az-btn az-btn--secondary label">Zur Startseite</button></footer></main>`,'azs-game--sieg'));

/* ---------- Übersicht: alle Stufen, Zustände, Gründe, Meldungen ---------- */
const sect=(t,b)=>`<section><h2 class="title-md">${t}</h2>${b}</section>`;
const grid=(n,b,c='')=>`<ul class="azs-folk-grid azs-folk-grid--${n} ${c}">${b}</ul>`;
const li=(n,b)=>`<li><h3 class="caption azs-dim">${n}</h3>${b}</li>`;
const STATES=[['Erforscht','done'],['Möglich','open'],['Läuft','run'],['Gesperrt','locked'],['Ausgeschlossen','shut']];
const stateTile=([n,st])=>li(n,stepBtn('fallgatter',st,false,{left:'1:10',share:22}));
const table=WAYS.map(([n,,l])=>`<div><h3 class="title-sm">${n}</h3><table class="azs-research-table">${l.flatMap((e,i)=>[].concat(e).map((id,j)=>`<tr><th scope="row" class="label">${g(id,28)}<span>${S[id][0]}<span class="caption azs-dim">Stufe ${i+1}${Array.isArray(e)?j?', oder':', entweder':''}</span></span></th><td class="caption">${S[id][2]} <strong>So geht es:</strong> ${S[id][3]}</td></tr>`)).join('')}</table></div>`).join('');
const WHY=[['Reihenfolge der Ablehnungen',['Das hast du schon erforscht.','Ausgeschlossen, du hast das Zollrecht gewählt.','Erforsche zuerst Stufe 3.','Du brauchst eine Schreibstube.','Die Schreibstube arbeitet noch an der Bauhütte.','Es fehlen 88 Münzen.']],['Bauen',['Noch nicht erforscht.','Nur dicht vor deiner Mauer.','Gerät kommt nicht über den Graben.','Zu nah an einem Markt.','Zu nah an der feindlichen Burg.','Davon gibt es nur eines.']],['Handeln und befehlen',['Noch 12 Sekunden.','Feinde sind zu nahe.','Es fehlen 30 Münzen.','Beende zuerst den Bau.']]];
const NEWS=[['Das Zollrecht ist erforscht.','success'],['In der Schreibstube schreibt niemand.','warning'],['Sturmhut hat deine Burg eingeschlossen.','warning'],['Der Weg zu deiner Burg ist wieder frei.','success'],['Die Besatzung hält den Bergfried.','warning'],['Der Markttag ist vorbei.','info']];
const tiles=[['scriptorium','Schreibstube'],['moat','Wassergraben'],['outerWall','Zwinger'],['outwork','Vorwerk'],['fieldCamp','Feldlager']];
const SIGNS=[['research-cart','Karren'],['research-staple','Stapel'],['research-toll','Zoll']];
const guide=(step,t,x)=>`<section class="azs-game-tafel azs-match-guide" data-ui><p class="caption azs-dim">${step}</p><h3 class="title-sm">${t}</h3><p class="body">${x}</p><button type="button" class="azs-menu-link label">Überspringen</button></section>`;
write('ResearchMarks',page('Auenzwist: Forschung, Texte und Zustände',1440,4130,`<main class="azs-folk-page azs-trade-page azs-war-page azs-wall-page azs-siege-page azs-research-page"><h1 class="title-lg">Forschung: Texte und Zustände</h1>
${sect('Zustände einer Stufe',grid(5,STATES.map(stateTile).join('')))}
${sect('Alle 21 Möglichkeiten',`<div class="azs-research-ways">${table}</div>`)}
${sect('Gründe, der erste zutreffende gilt',grid(3,WHY.map(([n,l])=>li(n,l.map(t=>status(t,'error')).join(''))).join('')))}
${sect('Schreibstube',grid(2,[['Es läuft nichts',crew(2,2)+runFact('Keine Forschung läuft',null,'Wähle eine Stufe')],['Ein Schreiber, doppelte Restzeit',crew(1,2,{who:'Schreiber'})+runFact('Zollrecht, noch 3:20',17,'Es fehlt ein Schreiber.',true)],['Niemand schreibt',crew(0,2)+runFact('Zollrecht, angehalten',17,'Ruht: Niemand schreibt.',true)],['Alle Stufen gewählt',fact(own('worker',32).repeat(2),'2 frei','keine Arbeit mehr')+runFact('Alles erforscht',null,'Deine Schreiber sind für andere Arbeit frei')]].map(([n,b])=>li(n,`<div class="azs-folk-facts">${b}</div>`)).join('')))}
${sect('Handel',grid(4,[['Vormerk an',order('wood','Holz',false)],['Vormerk aus',order('stone','Stein',false)],['Kaufmann kommt',TOLL('Zoll: 8 Münzen','je Kaufmann')],['Niemand arbeitet',TOLL('Kein Zoll','niemand am Steg',true)],['Feind am Steg',TOLL('Kein Zoll','Feinde sind zu nahe',true)],['Weder Fluss noch Weg',TOLL('Kein Zoll','kein Weg führt vorbei',true)],['Karren unterwegs',fact(cartFact,'Karren unterwegs','bezahlt in 0:25')],['Kein Weg für den Karren',fact(cartFact,'Karren wartet','kein Weg zum Markt',true)],['Markttag möglich',DAY()],['Markttag läuft',act('Markttag läuft','noch 0:42, Verkauf bringt mehr',{off:true,icon:g('markttag',24)})],['Markttag ruht',DAY({off:true,sub:'Noch 6:10 Minuten'})],['Feind in der Nähe',DAY({off:true,sub:'Feinde sind zu nahe'})]].map(([n,b])=>li(n,`<div class="azs-folk-facts">${b}</div>`)).join('')))}
${sect('Kaufen vormerken und Söldner in der Ruhezeit',grid(2,`<li>${preset('iron','Kaufen',stepper('Münzen je 10, bis',36,'','Niedrigerer Preis','Höherer Preis'),stepper('Im Lager bis',60,'','10 weniger einlagern','10 mehr einlagern'),'Der Markt kauft je Sekunde 10 Eisen, solange der Preis stimmt.')}</li><li>${hireBox('Noch 28 Sekunden')}</li>`))}
${sect('Tor, Mauer und Burg',grid(4,[['Fallgatter bereit',drop('Schließt sofort')],['Fallgatter ruht',drop('Noch 12 Sekunden',true)],['Kein Platz darunter',drop('Darunter ist kein Platz',true)],['Tor ist schon zu',drop('Das Tor ist schon zu',true)],['Burgfrieden, Feind darunter',drop('Bis zum Ende der Frist herrscht Friede.',true)],['Hurden möglich',act('Hurden bauen','50 Holz, 40 s',{icon:g('hurden',24)})],['Hurden im Bau',act('Hurden im Bau','2 von 5 Stück',{off:true,icon:g('hurden',24)})],['Ausrücken möglich',act('Ausrücken','zum Burgtor',{icon:own('hold',24)})],['Burg bei 0 Punkten',act('Ausrücken','Erst die Burg ausbessern',{off:true,icon:own('hold',24)})]].map(([n,b])=>li(n,b)).join('')))}
${sect('Trupp zu Fuß, Aufträge der Stufen',`<div class="azs-siege-tafels">${strength(KEEP(),CAMP())}${strength(FORT({off:true,sub:'Zu nah an einem Markt'}),CAMP({off:true,sub:'Davon gibt es nur eines'}))}${aim({n:'Vorwerk',img:'outwork',c:'120 Stein, 30 Holz',text:'Zu nah an einem Markt.',tone:'error',sub:'Fertig in 25 s, Platz für 16 Mann'})}</div>`)}
${sect('Einführung nach dem ersten Trupp',`<div class="azs-research-guides">${guide('Rat für die Forschung','Baue eine Schreibstube','Öffne „Bauen“ (B) und wähle „Handwerk“. Zwei Schreiber kommen von selbst.')}${guide('Rat für die Forschung','Erforsche die Schmiedekunst','Öffne „Forschung“ (N). Danach kannst du die Schmiede bauen.')}</div>`)}
${sect('Meldungen',grid(3,NEWS.map(([t,x])=>`<li>${deskMsg(t,x)}</li>`).join('')))}
${sect('Tastenbelegung, Spalte „Partie“',`<div class="azs-research-key body"><span>Forschung öffnen</span>${kbd('N')}<span class="caption azs-dim">Ist N schon vergeben, steht hier „Keine“.</span></div>`)}
${sect('Bauten der Stufen',`<ul class="azs-trade-pic azs-research-builds">${tiles.map(([k,n])=>`<li><img src="./assets/Ritterkarte/${k}.jpg" alt=""/><span class="label">${n}</span></li>`).join('')}</ul>`)}
${sect('Neue Zeichen',`<ul class="azs-trade-signs azs-war-signs">${SIGNS.map(([i,n])=>`<li>${own(i,48)}${own(i,24)}<span class="caption">${n}</span></li>`).join('')}</ul>`)}</main>`,'azs-desk'));

/* ---------- Neue Zeichen, Raster und Farben wie assets/Icons ---------- */
const ST='<style>@media (max-width:26px){.az-line{stroke-width:1.15}}@media (max-width:22px){.az-line{stroke-width:1.5}.az-fine{display:none}}</style>';
const sign=(n,label,b)=>save(path.join(OUT,'assets/screens/icons/research-'+n+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="${label}">${ST}<g class="az-line" stroke="#2A211B" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</g></svg>\n`);
sign('cart','Karren','<path d="M3 17C3 9 8 6 14 6S25 9 25 17Z" fill="#B9AF98"/><path class="az-fine" d="M9 7.500C8 10 7.700 13 7.700 17M14 6V17M19 7.500C20 10 20.300 13 20.300 17" stroke="#7D745F"/><path d="M2 17H26V21H2Z" fill="#A9794A"/><path d="M26 19L31 15.500" stroke-width="2.600"/><path d="M26 19L31 15.500" stroke="#A9794A" stroke-width="1.300"/><circle cx="9" cy="24" r="5" fill="#C9A878"/><circle cx="20.500" cy="24" r="5" fill="#C9A878"/><path d="M9 19V29M4 24H14M20.500 19V29M15.500 24H25.500"/><circle cx="9" cy="24" r="1.400" fill="#4A3626"/><circle cx="20.500" cy="24" r="1.400" fill="#4A3626"/>');
sign('staple','Stapel','<path d="M2 27H30V30H2Z" fill="#A9794A"/><path class="az-fine" d="M9 27V30M16 27V30M23 27V30" stroke="#4A3626"/><path d="M3 15H15V27H3Z" fill="#C9A878"/><path d="M3 18H15M3 24H15M5.500 18L12.500 24" stroke="#4A3626"/><path d="M17 17C17 15.500 18 15 19 15H27C28 15 29 15.500 29 17V25C29 26.500 28 27 27 27H19C18 27 17 26.500 17 25Z" fill="#27496D"/><path d="M20.500 15V27M25.500 15V27" stroke="#F4EBD6"/><path d="M9 4H21V15H9Z" fill="#D9CFB4"/><path d="M9 8H21M15 4V15" stroke="#8E2A23" stroke-width="1.500"/>');
sign('toll','Zoll','<path d="M5 30V7H9V30Z" fill="#B9AF98"/><path class="az-fine" d="M5 13H9M5 19H9M5 25H9" stroke="#7D745F"/><path d="M3.500 4.500H10.500V7H3.500Z" fill="#B9AF98"/><path d="M7 11.500L30 9V13L7 15.500Z" fill="#F4EBD6"/><path d="M12 11L15.500 10.600V14.600L12 15ZM19 10.200L22.500 9.800V13.800L19 14.200ZM26 9.400L30 9V13L26 13.400Z" fill="#8E2A23"/><circle cx="20" cy="23" r="6.500" fill="#D7A13B"/><circle class="az-fine" cx="20" cy="23" r="4.700" stroke="#7A5312"/><path d="M20 19.500V26.500M16.500 23H23.500" stroke="#7A5312" stroke-width="1.500"/>');
