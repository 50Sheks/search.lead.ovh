/* Checks cars, chests and guns on walls, including asking for things you shouldn't get: node server/testlarge.js */
'use strict';
let T=1e12;Date.now=()=>T;global.setInterval=()=>({unref(){}});const later=global.setTimeout;global.setTimeout=(f,t,...a)=>t===50?0:later(f,t,...a);
const {Match}=require('./match'),{rules}=require('./world');let bad=0;const ok=(n,v)=>{if(!v)bad++;console.log(v?'  ok  ':'  BAD ',n)};
const mk=(id,team)=>{const said=[];return{id,name:'p'+id,team,epoch:0,x:0,y:0,z:0,in:false,ready:false,alive:false,said,socket:{tell:o=>said.push(o),send:()=>{},sendState:()=>{}}}};
const a=mk(1,0),b=mk(2,1),L={map:'radiomast',mode:'conq',limit:1000,size:'large',everyone:()=>[a,b],halt(){},goOn(){}};
const m=new Match(L);for(const p of[a,b]){m.join(p);m.hear(p,{t:'ready'})}const run=s=>{for(let i=0;i<s*20;i++){T+=50;m.tick()}};run(4);ok('no cars before the start',(m.hear(a,{t:'car',n:0}),!a.car));run(15);
const put=(p,x,z,y)=>Object.assign(p,{x,z,y:y??m.world.floorAt(x,z,m.world.terrain(x,z)+.3),safe:0,vx:0,vz:0});const last=(p,t)=>p.said.filter(o=>o.t===t).pop();
ok('both alive',a.alive&&b.alive);ok('told of cars and goods',a.said.filter(o=>o.t==='car').length>=12&&last(a,'goods').chests.length===m.goods.chests.length);
const c=m.cars.list[0];put(a,c.x+40,c.z);m.hear(a,{t:'car',n:0});ok('no car from 40 m',!a.car);for(const n of[-5,999,1.5,'0',null,{}])m.hear(a,{t:'car',n});ok('no nonsense cars',!a.car);
put(a,c.x+2,c.z);m.hear(a,{t:'car',n:0});ok('in',a.car===c&&last(a,'seat').n===0);put(b,c.x-2,c.z);m.hear(b,{t:'car',n:0});ok('one driver only',!b.car);
const drive=(p,x,y,z,yaw=0,fl=0)=>{const q=Buffer.alloc(15);q[0]=4;q[1]=p.epoch;q.writeInt16LE(Math.round(x*64),2);q.writeInt16LE(Math.round(y*64),4);q.writeInt16LE(Math.round(z*64),6);q.writeUInt16LE(Math.round(yaw/6.2832*65535),8);q[14]=fl;m.heard(p,q)};
const x0=c.x,z0=c.z;T+=33;drive(a,c.x+100,c.y,c.z);ok('no teleporting cars',c.x===x0&&last(a,'seat').x!==undefined);T+=1000;drive(a,c.x,c.y+60,c.z);ok('no flying up',c.y<20);
m.heard(a,Buffer.alloc(15));m.heard(a,Buffer.from([4,a.epoch]));ok('junk ignored',c.x===x0);
m.hear(a,{t:'open',n:0});m.hear(a,{t:'wall',n:0});m.hear(a,{t:'throw',yaw:0,pitch:0});ok('no shopping from the driving seat',a.cash===500);
// run b over, driving along open ground towards wherever is clear
let hit=false;for(let k=0;k<16&&!hit;k++){const t=k/16*6.283,dx=Math.sin(t),dz=Math.cos(t);let clear=true;for(let l=1;l<26;l++)if(m.world.walled(c.x+dx*l,m.world.terrain(c.x+dx*l,c.z+dz*l)+.9,c.z+dz*l))clear=false;if(!clear||!m.inside(c.x+dx*26,c.z+dz*26))continue;hit=true;put(b,c.x+dx*18,c.z+dz*18);b.hp=100;const X=c.x,Z=c.z;for(let i=1;i<=20;i++){T+=50;const x=X+dx*i*1.1,z=Z+dz*i*1.1;drive(a,x,m.world.floorAt(x,z,m.world.terrain(x,z)+.4),z,t);m.tick()}}
ok('ran them over',!b.alive);const k=last(b,'kill');ok('killed by the car',k&&k.gun==='car'&&k.by===1);ok('car moved',Math.hypot(c.x-x0,c.z-z0)>15);
m.hear(a,{t:'car',n:-1});ok('out, on foot',!a.car&&!c.by&&last(a,'seat').n===-1&&!m.world.blocked(a.x,a.y+1,a.z));
run(4);ok('back',b.alive);const far=m.cars.list[3];put(b,far.x+4,far.z);m.hear(b,{t:'car',n:3});ok('b driving',!!b.car);
// damage and blowing up
const hp=far.hp;m.cars.hit(far,50,a);ok('car takes damage',far.hp===hp-50);m.hear(b,{t:'dent',n:1e9});ok('dent capped',far.hp>=hp-50-200*3);m.hear(b,{t:'dent',n:-1e9});m.hear(b,{t:'dent',n:'x'});ok('no healing by dents',far.hp<=hp-50);m.hurt(b,500,a,{gun:'rifle'});ok('driver safe inside',b.alive);m.cars.hit(far,9e9,a);ok('fuse lit',far.fuse>0);run(3);ok('blew up with driver',far.gone&&!b.alive&&last(b,'kill').gun==='bang');run(32);ok('replaced',!far.gone);
// goods
const G=m.goods,ch=G.chests.find(q=>!q.golden&&!q.high);put(a,ch.x+20,ch.z);a.cash=2000;m.hear(a,{t:'open',n:ch.n});ok('no opening from afar',a.cash===2000);put(a,ch.x+1,ch.z,ch.y);a.cash=399;m.hear(a,{t:'open',n:ch.n});ok('needs the points',ch.state==='shut');a.cash=2000;m.hear(a,{t:'open',n:ch.n});ok('opened',a.cash===1600&&ch.state==='rolling');m.hear(a,{t:'open',n:ch.n});ok('charged once',a.cash===1600);
run(2);const o=[...G.lying.values()].find(o=>o.chest===ch.n);ok('prize, not a wonder weapon',o&&rules.STORE[o.id]&&o.id!=='sidearm');put(b,ch.x,ch.z,ch.y);b.alive&&m.hear(b,{t:'take',k:o.k});ok('nobody else can take it',G.lying.has(o.k));put(a,ch.x+1,ch.z,ch.y);m.hear(a,{t:'take',k:o.k});ok('taken',!G.lying.has(o.k)&&(a.thrown===o.id||Object.values(a.arms).some(A=>A.id===o.id)));
const w=G.walls[0];put(a,w.x,w.z,w.y);a.cash=0;m.hear(a,{t:'wall',n:0});ok('guns on walls are free: '+w.id,a.cash===0&&Object.values(a.arms).some(A=>A.id===w.id));const cash=a.cash;m.hear(a,{t:'wall',n:0});ok('no paying for full ammo',a.cash===cash);a.bornAt=T;m.hear(a,{t:'buy',id:'rocket'});ok('but not for guns that only come in crates',!Object.values(a.arms).some(A=>A.id==='rocket'));m.hear(a,{t:'buy',id:'enfield'});ok('the shop is open on large maps',Object.values(a.arms).some(A=>A.id==='enfield')&&a.cash===cash);
for(const t of['open','wall','take','fell','at','car','dent'])for(const v of[undefined,null,-1,1e9,NaN,'__proto__',{},[]])for(const f of['n','k','i'])m.hear(a,{t,[f]:v});ok('junk survives',true);
const n0=G.lying.size;m.hurt(a,999,b,{gun:'rifle'});ok('dropped their gun',G.lying.size>=n0);run(1);
// a full 1000 props felled, then another match on the same map has them all standing
const p0=m.world.props.findIndex(p=>p.solid);m.cars.felled.add(p0);m.world.use(m.cars.felled,true);const s=m.world.props[p0].solid;ok('felled is gone',s.out);const m2=new Match({...L,everyone:()=>[]});ok('stands in the next match',!s.out);m.tick();ok('and is down in this one',s.out);
// Points reached: a vote between large maps, and whatever wins gets played
m.score(a,0,L.limit);run(1);const v=last(a,'over');ok('reaching the points ends it',!!v);ok('the vote offers large maps only',v&&v.options.length===4&&v.options.every(o=>rules.readyArenas('large').includes(o.map)&&rules.modesFor('large').includes(o.mode)));
let on=null;L.goOn=o=>{on=o};m.hear(a,{t:'vote',i:2});m.hear(b,{t:'vote',i:2});run(rules.RULES.vote+2);ok('and it goes on to the winner',on&&on.map===v.options[2].map&&on.mode===v.options[2].mode);
console.log(bad ? `${bad} failed` : 'All fine'); process.exitCode = bad ? 1 : 0;
