// Gemeinsame Teile aller Tafeln. Ändert nur die Grundlagen-Rolle.
// Jede part-<bereich>.cjs holt sich, was sie braucht: const {page,put,TOP}=require('./lib.cjs');
const fs=require('fs'),path=require('path');
const W=path.join(__dirname,'..'),OUT=path.join(W,'project');
const REPO=process.env.AUENZWIST_REPO||process.argv[2];
if(!REPO)throw new Error('Pfad zum Projekt fehlt: node build.cjs <Projekt>');
const DS=path.join(REPO,'docs/design/auenzwist-design-system/components');
// Erst daneben schreiben, dann umbenennen: So liest ein gleichzeitiger Lauf nie eine halbe Datei
const save=(f,s)=>{if(fs.existsSync(f)&&fs.readFileSync(f,'utf8')===s)return;const t=f+'.'+process.pid+'.tmp';fs.writeFileSync(t,s);try{fs.renameSync(t,f)}catch{fs.writeFileSync(f,s);fs.unlinkSync(t)}};

/* ---------- Handy und gemeinsame Zeichen ---------- */
const ico=(n,s=26)=>`<img src="./assets/Icons/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const own=(n,s=26)=>`<img src="./assets/screens/icons/${n}.svg" alt="" width="${s}" height="${s}"/>`;
const crest=(n,c='')=>`<img class="az-crest ${c}" src="./assets/Ritterkarte/crest-${n}.svg" alt="" width="240" height="280"/>`;
const X='<svg class="az-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 5.500l13 13M18.500 5.500l-13 13"></path></svg>';
const CH='<svg class="az-icon az-icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"></path></svg>';
const HAMMER='<svg class="az-icon" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(42 12 12)"><path d="M5.500 2.500H16.500L19.500 5.300V8.500H5.500Z" fill="currentColor"></path><path d="M10.300 8.500H13.700V22.500H10.300Z"></path></g></svg>';

const arrow=d=>`<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M6 1 11 7H7.500V13H4.500V7H1Z" fill="currentColor"></path></svg>`;
const res=(img,name,val,d,label)=>`<li class="az-res-item"><button type="button" class="az-res-btn" aria-label="${label}"><img class="az-res-icon" src="./assets/Ritterkarte/${img}.svg" alt="" width="34" height="34"/><span class="az-res-text"><span class="az-res-line"><span class="value">${val}</span>${d?`<span class="az-res-trend caption" data-dir="${d[0]==='+'?'up':'down'}">${arrow()}${d}</span>`:''}</span><span class="az-res-name caption"><span>${name}</span></span></span></button></li>`;
const TOP=`<header class="azs-top"><div class="az-res-wrap"><ul class="az-res" aria-label="Vorräte">
${res('wood','Holz','240','+6','Holz: 240, steigt um 6 je Minute')}
${res('stone','Stein','118','','Stein: 118')}
${res('iron','Eisen','36','−2','Eisen: 36, fällt um 2 je Minute')}
${res('bread','Brot','74','+3','Brot: 74, steigt um 3 je Minute')}
${res('coin','Münzen','512','+12','Münzen: 512, steigt um 12 je Minute')}
${res('mood','Stimmung','68&nbsp;%','','Stimmung: 68 Prozent')}
</ul></div>
<div class="azs-top__tools"><button type="button" class="azs-top__btn" aria-label="Pause">${ico('pause',22)}</button><button type="button" class="azs-top__btn" aria-label="Menü">${own('menu',24)}</button></div></header>
<p class="azs-time caption">Sommer, <strong>16:20</strong></p>`;
const TAB=`<button type="button" class="az-dialog-tab" aria-expanded="false">${crest('sturmhut','az-crest--sm')}<span class="az-dialog-tab__text label">Fehdebrief: noch 3 Tage</span>${CH}</button>`;
const LETTER='<svg class="az-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.500H21V18.500H3Z"></path><path class="az-icon__fine" d="M3 5.500l9 7.500 9-7.500M3 18.500l5.500-6M21 18.500l-5.500-6"></path><circle class="az-icon__solid" cx="12" cy="13" r="2.800"></circle></svg>';
const MSG=`<details class="az-message az-message--fold az-message--info"><summary class="az-message__summary"><span class="az-message__icon">${LETTER}</span><span class="az-message__word label">Hinweis</span>${CH.replace('az-icon--sm','az-icon--sm az-message__chevron')}</summary><p class="az-message__text body">Reiter mit dem Wappen von Sturmhut am Westufer gesichtet.</p></details>`;
// Bei offener Zone: Meldung nur als Zeichen, Karte als Lasche neben der Zeit
const SIGN=`<button type="button" class="azs-sign" aria-expanded="false" aria-label="Hinweis: Reiter mit dem Wappen von Sturmhut am Westufer gesichtet.">${LETTER}</button>`;
const MAP=`<button type="button" class="azs-map" aria-expanded="false" aria-label="Karte">${ico('map',28)}</button>`;
const tool=(img,word,extra='',cls='')=>`<button type="button" class="az-btn az-btn--secondary azs-tool ${cls}" ${extra}>${img}<span>${word}</span></button>`;
const REST=`<div class="azs-rest"><div class="azs-row"><button type="button" class="az-btn azs-build label">${HAMMER}Bauen</button>
<button type="button" class="az-btn az-btn--secondary azs-squad" aria-label="Gruppe 1, Ritter zu Fuß">${ico('troops',28)}<span class="value" aria-hidden="true">1</span></button>
<button type="button" class="az-btn az-btn--secondary azs-squad" aria-label="Gruppe 2, Bogenschützen">${own('bow',28)}<span class="value" aria-hidden="true">2</span></button></div>
<div class="azs-row">${tool(own('several'),'Mehrere','aria-pressed="false"')}${tool(ico('map'),'Karte','aria-expanded="false"')}${tool(own('castle'),'Burg')}</div></div>`;
const world=(img,alt,mark='',cls='')=>`<div class="azs-world ${cls}"><img src="./assets/screens/${img}.jpg" alt="Standbild: ${alt}" width="800" height="360"/>${mark}</div>`;
const thumb=`<span class="azs-pic"><span class="az-build-art azs-thumb" style="--az-s:0.73;--az-t:0.025"><img src="./assets/Ritterkarte/mill.jpg" alt=""/></span>${ico('info',20)}</span>`;
const cost=`<span class="azs-cost caption"><span>80<img src="./assets/Ritterkarte/wood.svg" alt="Holz" width="18" height="18"/></span><span>40<img src="./assets/Ritterkarte/stone.svg" alt="Stein" width="18" height="18"/></span></span>`;
const close=l=>`<button type="button" class="az-close" aria-label="${l}">${X}</button>`;

const BRIEF=`<section class="az-dialog azs-letter" role="dialog" aria-labelledby="feud-title" aria-describedby="feud-text"><div class="az-dialog__head">${crest('sturmhut')}<h1 class="az-dialog__title title-sm" id="feud-title">Fehdebrief vom Haus Sturmhut</h1>${close('Später antworten')}</div><p class="az-dialog__body body" id="feud-text">Ein Bote überbringt einen gesiegelten Brief. Sturmhut fordert die Weiden am Westufer und sagt dir Fehde an. In drei Tagen endet der Friede.</p><div class="az-dialog__actions"><button type="button" class="az-btn label">Fehde annehmen</button><button type="button" class="az-btn az-btn--secondary label">Weiden abtreten</button></div></section>`;
const NEXT=`<button type="button" class="azs-build-next" aria-label="Weitere Gebäude zeigen"><svg class="az-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg></button>`;
// Vorratsleiste ohne Pause (online) und ohne Nachrichten
const TOP_ON=TOP.replace(/<button[^>]*aria-label="Pause"[\s\S]*?<\/button>/,'');
const MORE=`<span class="azs-more" aria-hidden="true">${CH}</span>`;
// BuildBar aus dem Design-System, nur Bildpfade und Schlosszeichen angepasst. shut: Kreuz statt Aufklappknopf
const buildBar=({shut=true}={})=>{const src=fs.readFileSync(path.join(DS,'BuildBar','preview.html'),'utf8');const a=src.indexOf('<div class="az-build" data-open="true">'),b=src.indexOf('<p class="az-build-sr"',a);let t=src.slice(a,b)+'</div>';
 const sy=/<symbol id="b-schloss"[^>]*>([\s\S]*?)<\/symbol>/.exec(src)[1].replace(/<path([^>]*)\/>/g,'<path$1></path>');
 t=t.replace(/\.\.\/\.\.\/assets/g,'./assets').replace(/<use href="#b-schloss"\/>/g,sy).replace(/(<img[^>]*[^/])>/g,'$1/>').replace(/<path([^>]*)\/>/g,'<path$1></path>').replace(/(Wassermühle, kostet 80 Holz, 40 Stein" aria-pressed=)"true"/,'$1"false"').replace(/<span class="az-build-wahl">[\s\S]*?<span class="name">Wassermühle<\/span><\/span>/,'')
  .replace(/<button type="button" class="az-build-toggle"[\s\S]*?<\/button>/,'')
  // Pfeil hinter den Kacheln: Die Reihe geht weiter
  .replace('</ul>\n</div>',`</ul>\n</div>${NEXT}`);if(!t.includes('azs-build-next'))throw new Error('buildBar: Pfeil fehlt');
 return shut?t.replace(/<\/div><\/div>$/,`${close('Bauen schließen')}</div></div>`):t};

/* ---------- Seite schreiben ---------- */
const page=(title,w,h,body,rootCls='azs-phone',previewH=h)=>`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>${title}</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="./assets/ds/tokens.css"><link rel="stylesheet" href="./assets/ds/bundle.css"><link rel="stylesheet" href="./assets/ds/tokens-new.css"><link rel="stylesheet" href="./assets/ds/screens.css">
</head><body><x-dc><helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,500;0,700;0,800;1,500&family=Alegreya+Sans:wght@500;700;800&display=swap">
<style>body{margin:0}</style></helmet>
<div class="${rootCls}" style="width:${w}px;${h?`height:${h}px;`:''}position:relative;overflow:hidden">
${body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${previewH||2150}}}'>
class Component extends DCLogic { renderVals() { return {}; } }
</script></body></html>
`;
const done=new Set();
const put=(n,s)=>{if(/\{\{/.test(s))throw new Error(n+': doppelte geschweifte Klammer');if(n.length>24)throw new Error(n+': Name zu lang');if(done.has(n))throw new Error(n+': zweimal geschrieben');done.add(n);save(path.join(OUT,n+'.dc.html'),s)};

/* ---------- Desktop ----------
   Alles für Tafeln mit der Klasse azs-desk. Aufbau einer Spieltafel:
   deskPage('Auenzwist: Überblick',`${stage({img:'Ritterkarte/ingame',alt:'…'})}${deskHead()}${deskNews()}${deskRest()}`) */
// Tastenzeichen. Vorlesen übernimmt aria-keyshortcuts am Knopf, darum hier versteckt.
const kbd=k=>k?`<kbd class="azs-kbd" aria-hidden="true">${k}</kbd>`:'';
const CODE={Entf:'Delete',Eingabe:'Enter',Esc:'Escape',Komma:',',Punkt:'.'};
const keys=k=>k?` aria-keyshortcuts="${CODE[k]||k}"`:'';
// Knopf mit Zeichen, Wort und Taste. kind: '' (Hauptknopf), 'secondary', 'danger'
const deskBtn=({icon='',word,key='',kind='secondary',attrs='',cls=''})=>`<button type="button" class="az-btn ${kind?`az-btn--${kind} `:''}azs-dbtn label ${cls}"${keys(key)} ${attrs}>${icon}<span>${word}</span>${kbd(key)}</button>`;
// Bühne mit Weltbild. img ohne Endung ab assets/, pos wie object-position, marks liegt über dem Bild, veil dunkelt ab (nur festes Fenster)
const stage=({img='Ritterkarte/ingame',alt,pos='50% 50%',marks='',veil=false})=>{if(!alt)throw new Error('stage: alt fehlt');return `<div class="azs-stage"><img src="./assets/${img}.jpg" alt="Standbild: ${alt}" style="object-position:${pos}"/>${marks}</div>${veil?'<div class="azs-veil"></div>':''}`};
const deskTime=({season='Sommer',time='16:20'}={})=>`<p class="azs-dtime caption">${season}, <strong>${time}</strong></p>`;
const RES=/<div class="az-res-wrap">[\s\S]*?<\/ul><\/div>/.exec(TOP.replace(/<\/ul>\s*<\/div>/,'</ul></div>'))[0];
// online: keine Pause (CONTROLS.md, Feinheiten). paused: Knopf heißt „Fortsetzen“
const deskHead=({paused=false,online=false,season,time}={})=>`<header class="azs-dhead">${RES}${deskTime({season,time})}${online?'':`<button type="button" class="azs-dhead__btn label"${keys('P')}>${paused?own('resume',24):ico('pause',24)}<span>${paused?'Fortsetzen':'Pause'}</span>${kbd('P')}</button>`}<button type="button" class="azs-dhead__btn label"${keys('M')}>${own('menu',24)}<span>Menü</span>${kbd('M')}</button></header>`;
const deskTab=`<button type="button" class="az-dialog-tab" aria-expanded="false"${keys('L')}>${crest('sturmhut','az-crest--sm')}<span class="az-dialog-tab__text label">Fehdebrief: noch 3 Tage</span>${kbd('L')}${CH}</button>`;
// Meldung, tone: info, success, warning, error
const TONE={info:['Hinweis',LETTER],success:['Gelungen',ico('success',28)],warning:['Warnung',ico('warning',28)],error:['Fehler',ico('error',28)]};
const deskMsg=(text='Reiter mit dem Wappen von Sturmhut am Westufer gesichtet.',tone='info')=>`<div class="az-message az-message--${tone}" role="${tone==='error'?'alert':'status'}"><span class="az-message__icon">${TONE[tone][1]}</span><p class="az-message__text body"><span class="az-message__word label">${TONE[tone][0]}</span>${text}</p>${close('Meldung schließen')}</div>`;
// letter: 'tab' (Lasche), 'open' (Brief, dann ohne Meldung) oder '' ; msg: Meldung, eigener HTML-Text oder ''
const deskNews=({letter='tab',msg=letter==='open'?'':deskMsg()}={})=>`<div class="azs-dnews">${letter==='open'?BRIEF.replace(' azs-letter',''):letter==='tab'?deskTab:''}${msg}</div>`;
// Knöpfe in Ruhe. map/research: true zeigt den Knopf als offen
const deskRest=({map=false,research=false}={})=>`<div class="azs-drest"><div class="azs-drow">${deskBtn({icon:HAMMER,word:'Bauen',key:'B',kind:''})}${deskBtn({icon:ico('research',24),word:'Forschung',key:'N',attrs:`aria-expanded="${research}"`})}${deskBtn({icon:ico('troops',24),word:'Ritter zu Fuß',key:'1',attrs:'aria-label="Gruppe 1, Ritter zu Fuß"'})}${deskBtn({icon:own('bow',24),word:'Bogenschützen',key:'2',attrs:'aria-label="Gruppe 2, Bogenschützen"'})}</div><div class="azs-drow">${deskBtn({icon:own('several',24),word:'Mehrere',key:'V',attrs:'aria-pressed="false"'})}${deskBtn({icon:ico('map',24),word:'Karte',key:'K',attrs:`aria-expanded="${map}"`})}${deskBtn({icon:own('castle',24),word:'Burg',key:'C'})}</div></div>`;
const deskPage=(title,body,cls='azs-desk--play')=>page(title,1440,900,body,('azs-desk '+cls).trim());
module.exports={TOP_ON,MORE,W,OUT,REPO,DS,save,done,ico,own,crest,X,CH,HAMMER,arrow,res,TOP,TAB,LETTER,MSG,SIGN,MAP,tool,REST,world,thumb,cost,close,BRIEF,buildBar,page,put,
 kbd,keys,deskBtn,stage,deskTime,deskHead,deskTab,deskMsg,deskNews,deskRest,deskPage};
