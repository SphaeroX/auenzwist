// ---------- Task_17: Trupp des Siegers im eroberten Hof, mit Banner, in Ruhe ----------
function takeTroop(E){const F={x:-27.4,z:-8.6,a:1.0};
 [['restA',-3.4,.8],['restD',-1.7,.9],['restC',0,.8],['restB',1.7,.9],['restD',3.4,.8],['restC',-2.6,-1],['restB',-.9,-1.1],['restD',.9,-1],['restA',2.6,-1.1]].forEach(([p,u,v],i)=>figure(p,F,u,v,rnd(-.12,.12),{...E,seed:301+i*13}));
 bannerAt(figure('standardK',F,0,-2.6,0,{...E,seed:5}),E.house,6.6,2.6,2.3,1.2,1.15)}

