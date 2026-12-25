// Wappenbilder aus den verbindlichen Zeichnungen (crest/*.svg, erzeugt von crest.cjs)
export const HOUSES=['garbenau','sturmhut','binsenfurt','quendelstein'];
const img={};await Promise.all(HOUSES.map(async h=>{const i=new Image();i.src=`crest/${h}.svg`;await i.decode();img[h]=i}));
const BB={garbenau:[120,127,188],sturmhut:[121,134,167],binsenfurt:[120,128,176],quendelstein:[120,138,158]};
// Bild mittig bei x,y mit Hoehe h; mirror: Blick nach rechts
export function charge(c,house,x,y,h,mirror=false,clipW=0){const[cx,cy,ch]=BB[house],k=h/ch;c.save();c.translate(x,y);if(mirror)c.scale(-1,1);if(clipW){c.beginPath();c.rect(-clipW/2,-h/2-4,clipW,h+8);c.clip()}c.drawImage(img[house],-cx*k,-cy*k,240*k,280*k);c.restore()}
// Wappenfeld 18..222 x 16..266 auf ganze Flaeche
export const field=(c,house,W,H)=>c.drawImage(img[house],-18/204*W,-16/250*H,240/204*W,280/250*H);
