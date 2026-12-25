// Startseite, Lobby, öffentliche Liste und Zustände (SCREENS.md 5, 6 und 8)
const path=require('path');
const {MORE,OUT,save,ico,own,crest,close,page,put,stage,deskPage,CH}=require('./lib.cjs');
const {w}=require('./icons.cjs');

/* ---------- Eigene Zeichen ---------- */
w('menu-copy','Kopieren','<path d="M4 3.500H19V22H4Z" fill="#CFC5AE"/><path d="M12 9.500H28V29H12Z" fill="#F8F1E0"/><path d="M15.500 15H24.500M15.500 19H24.500M15.500 23H21.500" stroke-width="1.500"/>');
w('menu-reload','Neu laden','<path d="M26.500 18.500A11 11 0 1 1 24 8.700" stroke-width="2.800"/><path d="M26.800 3.500V12.500H17.800Z" fill="#2A211B"/>');
w('menu-wait','Wartet','<path d="M8 6C8 13 14.500 14 14.500 16S8 19 8 26H24C24 19 17.500 18 17.500 16S24 13 24 6Z" fill="#F8F1E0"/><path d="M10 9.500H22C20.800 12.500 17 13.500 16 15.500C15 13.500 11.200 12.500 10 9.500ZM10 26C11 23 14 22.500 16 20.500C18 22.500 21 23 22 26Z" fill="#C1892F" stroke="none"/><path d="M6 4.500H26M6 27.500H26" stroke-width="2.800"/>');
w('menu-load','Spielstand laden','<path d="M4 13H28V28H4Z" fill="#8B6A46"/><path d="M4 13C4 5.500 28 5.500 28 13Z" fill="#A9794A"/><path d="M4 13H28M9.500 8.500V28M22.500 8.500V28" stroke-width="1.700"/><path d="M13.500 11.500H18.500V18H13.500Z" fill="#A4ACAE"/><path d="M16 14V16" stroke-width="1.500"/>');
w('menu-learn','Einführung','<path d="M16 8C12 5 7 4.800 3 6V26C7 24.800 12 25 16 28C20 25 25 24.800 29 26V6C25 4.800 20 5 16 8Z" fill="#F8F1E0"/><path d="M16 8V28" stroke-width="1.500"/><path d="M6.500 11.500C9 11 11 11.400 13 12.300M6.500 16C9 15.500 11 15.900 13 16.800M19 12.300C21 11.400 23 11 25.500 11.500M19 16.800C21 15.900 23 15.500 25.500 16" stroke-width="1.200"/>');

/* ---------- Papierkorn und Übersichtskarten ---------- */
save(path.join(OUT,'assets/screens/menu-paper.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018 .022" numOctaves="5" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .48 0 0 0 0 .36 0 0 0 0 .2 .55 .35 0 0 -.4"/></filter><rect width="420" height="420" filter="url(#n)" opacity=".5"/></svg>\n`);
// Gezeichnete Flusskarte: aus festen Punkten und festem Zufall, jeder Lauf ergibt dasselbe Bild
const smooth=p=>{const o=[];for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)];for(let k=0;k<14;k++){const t=k/14,q=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3);o.push([q(0),q(1)])}}o.push(p[p.length-1]);return o};
const line=o=>'M'+o.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L');
const drawMap=(name,label,{rivers,roads,bridges,woods,hills,fields,castles,markets,seed})=>{
 let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 const R=rivers.map(r=>({w:r.w,o:smooth(r.p)})),keep=[...castles.map(c=>[...c,19]),...markets.map(m=>[...m,13])];
 const free=(x,y,g)=>x>9&&x<391&&y>14&&y<233&&R.every(r=>r.o.every(p=>Math.hypot(p[0]-x,p[1]-y)>r.w/2+g))&&keep.every(k=>Math.hypot(k[0]-x,k[1]-y)>k[2]);
 let b='';
 for(const [x,y,a] of fields)b+=`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-17 -10H17V10H-17Z" fill="#E3CC8E"/><path d="M-17 -3.300H17V3.300H-17Z" fill="#B9BE86"/><path d="M-17 -6.600H17M-17 -3.300H17M-17 0H17M-17 3.300H17M-17 6.600H17" stroke="#6B4A2E" stroke-width=".5" opacity=".7"/><path d="M-17 -10H17V10H-17Z" fill="none" stroke="#6B4A2E" stroke-width=".7"/></g>`;
 for(const r of roads){const d=line(smooth(r));b+=`<path d="${d}" fill="none" stroke="#6B4A2E" stroke-width="2.600"/><path d="${d}" fill="none" stroke="#F0DDB4" stroke-width="1.500"/>`}
 for(const r of R)b+=`<path d="${line(r.o)}" fill="none" stroke="#1B3551" stroke-width="${r.w+2.4}"/>`;
 for(const r of R)b+=`<path d="${line(r.o)}" fill="none" stroke="#5F83A3" stroke-width="${r.w}"/>`;
 for(const r of R)for(const q of [-.22,.2]){const o=r.o.map((p,i)=>{const n=r.o[Math.min(i+1,r.o.length-1)],m=r.o[Math.max(i-1,0)],l=Math.hypot(n[0]-m[0],n[1]-m[1])||1;return [p[0]-(n[1]-m[1])/l*r.w*q,p[1]+(n[0]-m[0])/l*r.w*q]});b+=`<path d="${line(o)}" fill="none" stroke="#D5DEE2" stroke-width=".8" stroke-dasharray="${q<0?'14 11 5 17':'8 19 17 9'}" stroke-linecap="round"/>`}
 for(const [x,y,a,l] of bridges)b+=`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-l/2} -3H${l/2}V3H${-l/2}Z" fill="#CFC5AE" stroke="#2A211B" stroke-width="1"/><path d="M${-l/4} -3V3M0 -3V3M${l/4} -3V3" stroke="#2A211B" stroke-width=".5"/></g>`;
 const items=[];
 for(const [x,y,rx,ry,n] of hills)for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd()),X=x+Math.cos(a)*d*rx,Y=y+Math.sin(a)*d*ry,h=8+rnd()*6;if(free(X,Y,11))items.push([Y,`<path d="M${(X-h).toFixed(1)} ${Y.toFixed(1)}Q${(X-h*.35).toFixed(1)} ${(Y-h*1.05).toFixed(1)} ${X.toFixed(1)} ${(Y-h).toFixed(1)}T${(X+h).toFixed(1)} ${Y.toFixed(1)}" fill="#E2D2AC" stroke="#4A3626" stroke-width=".9"/><path d="M${(X+h*.2).toFixed(1)} ${(Y-h*.75).toFixed(1)}l${(h*.22).toFixed(1)} ${(h*.6).toFixed(1)}M${(X+h*.45).toFixed(1)} ${(Y-h*.55).toFixed(1)}l${(h*.18).toFixed(1)} ${(h*.42).toFixed(1)}" stroke="#4A3626" stroke-width=".6"/>`])}
 for(const [x,y,rx,ry,n] of woods)for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd()),X=x+Math.cos(a)*d*rx,Y=y+Math.sin(a)*d*ry;if(!free(X,Y,6))continue;const c=['#4A5C32','#5E7040','#6F7D49'][Math.floor(rnd()*3)],t=`translate(${X.toFixed(1)} ${Y.toFixed(1)})`;
  items.push([Y,rnd()<.45?`<g transform="${t}"><path d="M0 0V2.500" stroke="#4A3626" stroke-width="1.100"/><path d="M0 -9L3.300 0H-3.300Z" fill="${c}" stroke="#2A211B" stroke-width=".55"/></g>`:`<g transform="${t}"><path d="M0 -1V2.500" stroke="#4A3626" stroke-width="1.200"/><path d="M-3.700 -2.500C-4.800 -5.500 -2 -8 0 -7.600C2.600 -8.200 4.700 -5.200 3.700 -2.600C2.500 -.3 -2.300 -.3 -3.700 -2.500Z" fill="${c}" stroke="#2A211B" stroke-width=".55"/></g>`])}
 for(const [x,y] of castles)items.push([y+9,`<g transform="translate(${x} ${y})"><path d="M-12 8V-3H-10V-1H-8V-3H-6V-1H-4V-12H-2.500V-10H-.8V-12H.8V-10H2.500V-12H4V-1H6V-3H8V-1H10V-3H12V8Z" fill="#CFC5AE" stroke="#2A211B" stroke-width="1" stroke-linejoin="round"/><path d="M-2 8V4C-2 1.600 2 1.600 2 4V8Z" fill="#4A3626"/><path d="M0 -8V-5" stroke="#2A211B" stroke-width="1.100"/></g>`]);
 for(const [x,y] of markets)items.push([y+6,`<g transform="translate(${x} ${y})"><path d="M-8 6V-2L0 -8L8 -2V6Z" fill="#F8F1E0" stroke="#2A211B" stroke-width=".9" stroke-linejoin="round"/><path d="M-8 -2L-2.700 -6V-.500L-5.300 1ZM2.700 -6L8 -2L5.300 1L2.700 -.500ZM-2.700 -6L0 -8L2.700 -6L2.700 -.500L0 1L-2.700 -.500Z" fill="#8E2A23" stroke="#2A211B" stroke-width=".5"/><path d="M-1.300 -7L0 -8L1.300 -7V.3L0 1L-1.300 .3Z" fill="#F8F1E0"/><path d="M0 -8V-13" stroke="#2A211B" stroke-width=".9"/><path d="M0 -13L5.500 -11.500L0 -10Z" fill="#D0A03C" stroke="#2A211B" stroke-width=".5"/></g>`]);
 b+=items.sort((a,c)=>a[0]-c[0]).map(i=>i[1]).join('');
 save(path.join(OUT,`assets/screens/${name}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" role="img" aria-label="${label}"><defs><filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 .48 0 0 0 0 .36 0 0 0 0 .2 .6 .4 0 0 -.42"/></filter></defs><path d="M0 0H400V240H0Z" fill="#EFE4CB"/><path d="M0 0H400V240H0Z" filter="url(#p)" opacity=".7"/>${b}</svg>\n`)};
const START={gross:[[72,52],[318,50],[70,186],[326,192]],klein:[[82,60],[318,182]]};
drawMap('menu-map-gross','Große Karte: ein Fluss mit Nebenarm, vier Burgplätze, drei Marktorte',{seed:48213,rivers:[{w:9,p:[[262,-12],[250,34],[212,66],[204,104],[224,136],[204,166]]},{w:15,p:[[-12,112],[40,128],[92,112],[138,120],[170,154],[206,164],[250,146],[296,128],[342,140],[412,118]]}],
 roads:[[[72,60],[108,84],[124,118],[120,146],[70,186]],[[318,58],[300,92],[286,130],[300,160],[326,192]],[[72,60],[140,54],[222,56],[318,58]],[[70,192],[140,204],[232,206],[326,196]],[[222,56],[196,30],[170,60],[176,86]]],
 bridges:[[119,116,92,22],[288,131,74,22],[226,57,-10,17]],
 woods:[[26,26,34,24,30],[150,22,46,14,30],[374,88,26,30,30],[20,168,20,22,16],[180,216,54,16,40],[262,86,24,20,20],[384,214,18,22,14],[140,82,22,12,14]],hills:[[384,22,26,16,9],[30,78,22,12,5],[250,190,34,14,9],[120,176,14,8,3]],
 fields:[[108,34,-14],[352,170,18],[282,30,10],[104,214,-8]],castles:START.gross,markets:[[172,92],[146,150],[262,122]]});
drawMap('menu-map-klein','Kleine Karte: ein Fluss, zwei Burgplätze, drei Marktorte',{seed:977,rivers:[{w:19,p:[[132,-14],[140,40],[190,82],[196,124],[172,160],[210,204],[290,254]]}],
 roads:[[[82,68],[120,104],[196,112],[262,132],[318,190]],[[82,68],[60,120],[84,168],[120,196]],[[318,190],[340,130],[322,80],[284,52]]],
 bridges:[[197,112,12,28]],woods:[[30,30,34,28,30],[220,28,44,22,34],[374,40,28,36,34],[40,206,40,24,32],[150,226,30,12,14],[374,214,26,22,18],[258,176,20,14,12]],hills:[[28,110,24,16,8],[352,96,30,14,8],[226,214,20,10,4]],fields:[[116,32,-10],[282,212,14],[354,156,-12]],castles:START.klein,markets:[[232,102],[116,176],[284,66]]});
const mapPic=(size,houses=[],cls='')=>`<span class="azs-menu-map ${cls}"><img class="azs-menu-map__pic" src="./assets/screens/menu-map-${size}.svg" alt="${size==='gross'?'Große Karte: Fluss mit Nebenarm, vier Burgplätze, drei Marktorte':'Kleine Karte: Fluss, zwei Burgplätze, drei Marktorte'}" width="400" height="240"/>${houses.map((h,i)=>h?`<img class="azs-menu-map__crest" src="./assets/Ritterkarte/crest-${h}.svg" alt="" width="240" height="280" style="left:${START[size][i][0]/4}%;top:${START[size][i][1]/2.4}%"/>`:'').join('')}</span>`;

/* ---------- Bausteine ---------- */
const mark='<img class="azs-menu-mark" src="./assets/Ritterkarte/wordmark.svg" alt="Auenzwist" width="922" height="226"/>';
const go=(img,word,sub,main='')=>`<button type="button" class="az-btn ${main?'':'az-btn--secondary '}azs-menu-go">${img}<span class="azs-menu-go__text"><span class="azs-menu-go__word">${word}</span><span class="caption">${sub}</span></span></button>`;
const toggle=(word,on,cls='')=>`<button type="button" class="azs-menu-switch label ${cls}" role="switch" aria-checked="${on}"><span class="azs-menu-switch__track"><span></span></span>${word}</button>`;
const pick=(label,list)=>`<div class="azs-join azs-menu-pick" role="group" aria-label="${label}">${list.map(([t,on])=>`<button type="button" class="az-btn az-btn--secondary label" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
const SHIELD='M1.500 1.700C5 2.300 11 2.300 14.500 1.700C14.900 8.500 13.300 14 8 17.600C2.700 14 1.100 8.500 1.500 1.700Z';
const pips=(n,m)=>`<span class="azs-menu-pips" aria-hidden="true">${Array.from({length:m},(_,i)=>`<svg viewBox="0 0 16 19" class="${i<n?'is-taken':''}"><path d="${SHIELD}"></path></svg>`).join('')}</span>`;
const state=(ok,t)=>`<span class="azs-menu-state caption" data-ok="${ok}">${ok==='yes'?ico('success',20):own('menu-wait',20)}${t}</span>`;
const FREE='<svg class="azs-menu-free" viewBox="0 0 120 140" aria-hidden="true"><path d="M9 8C26 10 94 10 111 8C113 56 100 105 60 133C20 105 7 56 9 8Z"></path></svg>';
// Bühne hinter Lobby und Liste: dasselbe Morgenbild wie auf der Startseite, nur nach rechts gerückt
const back=stage({img:'screens/start',alt:'Burg von Binsenfurt am Fluss im Morgennebel'}).replace('azs-stage"','azs-stage azs-menu-far"');
const world=(cls='')=>`<div class="azs-world azs-menu-world ${cls}"><img src="./assets/screens/start.jpg" alt="Standbild: Burg von Binsenfurt am Fluss im Morgennebel" width="900" height="562"/></div>`;

/* ---------- Startseite ---------- */
const CLAIM='Baue eine Burg am Fluss, versorge dein Volk und halte die Märkte.';
const GO=[go(crest('sturmhut'),'Schnellstart','Gegen Sturmhut, leicht, kleine Karte','main'),go(crest('binsenfurt'),'Partie fortsetzen','Binsenfurt, Sommer,&nbsp;16:20'),go(own('group',36),'Online spielen','Bis zu vier Spieler, mit Link oder offener Liste'),go(ico('map',36),'Eroberung','3 von 15 Gebieten')];
const small=(img,t)=>`<button type="button" class="azs-menu-small label">${img}${t}</button>`;
const SMALL=`<div class="azs-menu-smalls">${small(own('menu-learn',24),'Einführung')}${small(ico('settings',24),'Einstellungen')}${small(own('menu-load',24),'Spielstand laden')}</div>`;
const FOOT='<footer class="azs-menu-foot caption"><span>Kostenlos. Ohne Konto, ohne Käufe, ohne Werbung.</span><button type="button" class="azs-menu-link caption">Datenschutz</button></footer>';
const start=`<main class="azs-menu-start azs-menu-paper" data-ui><h1 class="azs-menu-h1">${mark}</h1><p class="azs-menu-claim body">${CLAIM}</p><nav class="azs-menu-gos" aria-label="Spielen">${GO.join('\n')}</nav>${SMALL}${FOOT}</main>`;
put('DeskStart',deskPage('Auenzwist: Startseite',`${stage({img:'screens/start',alt:'Burg von Binsenfurt am Fluss im Morgennebel'})}\n${start}`,'azs-menu'));
put('PhoneStart',page('Auenzwist: Startseite',800,360,`${world('azs-menu-world--start')}\n${start}`,'azs-phone azs-menu'));

/* ---------- Eigene Lobby ---------- */
const sbtn=(t,label)=>`<button type="button" class="az-btn az-btn--secondary label"${label?` aria-label="${label}"`:''}>${t}</button>`;
const SEATS=[
 {n:'Fährmann vom Ried',h:'binsenfurt',H:'Binsenfurt',role:'du, Gastgeber',ok:'yes',s:'Bereit',b:[['Haus wechseln'],['Anderer Name']]},
 {n:'Müllerin vom Eichberg',h:'garbenau',H:'Garbenau',ok:'no',s:'Noch nicht bereit',b:[]},
 {n:'Computer, mittel',h:'sturmhut',H:'Sturmhut',ok:'yes',s:'Bereit',b:[['Stufe ändern','Stufe des Computers ändern'],['Entfernen','Computer entfernen']]},
 {n:'Freier Platz',ok:'no',s:'Warte auf Mitspieler',b:[['Computer hinzufügen']]}];
const KNIGHT={binsenfurt:['houses','Ritter von Binsenfurt mit Lanze und blauem Schild'],garbenau:['houses','Ritter von Garbenau mit Eisenhut und grünem Schild'],sturmhut:['knight','Ritter von Sturmhut mit Topfhelm und rotem Schild']};
const seat=s=>`<li class="azs-menu-seat${s.h?'':' azs-menu-seat--free'}" data-ui><div class="azs-menu-seat__pic">${s.h?`<img class="azs-menu-k-${s.h}" src="./assets/Ritterkarte/${KNIGHT[s.h][0]}.jpg" alt="Standbild: ${KNIGHT[s.h][1]}"/>${s.h==='sturmhut'?'<img class="azs-menu-k-sturmhut azs-menu-k-mirror" src="./assets/Ritterkarte/knight.jpg" alt=""/>':''}`:FREE}</div>
<div class="azs-menu-seat__plate azs-menu-paper">${s.h?crest(s.h):''}<h2 class="title-sm">${s.n}</h2>${s.h?`<p class="caption azs-dim">Haus ${s.H}${s.role?`<br/>${s.role}`:''}</p>`:''}${state(s.ok,s.s)}${s.b.length?`<div class="azs-menu-seat__btns">${s.b.map(b=>sbtn(...b)).join('')}</div>`:''}</div></li>`;
const INVITE=`<section class="azs-menu-part"><h2 class="title-sm">Einladungslink</h2><div class="azs-menu-invite"><output class="azs-menu-linkbox body">…/auenzwist/#ried-4k7m</output><button type="button" class="az-btn az-btn--secondary label" aria-label="Link kopieren">${own('menu-copy',24)}<span>Link kopieren</span></button></div><p class="caption azs-dim">Wer den Link öffnet, sitzt sofort in dieser Lobby.</p>${toggle('In der öffentlichen Liste zeigen',false)}</section>`;
const MAPS=`<section class="azs-menu-part azs-menu-part--map"><div class="azs-menu-headrow"><h2 class="title-sm">Karte</h2>${pick('Größe der Karte',[['Klein',false],['Groß',true]])}</div>${mapPic('gross',['garbenau','sturmhut','binsenfurt'],'azs-menu-map--big')}<div class="azs-menu-headrow"><span class="body">Startwert 48213</span>${sbtn('Andere Karte')}</div></section>`;
const MODE=`<section class="azs-menu-part"><h2 class="title-sm">Spielart</h2>${pick('Spielart',[['Jeder gegen jeden',true],['Zwei Teams',false]])}</section>`;
const READY=toggle('Ich bin bereit',true,'azs-menu-ready');
const WHY=`<p class="azs-menu-why caption" id="why">${own('menu-wait',20)}<span>Müllerin vom Eichberg ist noch nicht bereit.</span></p>`;
const GOBTN='<button type="button" class="az-btn azs-menu-launch label" aria-disabled="true" aria-describedby="why">Partie starten</button>';
const lobby=(n,titel,{h,sub='3 von 4 Plätzen besetzt',seats,side,foot})=>put(n,deskPage(titel,`${back}
<header class="azs-dhead azs-menu-dhead"><button type="button" class="azs-dhead__btn label">${ico('back',24)}<span>Lobby verlassen</span></button><h1 class="title-md">${h}</h1><p class="body azs-dim">${sub}</p></header>
<main class="azs-menu-lobby"><ol class="azs-menu-seats" aria-label="Plätze">${seats.map(seat).join('\n')}</ol>
<aside class="azs-menu-side azs-menu-paper" data-ui aria-label="Einstellungen der Lobby">${side}</aside></main>
<footer class="azs-menu-zone azs-menu-paper" data-ui>${foot}</footer>`,'azs-menu'));
// Bereit zum Start: Müllerin ist bereit, der freie Platz bleibt leer
const SEATS2=SEATS.map((s,i)=>i===1?{...s,ok:'yes',s:'Bereit'}:s);
const OKAY=`<p class="azs-menu-why azs-menu-why--ok caption" id="why">${ico('success',20)}<span>Alle sind bereit.</span></p>`;
const GOBTN2=GOBTN.replace(' aria-disabled="true"','');
// Gast: Lobby der Müllerin, Karte und Spielart nur zum Lesen
const SEATS3=[{...SEATS[1],ok:'yes',s:'Bereit',role:'Gastgeber'},{...SEATS[0],ok:'no',s:'Noch nicht bereit',role:'du'},{...SEATS[2],b:[]},{...SEATS[3],b:[]}];
const GWHY=`<p class="azs-menu-why azs-menu-why--calm caption" id="why">${ico('info',20)}<span>Der Gastgeber startet die Partie.</span></p>`;
const GREADY='<button type="button" class="az-btn azs-menu-launch label" aria-pressed="false" aria-describedby="why">Ich bin bereit</button>';
const INVITE3=INVITE.replace(/<button type="button" class="azs-menu-switch[\s\S]*?<\/button>/,'').replace('#ried-4k7m','#eich-7t2n');
const MAPS3=`<section class="azs-menu-part azs-menu-part--map azs-menu-part--read"><div class="azs-menu-headrow"><h2 class="title-sm">Karte</h2><span class="label">Groß</span></div>${mapPic('gross',['garbenau','sturmhut','binsenfurt'],'azs-menu-map--big')}<p class="body">Startwert 48213</p></section>`;
const MODE3='<section class="azs-menu-part"><div class="azs-menu-headrow"><h2 class="title-sm">Spielart</h2><span class="label">Jeder gegen jeden</span></div></section>';
const LOBBY=[['','Auenzwist: Deine Lobby',{h:'Deine Lobby',seats:SEATS,side:INVITE+MAPS+MODE,foot:READY+WHY+GOBTN,why:WHY,act:READY+GOBTN}],['Ready','Auenzwist: Deine Lobby, bereit zum Start',{h:'Deine Lobby',seats:SEATS2,side:INVITE+MAPS+MODE,foot:READY+OKAY+GOBTN2,why:OKAY,act:READY+GOBTN2}],['Guest','Auenzwist: Lobby als Gast',{h:'Lobby der Müllerin vom Eichberg',seats:SEATS3,side:INVITE3+MAPS3+MODE3,foot:GWHY+GREADY,why:GWHY,act:GREADY}]];
for(const [x,t,o] of LOBBY)lobby('DeskLobby'+x,t,o);
const prow=s=>`<li class="azs-menu-prow${s.h?'':' azs-menu-prow--free'}"><span class="azs-menu-prow__pic">${s.h?`<span class="azs-menu-prow__view"><img class="azs-menu-k-${s.h}" src="./assets/Ritterkarte/${KNIGHT[s.h][0]}.jpg" alt=""/></span>${crest(s.h).replace('alt=""',`alt="Haus ${s.H}"`)}`:FREE}</span><div class="azs-menu-prow__text"><h2 class="compact-name">${s.n}</h2>${s.role?`<p class="caption azs-dim">${s.role}</p>`:''}${state(s.ok,s.s)}</div>${s.b.map(b=>sbtn(b[0].replace(' ','<br/>'),b[1]||b[0])).join('')}</li>`;
const pbar=(label,title,sub,right='')=>`<header class="azs-menu-pbar"><button type="button" class="azs-top__btn" aria-label="${label}">${ico('back',24)}</button><h1 class="compact-title">${title}</h1>${sub?`<p class="caption azs-dim">${sub}</p>`:''}${right}</header>`;
for(const [x,titel,o] of LOBBY)put('PhoneLobby'+x,page(titel,800,360,`${pbar('Lobby verlassen',o.h,'3 von 4 Plätzen besetzt')}
<main class="azs-menu-plobby"><ol class="azs-menu-prows" aria-label="Plätze">${o.seats.map(prow).join('\n')}</ol>
<div class="azs-menu-pside"><div class="azs-menu-pscroll" tabindex="0" role="region" aria-label="Einstellungen der Lobby">${o.side}<span class="azs-menu-more" aria-hidden="true">${CH}</span></div><footer class="azs-menu-pgo${x==='Guest'?' azs-menu-pgo--guest':''}">${o.why}<div>${o.act}</div></footer></div></main>`,'azs-phone azs-menu azs-menu-paper'));

/* ---------- Öffentliche Liste ---------- */
const LIST=[['Müllerin vom Eichberg','gross','Jeder gegen jeden',2,4],['Zimmermann von der Furt','klein','Jeder gegen jeden',1,2],['Schäferin vom Westufer','gross','Zwei Teams',3,4],['Köhler vom Tannwald','gross','Zwei Teams',4,4,'Voll'],['Flößerin von der Brücke','klein','Jeder gegen jeden',1,2,'Andere Spielversion']];
const tr=([n,m,a,p,q,no],i)=>`<tr${no?' data-shut':''}><th scope="row" class="name">${n}</th><td><span class="azs-menu-cell">${mapPic(m)}<span class="body">${m==='gross'?'Groß':'Klein'}</span></span></td><td class="body">${a}</td><td><span class="azs-menu-cell">${pips(p,q)}<span class="body">${p} von ${q}</span></span></td><td>${no?`<button type="button" class="az-btn az-btn--secondary label" aria-disabled="true" aria-label="Beitreten gesperrt: ${no}">${no}</button>`:`<button type="button" class="az-btn az-btn--secondary label" aria-label="Lobby von ${n} beitreten">Beitreten</button>`}</td></tr>`;
const table=`<table class="azs-menu-list"><thead><tr class="caption"><th scope="col">Gastgeber</th><th scope="col">Karte</th><th scope="col">Spielart</th><th scope="col">Plätze</th><td></td></tr></thead><tbody>${LIST.map(tr).join('\n')}</tbody></table>`;
const reload=`<button type="button" class="az-btn az-btn--secondary label">${own('menu-reload',24)}<span>Neu laden</span></button>`;
put('DeskLobbies',deskPage('Auenzwist: Offene Lobbys',`${back}
<header class="azs-dhead azs-menu-dhead"><button type="button" class="azs-dhead__btn label">${ico('back',24)}<span>Zur Startseite</span></button><h1 class="title-md">Offene Lobbys</h1></header>
<main class="azs-menu-board azs-menu-paper" data-ui><div class="azs-menu-tools">${toggle('Nur mit freien Plätzen',false)}${reload}<button type="button" class="az-btn label">Lobby erstellen</button></div>${table}</main>`,'azs-menu'));
put('PhoneLobbies',page('Auenzwist: Offene Lobbys',800,360,`${world('azs-menu-world--list')}
${pbar('Zur Startseite','Offene Lobbys','',`${toggle('Nur mit freien Plätzen',false)}<button type="button" class="azs-top__btn" aria-label="Neu laden">${own('menu-reload',24)}</button><button type="button" class="az-btn label">Lobby erstellen</button>`)}
<main class="azs-menu-plist azs-menu-paper" data-ui tabindex="0" aria-label="Offene Lobbys">${table}${MORE}</main>`,'azs-phone azs-menu'));

/* ---------- Zustände ---------- */
const river=(fill,label)=>`<span class="az-river azs-menu-river" style="--az-fill:${fill}%" role="progressbar" aria-label="${label}" aria-valuenow="${fill}"><span class="az-river__current"></span></span>`;
const btns=l=>`<div class="az-dialog__actions">${l.map(([t,main])=>`<button type="button" class="az-btn ${main?'':'az-btn--secondary '}label">${t}</button>`).join('')}</div>`;
const dlg=(id,sign,title,text,more,acts,cls='')=>`<section class="az-dialog azs-menu-dlg ${cls}" role="dialog" aria-labelledby="${id}"><div class="azs-menu-dlg__head">${sign}<h3 class="title-sm" id="${id}">${title}</h3></div><p class="body">${text}</p>${more}${btns(acts)}</section>`;
const shot=(img,alt,veil,pos='50% 50%')=>`<img class="azs-menu-sc__pic" src="./assets/${img}.jpg" alt="Standbild: ${alt}" style="object-position:${pos}"/>${veil?'<span class="azs-menu-sc__veil"></span>':''}`;
const card=(t,b,cls='')=>`<li class="azs-menu-sc"><h2 class="title-sm">${t}</h2><div class="azs-menu-sc__view ${cls}">${b}</div></li>`;
const S=[
 card('Laden',`${shot('screens/start','Burg von Binsenfurt im Morgennebel',false,'70% 20%')}<section class="azs-menu-loading azs-menu-paper">${mark}<h3 class="title-sm">Das Flussland wird geladen.</h3>${river(50,'Ladestand')}<div><p class="body">12 von 24 MB. Danach startet das Spiel ohne neues Laden.</p>${sbtn('Abbrechen')}</div></section>`),
 card('Leere Liste',`<section class="azs-menu-empty azs-menu-paper"><header><span class="compact-title">Offene Lobbys</span></header><div>${FREE}<h3 class="title-sm">Gerade ist keine Lobby offen.</h3><p class="body">Erstelle eine und schick deinen Freunden den Link.</p>${btns([['Lobby erstellen',1],['Neu laden']])}</div></section>`),
 card('Verbindung verloren',`${shot('screens/desk-calm','Burg und Dorf am Fluss',true)}${dlg('z3',own('menu-wait',40),'Verbindung unterbrochen.','Wir verbinden dich neu. Nach 90 Sekunden führt der Computer dein Haus weiter, bis du zurück bist.','<p class="azs-menu-count label" role="timer">noch <span class="value">72</span> Sekunden</p>',[['Partie verlassen']])}`),
 card('Link ungültig',`${shot('screens/start','Burg von Binsenfurt im Morgennebel',false,'70% 30%')}${dlg('z4',ico('info',40),'Diese Lobby gibt es nicht mehr.','Vielleicht hat die Partie begonnen oder alle sind gegangen. Bitte um einen neuen Link.','',[['Offene Lobbys ansehen',1],['Zur Startseite']],'azs-menu-dlg--stack')}`),
 card('Kein Online-Spiel',`${shot('screens/start','Burg von Binsenfurt im Morgennebel',false,'70% 30%')}${dlg('z5',ico('warning',40),'Online-Spiel gerade nicht erreichbar.','Versuch es später noch einmal. Allein gegen den Computer kannst du sofort spielen.','',[['Gegen den Computer spielen',1],['Zur Startseite']],'azs-menu-dlg--stack')}`),
 card('Browser zu alt',`<section class="azs-menu-old azs-menu-paper">${mark}<div class="azs-menu-dlg__head">${ico('error',40)}<h3 class="title-sm">Dein Browser kann das Flussland nicht zeichnen.</h3></div><p class="body">Auenzwist braucht WebGL 2. Aktualisiere den Browser oder schalte die Grafikbeschleunigung in seinen Einstellungen ein.</p>${btns([['Erneut prüfen',1]])}</section>`)];
put('States',page('Auenzwist: Zustände',1440,1080,`<ul class="azs-menu-states">${S.join('\n')}</ul>`,'azs-desk azs-menu'));
