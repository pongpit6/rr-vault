/* eslint-disable */
/**
 * Digital Gate battle engine. Base: DG36.0 from the owner's V42 package (game/core.mjs): formulas, roles, statuses, boss
 * rules and numbers are V42's and unchanged. On top (owner 22 Dec 2026: "พัฒนาต่อได้เลย") an optional layer `x`:
 * strike timing, parry, break gauge, trained stats, chips, team bond, foe scaling. Without `x` every fight is identical
 * to V42: tests/check-dg.mjs compares it with tests/fixtures/dg-core-v42.mjs. No Digimon names here.
 */
export const VERSION='DG36.0'
const R=Math.round,C=Math.ceil,clip=(x,a,b)=>Math.max(a,Math.min(b,x))
const beats={Vaccine:'Virus',Virus:'Data',Data:'Vaccine'}
export function affinity(a,b){return beats[a]===b?1.15:beats[b]===a?.87:1}
const roles={balanced:[1,1,1,1],strike:[.92,1.14,.9,1],wall:[1.16,.91,1.15,.91],speed:[.95,.94,.96,1.17],aid:[1.10,.93,1,1],control:[1,.95,1,1.09]}
const M=[[.8,1,1,1.3],[1.2,.9,1.2,.8],[1,1,1,1],[.9,1,.9,1.2],[.85,.9,1,1.1],[1.1,1,1,.9],[1.3,1.1,1,.75],[.9,1,1,1.1],[1,1.1,1,1],[1.25,1,1.1,.9]]
function ok(x,msg){if(!x)throw Error(msg)}
function deep(x){if(x&&typeof x==='object'){Object.values(x).forEach(deep);Object.freeze(x)}return x}
const living=g=>g.filter(x=>x.hp>0)
const min=(g,f)=>living(g).sort((a,b)=>f(a)-f(b))[0]
const weak=g=>min(g,x=>x.hp/x.max)
const BOSS27={
 B01:[70,3,'chill','หน้าต่างน้ำแข็ง'],B02:[55,4,'ward','กลีบแก้ว'],B03:[60,6,'crack','คลื่นแยกเกราะ'],B04:[45,7,'weaken','เหรียญเงา'],
 B05:[55,5,'chill','ปีกย้อนเวลา'],B06:[50,7,'ward','วงจรสำรอง'],B07:[40,8,'crack','กระจกแตก'],B08:[60,5,'burn','ไอพ่นคู่'],
 B09:[50,9,'weaken','ผนึกเก้าชั้น'],B10:[45,9,'burn','ตะวันล้น'],B11:[65,6,'chill','ฤดูหนาวนิรันดร์'],B12:[50,10,'ward','เตาหลอมเวลา'],
 SB01:[50,8,'weaken','สวนย้อนฤดู'],SB02:[50,10,'burn','เปลวไฟสองขั้ว'],SB03:[55,8,'crack','ตาชั่งแตก'],SB04:[60,7,'chill','ปีกสายฟ้า'],
 SB05:[50,10,'ward','จักรกลคืนชีพ'],SB06:[45,11,'crack','คมสะท้อน'],SB07:[55,10,'burn','สุริยะสีขาว'],SB08:[60,12,'weaken','วินาทีสุดท้าย']}
function bossRule27(id){let r=BOSS27[id];if(r)return {hp:r[0]/100,boost:r[1],type:r[2],name:r[3]}}
export function createGate(rows,cast){
 const all=new Map(rows.map(r=>[r.key,deep(r)])),byID=new Map(cast.map(r=>[r.id,deep(r)]))
 ok(all.size===rows.length,'duplicate key')
 function profile(key){let p=all.get(key);ok(p,'unknown key '+key);return p}
 function stats(key,L=1,mods={}){
  let p=profile(key);ok(Number.isInteger(L)&&L>=1&&L<=40,'level')
  const bonus=['bond','gear','training'].map(k=>mods[k]??0)
  ok(bonus.every(x=>Number.isInteger(x)&&x>=0&&x<=5),'bonus')
  let [h,a,d,s]=roles[p.role],v=50+.75*p.P,b=1+bonus.reduce((a,z)=>a+z,0)/100
  return {key,P:p.P,L,cost:p.cost,element:p.element,max:R((145+v*.54+L*7)*h*b),atk:R((23+v*.16+L*1.9)*a*b),def:R((14+v*.09+L*1.1)*d*b),spd:R((106+3*(5-(p.cost??2)))*s)}
 }
 function spawn(key,L,mods={},enemy=null,count=1,duo=false,X=null){
  let p=profile(key),base=stats(key,L,mods),x={...base,base,p,mods,enemy,energy:2,clock:0,turn:0,ward:0,flags:{},status:{},bonus:[],life:mods.life}
  if(enemy){
   ok(enemy.key===key&&p.cost,'cast mismatch')
   let ch=+enemy.area.slice(1,3)
   if(enemy.kind==='Monster'){
    let [h,a,d,s]=M[Number(enemy.pattern.slice(1))-1]
    x.max=R(base.max*.69*count*h)
    x.atk=R(base.atk*a*(L<=4?.85:count===1&&['C03E','C05E','C03B','C10B','C12E'].includes(enemy.area)?.90:1.05)*(duo&&count===1?.60:.95))
    x.def=R(base.def*.8*d);x.spd=R(base.spd*s)
   }else{
    x.secret=enemy.kind==='Secret';x.boss=true;x.clock=110
    x.max=R(base.max*(1+.82*(count-1))*(x.secret?2.02:1.62)*(.82+.024*ch))
    x.scale=(x.secret?1.40:1.25)*(.81+.019*ch)*(count===1?(x.secret?.78:.76):1)
   }
  }
  // LifeQuest layer: trained stats, chips, team bond, tougher foes. Nothing here runs without X.
  if(X&&enemy){x.max=R(x.max*X.hp);if(x.boss)x.scale*=X.atk;else x.atk=R(x.atk*X.atk);x.poiseMax=x.poise=x.boss?(x.secret?30:22):9;x.broken=0}
  if(X&&!enemy){
   let f=mods.focus||{},t=X.team||{}
   x.chips=mods.chips||{}
   x.max=R(x.max*(1+.006*(f.hp||0))*(1+(t.hp||0)));x.atk=R(x.atk*(1+.006*(f.atk||0))*(1+(t.atk||0)))
   x.def=R(x.def*(1+.006*(f.def||0))*(1+(t.def||0)));x.spd=R(x.spd*(1+.003*(f.spd||0))*(1+.04*(x.chips.speed||0))*(1+(t.spd||0)))
   let q=mods.wear||{}
   x.max=R(x.max*(1+(q.hp||0)));x.atk=R(x.atk*(1+(q.atk||0)));x.def=R(x.def*(1+(q.def||0)));x.spd=R(x.spd*(1+(q.spd||0)))
   x.energy=Math.min(5,x.energy+(x.chips.energy?1:0)+(x.chips.energy>1.2?1:0)+(t.energy||0))
   x.ward=R(x.max*.10*(x.chips.ward||0))
  }
  x.hp=x.max
  if(p.passive==='haste'&&x.enemy)x.clock-=6
  return x
 }
 function fight({team,ids,mode='story',seed=1,policy='read',trace=false,cycle=0,towerElement,command,observe,chapter=1,x:X=null}){
  ok(['story','replay','tower','secret','training'].includes(mode),'mode')
  ok(Array.isArray(team)&&team.length>=1&&team.length<=5,'team')
  ok(ids.length===1||ids.length===2,'opponents')
  let foes=ids.map(id=>byID.get(id))
  ok(foes.every(b=>b?.key)&&new Set(ids).size===ids.length,'enemy')
  ok(foes.length===1||foes.every(b=>b.kind==='Monster'&&b.area.slice(0,3)===foes[0].area.slice(0,3)),'pair')
  ok(mode==='training'||(foes[0].kind==='Secret')===(mode==='secret'),'secret')
  const n=Math.min(3,team.length),L=mode==='tower'?34:1+3*(+foes[0].area.slice(1,3)-1)
  let roster=team.map((arg,i)=>{
   let o=typeof arg==='string'?{key:arg}:arg,p=profile(o.key)
   ok(p.mode==='battle','not a starting form '+o.key)
   let ml=o.L??L
   ok(Number.isInteger(ml)&&ml>=1&&ml<=40,'level')
   let x=spawn(p.key,['secret','training'].includes(mode)?ml:Math.max(ml,L),o,null,1,false,X)
   x.slot=i
   if(o.life){ok(o.life.id&&o.life.confirmed.includes(o.key)&&o.life.model===p.model,'life')}
   if(o.inherit){
    ok(o.life?.confirmed.includes(o.inherit)&&o.inherit!==o.key&&profile(o.inherit).model===p.model&&profile(o.inherit).mode!=='archive','inherit')
    if(['d3c','dac','dvr','dvc'].includes(p.model))ok(profile(o.inherit).version===p.version,'inherit line')
    x.inherited=profile(o.inherit).inherit
   }
   return x
  })
  const lives=roster.filter(x=>x.life).map(x=>x.life.id)
  ok(new Set(lives).size===lives.length,'duplicate life')
  const cap=()=>roster.reduce((s,x)=>s+x.cost,0)
  ok(cap()<=25,'cost')
  const A=roster.slice(0,n),bench=roster.slice(n),B=foes.map(b=>spawn(b.key,L,{},b,n,ids.length===2,X)),boss=B[0].boss?B[0]:null
  if(mode==='tower'&&boss&&towerElement){ok(['Free','Virus','Vaccine','Data'].includes(towerElement),'tower');boss.element=towerElement}
  if(boss&&['story','replay','secret'].includes(mode)){
   ok(Number.isInteger(cycle)&&cycle>=0&&cycle<=3,'cycle')
   boss.scale*=1+.07*cycle;boss.scale*=({B11:1.10,SB06:1.06}[boss.enemy.id]||1)
   boss.max=boss.hp=R(boss.hp*(1+.10*cycle))
   const ramp=Math.min(1,(L-1)/15)
   boss.scale*= (boss.secret?1+0.1:1+0.18*ramp)*(boss.secret?(n===2?1:1.04):1+.12*ramp)*(1+.035*bench.length)
   boss.max=boss.hp=R(boss.hp*(1+.12*bench.length))
  }
  let link=2+(X?roster.reduce((m,x)=>Math.max(m,x.chips.link?(x.chips.link>1.2?2:1):0),0):0),parry=null,q=null,tc=0,steps=0,solved=0,guard=false,joined=false,log=[],now=0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const out=(...v)=>{if(trace)log.push([now,...v])}
  const sustain=()=>clip((130-steps)/40,0,1)
  const heal=(x,pct)=>{if(x?.hp>0)x.hp=Math.min(x.max,x.hp+R(x.max*pct*sustain()*(x.boss?.22:x.enemy?.6:1)*(1+.15*(x.chips?.heal||0))))}
  const ward=(x,pct)=>{if(x?.hp>0)x.ward=Math.min(R(x.max*.35),x.ward+R(x.max*pct*sustain()*(x.boss?.5:1)))}
  const has=(x,k)=>x.p.deviceTrait===k||x.inherited===k
  const buff=(x,k)=>{let resisted=(x.p.role==='wall'&&k==='crack')||(x.p.role==='speed'&&k==='chill')||(x.p.role==='aid'&&k==='poison');if(x.chips?.resist&&!resisted){resisted=true}x.status[k]=resisted?1:2;if(resisted)out('resist',x.key,k)}
  const slow=(x,v)=>{x.clock+=x.boss?C(v/2):v}
  const clean=x=>{x.status={};x.mark=false}
  // timing: an ally's hit carries the player's strike quality, a foe's hit asks once per action for the parry
  function ask(x,y){if(parry==null){let c=command?.({...state('foe',B.indexOf(x)),aim:A.indexOf(y)});parry=c?.parry||'auto';if(parry==='perfect'){y.energy=Math.min(5,y.energy+1);poise(x,x.boss?3:2);out('parry',y.key,x.key)}else if(parry==='good')out('softparry',y.key)}return ({perfect:.45,good:.75,miss:1,auto:.92})[parry]}
  function poise(y,n){
   if(!X||!y.enemy||y.broken||y.hp<=0)return
   y.poise=Math.max(0,y.poise-n)
   if(!y.poise){y.broken=2;slow(y,70);y.charge=false;if(y.charged){y.charged=false;guard=false;y.turn++}out('break',y.key)}
  }
  function hit(x,y,m,pen=0){
   if(!y?.hp)return 0
   if(X)m*=x.enemy?ask(x,y):({perfect:1.15,good:1.05,miss:.9})[q]||1
   let f=x.p.passive==='rage'&&x.hp<.4*x.max?1.12:x.p.passive==='slayer'&&y.p.dragon?1.12:x.p.passive==='focus'&&y.hp<=.5*y.max?1.1:1
   if(x.status.weaken)f*=.88
   if(has(x,'force'))f*=1.03
   if(y.cover){f*=.6;y.cover=false}
   if(y.block){f*=y.chips?.guard?.5-.12*y.chips.guard:.5;y.block=false}
   if(X&&y.broken)f*=1.3
   if(x.chips?.execute&&y.hp<.4*y.max)f*=1+.1*x.chips.execute
   if(y.p.passive==='shell'&&!y.flags.shell){f*=.8;y.flags.shell=true}
   if(y.mark){f*=1.2;y.mark=false}
   if(has(y,'guard'))f*=.97
   let def=y.def*(1-(y.status.crack?.15:0)-pen-(has(x,'pierce')?.08:0))
   let roll=rand(),acc=clip(.93+(x.P-y.P)/1400,.82,.98),crit=roll<(x.p.role==='strike'?.09:.05)+(X?(x.chips?.crit?.06*x.chips.crit:0)+(!x.enemy&&q==='perfect'?.06:0):0)
   let raw=(1+Math.max(0,steps-110)*.025)*x.atk*100/(100+def)*m*affinity(x.element,y.element)*f*(crit?1.35:roll<acc?1:.5)
   if(crit||roll>=acc)out(crit?'critical':'graze',x.key,y.key)
   let dmg=Math.max(1,R(raw)),absorbed=Math.min(dmg,y.ward)
   y.ward-=absorbed;y.hp=Math.max(0,y.hp-dmg+absorbed)
   if(!y.hp&&y.chips?.last&&!y.flags.last){y.flags.last=true;y.hp=Math.max(1,R(y.max*.08*y.chips.last));out('last',y.key)}
   if(y.hp>0&&y.hp<.5*y.max&&!y.flags.grace&&y.p.passive==='grace'){heal(y,.08);y.flags.grace=true}
   out('hit',x.key,y.key,dmg-absorbed,y.hp)
   if(X&&!x.enemy)poise(y,((x.kind==='ultimate'?3:x.kind==='special'?2:1)+(x.chips?.brk?(x.chips.brk>1.2?2:1):0))*(affinity(x.element,y.element)>1?2:1)+(q==='perfect'?1:0))
   return dmg-absorbed
  }
  function act(x,g,h,pick,scale=1,aoe=false){
   let y=pick?.target!=null?h[pick.target]:living(h).find(t=>t.enemy?.pattern==="M5")||min(h,t=>({weak:t.hp/t.max,fast:-t.spd,tank:-t.def,strong:-t.atk})[x.p.ai])
   ok(y?.hp>0,'target')
   let save=!x.enemy&&x.turn>1&&x.energy>=2&&x.energy<4&&x.turn%3===0
   let k=pick?.move||(!x.enemy&&x.energy>=2&&x.p.special.effect==='heal'&&weak(g).hp<weak(g).max*.45?'special':x.energy>=4?'ultimate':save?'normal':x.energy>=2?'special':'normal')
   if(k==='guard'){x.block=true;x.energy=Math.min(5,x.energy+2);out('guard',x.key);return}
   ok(['normal','special','ultimate'].includes(k),'move')
   x.kind=k;let move=x.p[k];ok(x.energy+move.energy>=0,'energy')
   x.energy=Math.min(5,x.energy+move.energy)
   let fx=move.effect,m=move.pct/100*scale
   out(k,x.key,move.name,x.energy)
   if(fx==='purge'||fx==='void')y.ward=0
   let mass=aoe||['volley','wave','solar','void'].includes(fx)
   let targets=mass?living(h):[y]
   let aid=weak(g),mercy=has(x,'mercy')?1.1:1
   for(let t of targets){
    let mult=m,st=t.status
    if(k==='special'){
     let rider=x.p.rider
     if(rider==='surge'&&x.hp<=x.max*.5)mult*=1.08
     if(rider==='fortify'&&!x.flags.fortify){ward(x,.05);x.flags.fortify=true}
     if(rider==='ambush'&&t.hp===t.max)mult*=1.08
     if(rider==='pursue'&&t.hp<=t.max*.5)mult*=1.08
     if(rider==='rescue'&&aid.hp<aid.max*.4&&!x.flags.rescue){heal(aid,.06);x.flags.rescue=true}
     if(rider==='rupture'&&t.ward>0)mult*=1.12
     if(rider==='sync'&&t.mark)mult*=1.1
     if(rider==='cleanHit'&&Object.keys(x.status).length===0)mult*=1.04
    }
    if(fx==='ignite'&&st.burn)mult*=1.25
    if(fx==='execute'&&t.hp/t.max<.4)mult*=1.2
    if(fx==='hunt'&&t.mark)mult*=1.12
    if(fx==='venom'&&st.poison)mult*=1.25
    if(fx==='punish'&&Object.keys(st).length)mult*=1.2
    if(fx==='void')t.ward=0
    if(fx==='solar'&&t.element==='Virus')mult*=1.1
    let dealt=hit(x,t,mult,fx==='pierce'?.2:fx==='breach'?.35:0)
    if(fx==='feast'||fx==='leech')heal(x,Math.min(.15,dealt*(fx==='feast'?.4:.25)/x.max))
    if(!t.hp)continue
    switch(fx){
     case 'burn':if(rand()<.3+(has(x,'ember')?.1:0)+.15*(x.chips?.status||0))buff(t,'burn');break
     case 'poison':if(rand()<.5+(has(x,'toxin')?.1:0)+.15*(x.chips?.status||0))buff(t,'poison');break
     case 'mark':t.mark=true;break
     case 'chill':case 'root':buff(t,'chill');if(has(x,'frost'))slow(t,4);break
     case 'curse':case 'weaken':buff(t,'weaken');break
     case 'crack':buff(t,'crack');break
     case 'shock':case 'trick':t.energy=Math.max(0,t.energy-1);break
    case 'time':case 'freeze':slow(t,20+(has(x,'frost')?4:0));break
     case 'stagger':case 'quake':case 'tide':case 'wave':slow(t,10);break
    }
   }
   if(fx==='ward')ward(x,.15)
   if(fx==='fortress')living(g).forEach(t=>ward(t,.1))
   if(fx==='heal')heal(aid,.2*mercy)
   if(fx==='renew'||fx==='bloom')living(g).forEach(t=>heal(t,(fx==='renew'?.15:.1)*mercy))
   if(fx==='cleanse')clean(aid)
   if(fx==='gust'&&!x.boss)x.clock-=8
   if(fx==='pulse')ward(aid,.08)
   if(fx==='rally')living(g).forEach(t=>t.energy=Math.min(5,t.energy+1))
  }
  function morph(x,key,back=false){
   let v=profile(key),price=x.p.stage==='IV'?1:2
   if(!back){
    ok(x.hp>0&&x.life?.confirmed.includes(key)&&v.model===x.p.model&&key!==x.key&&!x.flags.used&&v.cost&&link>=price,'form history')
    if(['d3c','dac','dvr','dvc'].includes(v.model))ok(v.version===x.p.version,'line')
    ok(roster.reduce((s,t)=>s+(t===x?(v.mode==='temporary3'?Math.max(x.cost,v.cost):v.cost):Math.max(t.cost,t.revert?profile(t.revert).cost:0)),0)<=25,'capacity')
    link-=price;x.flags.used=true
    if(v.mode==='temporary3'){x.revert=x.key;x.ttl=3}
   }
   let b=stats(key,x.L,x.mods)
   x.hp=C(x.hp*b.max/x.max);x.ward=Math.min(x.ward,R(.35*b.max))
   Object.assign(x,b,{base:b,p:v});out('form',key,x.hp)
   if(back){x.revert=null;x.ttl=null}
  }
  function swap(i,j){
   let x=A[i],y=bench[j];ok(y?.hp&&x,'swap')
   if(x.revert&&x.hp)morph(x,x.revert,true)
   clean(x);x.block=false;x.ward=0;y.clock=now+C(10000/y.spd)
   A[i]=y;bench[j]=x;out('swap',i,y.key)
  }
  const intent=x=>x.broken?'broken':x.boss?(x.charged?'burst':'tell'):(x.turn+1)%2?(x.charge?'heavy':'attack'):x.enemy.pattern
  const look=x=>({key:x.key,hp:x.hp,max:x.max,boss:!!x.boss,dragon:!!x.p.dragon,L:x.L,P:x.P,atk:x.atk,def:x.def,spd:x.spd,element:x.element,clock:x.clock,st:{...x.status},ward:x.ward,mark:!!x.mark,block:!!x.block,ttl:x.ttl||0,used:!!x.flags.used,cost:x.cost,...(x.enemy?{poise:x.poise,poiseMax:x.poiseMax,broken:x.broken,cover:!!x.cover,intent:intent(x)}:{chips:x.chips,cap:roster.reduce((s,t)=>s+(t===x?0:Math.max(t.cost,t.revert?profile(t.revert).cost:0)),0)})})
  function state(who,actor){
   return {steps,slots:A.map(x=>x.slot),who,actor,now,link,charged:!!boss?.charged&&!guard,team:A.map(x=>[x.key,x.hp,x.max,x.energy]),targets:B.map(x=>[x.key,x.hp,x.max]),bench:bench.map(x=>[x.key,x.hp]),...(X?{x:{tc,team:A.map(look),foes:B.map(look)}}:{})}
  }
  function tamer(sel){
   let low=weak(A),warn=boss?.charged&&!guard,auto=warn&&policy!=='rush'&&(policy!=='late'||boss.turn!==1)&&(policy!=='alternate'||boss.turn%4===1)
   q=null;let k=sel?.move||(auto?'counter':link>=2&&low.hp<=low.max*.6?'heal':'feed')
   if(k==='counter'){ok(warn,'no warning');guard=true;solved++;link=Math.min(6,link+1)}
   else if(k==='heal'){ok(link>=2,'link');link-=2;living(A).forEach(t=>heal(t,.22))}
   else if(k==='feed'){let x=min(A,t=>t.energy);x.energy=Math.min(5,x.energy+1);link=Math.min(6,link+1)}
   else if(k==='form')morph(A[sel.slot],sel.key)
   else if(k==='swap')swap(sel.slot,sel.reserve)
   else if(k==='jogress'){
    let pair=living(A).slice(0,2)
    ok(chapter>=9&&link>=4&&!joined&&pair.every(t=>t.energy>=1&&t.mods.bond>=3),'jogress')
    joined=true;link-=4
    for(let t of pair){t.energy--;hit(t,weak(B),pair.length===1?2:1.35);ward(t,pair.length===1?.15:.1)}
   }else throw Error('tamer')
   out('T',k,link);tc+=91
  }
  function monster(x){
   let y=weak(A),f=x.enemy.pattern
   if(x.turn%2){if(x.charge){hit(x,y,1.75);x.charge=false}else act(x,B,A,null,.78);return}
   out(f,x.key)
   switch(f){
    case 'M1':hit(x,min(A,t=>-t.spd),1.1);break
    case 'M2':(living(B).find(t=>t!==x)||x).cover=true;break
    case 'M3':living(A).forEach(t=>hit(x,t,.75));break
    case 'M4':hit(x,y,.9);slow(y,15);break
    case 'M5':{let t=weak(B);if(t.hp<t.max)heal(t,.12);else hit(x,y,1);break}
    case 'M6':y.ward=0;hit(x,y,1.2);break
    case 'M7':x.charge=true;break
    case 'M8':y.mark=true;break
    case 'M9':{let g=living(A),i=Math.floor(rand()*g.length);hit(x,g[i],.6);hit(x,g[(i+1)%g.length].hp?g[(i+1)%g.length]:weak(A),.6);break}
    case 'M10':living(A).forEach(t=>hit(x,t,.95));ward(x,.08);break
   }
  }
  function major(x){
   if(x.secret&&x.hp<=x.max*.5)x.phase=true
   let mult=x.scale*(x.enemy.id==="B01"?.84:x.enemy.id==="B07"?.9:x.enemy.id==="SB06"?.88:1)*(x.phase?1.12:1)
   if(x.charged){
    let spec=bossRule27(x.enemy.id)
    if(spec&&x.hp/x.max<=spec.hp&&!guard){
     mult*=1+spec.boost/100
     out('signature',x.enemy.id,spec.boost)
     if(spec.type==='ward')ward(x,.035)
     else buff(weak(A),spec.type)
    }
    if(!guard)switch(x.enemy.effect){
     case 'drain':link=Math.max(0,link-1);break
     case 'lock':living(A).forEach(t=>t.energy=Math.max(0,t.energy-1));break
     case 'delay':living(A).forEach(t=>slow(t,12));break
     case 'repair':x.hp=Math.min(x.max,x.hp+R(x.max*.06*sustain()));break
     case 'pierce':living(A).forEach(t=>t.ward=0);break
    }
    out(guard?'blocked':'burst',x.key)
    if(guard)living(A).forEach(t=>hit(x,t,(({B03:.62,B04:.6,B05:.68,B06:.75,B07:.68,B08:.56})[x.enemy.id]||.48)*mult))
    else {x.energy=4;act(x,B,A,{move:'ultimate'},mult*(x.enemy.id==='B01'?1.08:x.secret?.79:.82),true)}
   }else{
    x.energy=2;act(x,B,A,{move:'special'},mult/1.5,true);out('tell',x.enemy.tell)
   }
   x.charged=!x.charged;guard=false
  }
  let lastActor='init'
  while(living(A).length&&living(B).length&&steps<150){
   if(observe)observe(state(lastActor,null),log)
   let x=min([...A,...B],t=>t.clock);steps++
   if(tc<=x.clock){lastActor='T';now=tc;tamer(command?.(state('T',null)));continue}
   lastActor=x.enemy?'foe':'ally'
   now=x.clock;parry=null;q=null
   if(X&&x.broken){x.broken--;x.clock+=C(10000/x.spd);if(!x.broken){x.poiseMax=C(x.poiseMax*1.2);x.poise=x.poiseMax}out('recover',x.key);continue}
   x.turn++
   if(x.enemy){if(x.boss)major(x);else monster(x)}
   else{let c=command?.(state('ally',A.indexOf(x)));q=X&&c?.q||null;act(x,A,B,c?.move||c?.target!=null?c:null);q=null}
   let speed=x.spd*(x.status.chill?.88:1)*(has(x,'tempo')?1.03:1)
   x.clock+=Math.max(x.boss?92:1,C(10000/speed)-(!x.enemy&&x.p.passive==='haste'&&x.turn===1?6:0))
   for(let k of Object.keys(x.status)){
    if(['burn','poison'].includes(k)){
     let d=R(x.max*(x.boss?.012:k==='burn'?.04:.035));x.hp=Math.max(0,x.hp-d);out(k,x.key,d)
    }
    if(--x.status[k]<=0)delete x.status[k]
   }
   if(x.hp&&x.revert&&!--x.ttl)morph(x,x.revert,true)
   for(let i=0;i<A.length;i++)if(!A[i].hp&&living(bench).length)swap(i,bench.findIndex(t=>t.hp>0))
  }
  if(observe)observe(state(lastActor,null),log)
  return {version:VERSION,timeout:steps>=150&&living(A).length>0&&living(B).length>0,won:!living(B).length,steps,solved,link,allHP:roster.map(x=>x.hp),remaining:A.map(x=>x.hp),enemyHP:B.map(x=>x.hp),log}
 }
 return {profile,stats,spawn,fight,bossRule27}
}
