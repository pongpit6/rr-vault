// Players of the turn-based fights (lib/walk/fight.js) for tests and simulations: basic only strikes, greedy takes the most damage, shield breaks shields, careful heals and guards, ahead tries every move.
export function bots(F){
 const {clone,alive,unit,aims,barred,reckon,comboOf,SKILLS,carried,BASE}=F
 const opts=(S)=>{const u=unit(S,S.turn);const ks=[BASE[u.id],...carried(S.loadout,u.id)].filter(k=>!barred(S,k));const o=[];for(const k of ks){if(SKILLS[k].all||SKILLS[k].on==='self'||SKILLS[k].on==='team')o.push([k,null]);else for(const t of aims(S,k))o.push([k,t.id])}return o}
 const dmg=(S,[k,t])=>{const s=SKILLS[k],u=unit(S,S.turn);if(s.on!=='foe')return 0;const l=s.all?alive(S,'foe'):[unit(S,t)];return l.reduce((a,o)=>a+Math.min(o.hp,reckon(S,u,o,s,{combo:comboOf(S,u,o),gift:S.extra?.x,key:k})),0)}
 const val=(S)=>{if(S.end==='win')return 1e6+S.units.filter(u=>u.side==='us').reduce((a,u)=>a+u.hp/u.max,0)*1e4;if(S.end==='lose')return -1e6;const us=S.units.filter(u=>u.side==='us'),th=S.units.filter(u=>u.side==='foe'&&!u.helper);return us.reduce((a,u)=>a+(u.hp>0?100*Math.sqrt(u.hp/u.max)+25:0),0)-th.reduce((a,u)=>a+(u.hp>0?130*u.hp/u.max*(u.kind==='normal'?1:2.4)+30:0)+(u.sh||0)*4-(u.st?5:0),0)+S.mana*5}
 const settle=(S,depth)=>{ // relay: best friend by value
   if(!S.relay)return S;let b=null;for(const q of alive(S,'us')){if(q.id===S.relay.from)continue;const c=clone(S);F.pass(c,q.id);let bv=-1e9,bc=c;if(depth>0)for(const o of opts(c)){const d=clone(c);F.act(d,...o);const v=val(run(d));if(v>bv){bv=v;bc=d}}else bv=val(c);if(!b||bv>b[0])b=[bv,q.id]}return b?b[1]:null}
 const run=(S)=>{let n=0;while(!S.end&&!S.relay&&unit(S,S.turn).side==='foe'&&n++<8)F.foeTurn(S);return S}
 const greedy=(S)=>opts(S).sort((a,b)=>dmg(S,b)-dmg(S,a))[0]
 const basic=(S)=>[BASE[S.turn],alive(S,'foe').sort((a,b)=>a.hp-b.hp)[0].id]
 const shield=(S)=>opts(S).sort((a,b)=>{const f=([k,t])=>{const s=SKILLS[k],o=t&&unit(S,t);return dmg(S,[k,t])/S.us+(o?.side==='foe'&&!o.open&&s.on==='foe'?(((s.t==='p'?o.wp:o.wm)?2:1)+(s.sh||0))*3+(o.sh<=2?4:0):0)};return f(b)-f(a)})[0]
 const careful=(S)=>{const u=unit(S,S.turn),us=S.units.filter(x=>x.side==='us');const low=alive(S,'us').sort((a,b)=>a.hp/a.max-b.hp/b.max)[0],o=opts(S),has=(k)=>o.find(x=>x[0]===k);if(u.id==='healer'){if(us.some(x=>x.hp<=0)&&has('revive'))return has('revive');if(low.hp<low.max*.55&&has('mend'))return ['mend',low.id]}if(u.id==='knight'){const h=alive(S,'foe').find(f=>f.plan?.big&&f.plan.to&&f.plan.to!=='knight');if(h&&has('guard'))return ['guard',h.plan.to]}return shield(S)}
 const ahead=(S)=>{let b=null;for(const o of opts(S)){const c=clone(S);F.act(c,...o);if(c.relay){const id=settle(c,0);F.pass(c,id)}const v=val(run(c));if(!b||v>b[0])b=[v,o]}return b[1]}
 const play=(S,bot,parry=0,rnd=Math.random)=>{let n=0,acts=0;while(!S.end&&n++<400){if(S.relay){F.pass(S,settle(S,bot===ahead?1:0));continue}const u=unit(S,S.turn);if(u.side==='foe'){F.foeTurn(S,rnd()<parry);continue}acts++;const o=bot(S);if(!F.act(S,...o,rnd()<parry))throw new Error('refused '+o)}return{win:S.end==='win',acts,n,S}}
 return{basic,greedy,shield,careful,ahead,play,opts}
}
