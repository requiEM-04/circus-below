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
 [ts,s]=neu();t=ts.find(q=>q.id===d.id);const her=seite===d.auf;put(s,her?1.25:.75);t.fassen(.9,s.gier);const q=t.griff.quer; // Band liegt links -> nach links
 const rx=Math.cos(s.gier),rz=-Math.sin(s.gier);const bandlinks=((t.hx-s.x)*rx+(t.hz-s.z)*rz)<0;
 for(let i=0;i<120;i++){t.ziehen(bandlinks?-4:4,0,.0095);t.tick(dt,s)}const auf=t.winkel;t.loslassen();for(let i=0;i<200;i++)t.tick(dt,s);const bleibt=Math.abs(t.winkel-auf)<.25;
 // im Weg
 let kl=null;if(her){[ts,s]=neu();t=ts.find(q=>q.id===d.id);put(s,.5);t.fassen(.9,s.gier);let k=0;for(let i=0;i<120;i++){t.ziehen(bandlinks?-4:4,0,.0095);t.tick(dt,s);if(t.klemmt)k=1}kl=[k,t.winkel.toFixed(2)]}
 ok(d.id+' '+seite,zu&&durch&&auf>1.3&&bleibt&&(!kl||kl[0]&&kl[1]<1.1),JSON.stringify({zu,durch,w1:+w1.toFixed(2),auf:+auf.toFixed(2),bleibt,kl}));}
// Zufallslauf: nie in der Wand, nie in der Tür
let[ts,s]=neu();s.setzen(plan.start);let schlimm=0,besucht=new Set();let r=1;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;let mx=0,mz=-1,run=false,dg=0;
for(let i=0;i<60*1500;i++){if(i%40===0){dg=(rnd()-.5)*4;run=rnd()<.6;s.kriecht=rnd()<.25;mx=(rnd()-.5);mz=-1;if(rnd()<.1&&ts.length){const t=ts[rnd()*ts.length|0];t.tempo=(rnd()-.5)*10}}s.gier+=dg*dt;s.tick(dt,mx,mz,run);for(const t of ts)t.tick(dt,s);besucht.add(raum.name(s.x,s.z));const p={x:s.x,z:s.z};raum.schieben(p,s.r-.01,s.tief>.6||s.eng);if(Math.hypot(p.x-s.x,p.z-s.z)>.01)schlimm++;for(const t of ts)if(t.abstand(s.x,s.z).d<s.r-.03)schlimm++}
ok('Zufallslauf',schlimm===0&&!besucht.has(null),schlimm+' '+[...besucht]);
// Kriechgang
s.setzen({x:0,z:18.2,gier:-Math.PI/2});for(const t of ts)t.winkel=0;for(let i=0;i<200;i++)s.tick(dt,0,-1,false);const x1=s.x;s.kriecht=true;for(let i=0;i<200;i++)s.tick(dt,0,-1,false);ok('Kriechen',x1<.6&&s.x>1.2,x1+' '+s.x);
