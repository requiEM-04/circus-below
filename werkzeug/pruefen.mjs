// Prüft Türen, Laufen und Kriechen ohne Browser: node werkzeug/pruefen.mjs
import {Raum} from '../src/raum.js';import {Tuer} from '../src/tuer.js';import {Spieler,SP} from '../src/spieler.js';import fs from 'fs';
const plan=JSON.parse(fs.readFileSync(new URL('../assets/plan.json', import.meta.url))),raum=new Raum(plan),dt=1/60;
const neu=()=>{const t=plan.durchgaenge.filter(d=>d.art==='tuer').map(d=>new Tuer(d));return[t,new Spieler(raum,t)]};
const ok=(n,b,x='')=>{ console.log(b?'ok  ':'FEHLT',n,x); if(!b) process.exitCode=1; };
for(const d of plan.durchgaenge.filter(d=>d.art==='tuer'))for(const seite of[1,-1]){ // jede Tür, beide Seiten
 const put=(s,ab)=>{const x=d.achse==='x'?d.wand+seite*ab:d.mitte,z=d.achse==='x'?d.mitte:d.wand+seite*ab;s.setzen({x,z,gier:Math.atan2(-((d.achse==='x'?d.wand:d.mitte)-x),-((d.achse==='x'?d.mitte:d.wand)-z))})};
 let[ts,s]=neu(),t=ts.find(q=>q.id===d.id);put(s,1.2);
 for(let i=0;i<120;i++){s.tick(dt,0,-1,false);t.tick(dt,s)} const zu=t.winkel===0;
 [ts,s]=neu();t=ts.find(q=>q.id===d.id);put(s,1.6);for(let i=0;i<110;i++){s.tick(dt,0,-1,true);t.tick(dt,s)} const durch=((d.achse==='x'?s.x:s.z)-d.wand)*seite<-.4;const w1=t.winkel;
 const lauf=(f,n=90)=>{[ts,s]=neu();t=ts.find(q=>q.id===d.id);put(s,.85);t.fassen(.9,s);for(let i=0;i<n;i++){f(s,t,i);t.tick(dt,s)}const w=t.winkel*seite*d.auf;t.loslassen();for(let i=0;i<150;i++)t.tick(dt,s);const p={x:s.x,z:s.z};raum.schieben(p,s.r-.01);return{w:+w.toFixed(2),b:Math.abs(t.winkel*seite*d.auf-w)<.3,frei:t.abstand(s.x,s.z).d>s.r-.02&&Math.hypot(p.x-s.x,p.z-s.z)<.02}};
 const her=lauf((s,t,i)=>{if(i>10)t.ziehen(0,2,.016,s)}),weg=lauf((s,t,i)=>{if(i>10)t.ziehen(0,-2,.016,s)}),rueck=lauf((s)=>s.tick(dt,0,1,false,.62),110),vor=lauf((s)=>s.tick(dt,0,-1,false,.62),150);
 [ts,s]=neu();t=ts.find(q=>q.id===d.id);put(s,.85);t.fassen(.9,s);for(let i=0;i<6;i++)t.tick(dt,s);t.loslassen(s);for(let i=0;i<120;i++)t.tick(dt,s);const tipp=Math.abs(t.winkel);for(let i=0;i<120;i++){s.tick(dt,0,-1,false);t.tick(dt,s)}const geht=((d.achse==='x'?s.x:s.z)-d.wand)*seite<-.3;
 ok(d.id+' '+seite,zu&&durch&&her.w>.9&&weg.w<-1.2&&rueck.w>.6&&vor.w<-.9&&[her,weg,rueck,vor].every(q=>q.b&&q.frei)&&tipp>1.3&&geht,JSON.stringify({zu,durch,her,weg,rueck,vor,tipp:+tipp.toFixed(2),geht}));}
// Zufallslauf: nie in der Wand, nie in der Tür
let[ts,s]=neu();s.setzen(plan.start);let schlimm=0,besucht=new Set();let r=1;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;let mx=0,mz=-1,run=false,dg=0;
for(let i=0;i<60*1500;i++){if(i%40===0){dg=(rnd()-.5)*4;run=rnd()<.6;s.kriecht=rnd()<.25;mx=(rnd()-.5);mz=-1;if(rnd()<.1&&ts.length){const t=ts[rnd()*ts.length|0];t.tempo=(rnd()-.5)*10}}s.gier+=dg*dt;s.tick(dt,mx,mz,run);for(const t of ts)t.tick(dt,s);besucht.add(raum.name(s.x,s.z));const p={x:s.x,z:s.z};raum.schieben(p,s.r-.01,s.tief>.6||s.eng);if(Math.hypot(p.x-s.x,p.z-s.z)>.01)schlimm++;for(const t of ts)if(t.abstand(s.x,s.z).d<s.r-.03)schlimm++}
ok('Zufallslauf',schlimm===0&&!besucht.has(null),schlimm+' '+[...besucht]);
// Kriechgang
s.setzen({x:0,z:18.2,gier:-Math.PI/2});for(const t of ts)t.winkel=0;for(let i=0;i<200;i++)s.tick(dt,0,-1,false);const x1=s.x;s.kriecht=true;for(let i=0;i<200;i++)s.tick(dt,0,-1,false);ok('Kriechen',x1<.6&&s.x>1.2,x1+' '+s.x);
