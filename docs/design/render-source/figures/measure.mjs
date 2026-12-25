import * as B from './body.mjs';import * as L from './lib.mjs';
const f=B.headSDF(),k=B.HK0;let lo=9,hi=-9;for(let y=-.14;y<.14;y+=.0005)for(let z=-.1;z<.12;z+=.004)if(f(0,y/k,z/k)<0){lo=Math.min(lo,y);hi=Math.max(hi,y)}
for(const p of[.955,.957,.960,.962]){const h=p+.12+.41+.075+.105+hi;console.log('Huefte',p,'Koerperhoehe',h.toFixed(3),'Kopf',(hi-lo).toFixed(3),'Koepfe',(h/(hi-lo)).toFixed(2))}
