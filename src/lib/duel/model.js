// Crystal Duel rules + reference bot — R5.1 (CD892-R5.1, full turns).
// Ported 1:1 from Work's balance model (cd814-balance-model.mjs, R5.1 repro pack, 9 Dec 2026) so our matches,
// RNG draws and bot choices replay Work's reference results exactly. Do not reorder option generation,
// RNG calls or scoring: tests/check-duel.mjs replays Work's matchup tables.
// App-only additions (marked "app:") let a human answer the same questions the model asks its controls
// (mulligan, actions, reactions, forced discards) while every bot answer stays Work's own code path.
import DATA from './model-data.json';

const assert = (ok, msg) => { if(!ok) throw new Error('duel: '+(msg??'assert')); };
assert.ok = assert;
assert.equal = (a,b,msg) => assert(a===b, msg??(a+' !== '+b));
assert.fail = (msg) => { throw new Error('duel: '+(msg??'fail')); };
assert.deepEqual = (a,b,msg) => assert(JSON.stringify(a)===JSON.stringify(b), msg??'deepEqual');
const cards = DATA.cards;
export const LINEUP = DATA.lineup;
export const REVISION = DATA.revision;
/** app: answer a control question with BOT to let Work's own bot logic decide it */
export const BOT = Symbol('bot');

const lanes = [0,1,2];
const adjacent = [[1],[0,2],[1]];
const manaCurve = [3,4,5,6,7,7,7];
let activeCards=cards;
let extended=true;
let r4=true;
let r5=true;
const card = id => activeCards[id];
export const useCards = (cardPool,{full=false,revision='r3'}={}) => {
  activeCards=cardPool; extended=full; r5=revision==='r5'; r4=r5||revision==='r4';
};
const effect = x => card(x?.id)?.ability;
const item = x => card(x?.item)?.ability;
const gear = x => x?.item2?[x.item,x.item2]:x?.item?[x.item]:[];
const hasItem=(x,ability)=>gear(x).some(id=>card(id)?.ability===ability);
const hasGearType=(x,type)=>gear(x).some(id=>card(id)?.category===type);
const hpFromGear=id=>(card(id)?.ability==='hp2'?2:0)+(card(id)?.petHp??0);
const maxHp = x => card(x.id).hp + gear(x).reduce((n,id)=>n+hpFromGear(id),0) + (x.extraHp??0);
const injured = x => x && x.hp < maxHp(x);
const count = (p,k) => { p.events[k] = (p.events[k] ?? 0) + 1; };

function rng(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6D2B79F5) | 0;
    let z = Math.imul(n ^ (n >>> 15), n | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, random) {
  const out = [...list];
  for(let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function player(deck, random,featured=null,mulligan=null) {
  const p = {deck:shuffle(deck.list,random),leader:deck.leader,leaderUsed:false,hand:[],grave:[],exile:[],
    board:[null,null,null],field:null,quest:null,mana:0,discount:0,score:0,events:{},round:1};
  if(featured&&p.deck.includes(featured)) {
    const index=p.deck.indexOf(featured);
    [p.deck[0],p.deck[index]]=[p.deck[index],p.deck[0]];
  }
  p.hand = p.deck.splice(0,5);
  if(extended) for(const id of p.hand) count(p,'seen:'+id);
  const lowUnits = p.hand.filter(id => card(id).type === 'unit' && card(id).cost <= 2).length;
  const askedMulligan=mulligan?mulligan([...p.hand]):BOT; // app: BOT = Work's rule
  const indices=r5?(askedMulligan!==BOT?askedMulligan:p.hand.flatMap((id,i)=>
    id!==featured&&(card(id).cost>=4||(lowUnits===0&&(card(id).type!=='unit'||card(id).cost>=3)))?[i]:[])):null;
  if(indices) assert.ok(Array.isArray(indices)&&new Set(indices).size===indices.length&&
    indices.every(i=>Number.isInteger(i)&&i>=0&&i<5),'Invalid mulligan selection');
  const returned = r5?indices.map(i=>p.hand[i]):p.hand.filter(id => id!==featured&&(card(id).cost >= 4 || (lowUnits === 0 && card(id).type !== 'unit'))).slice(0,3);
  if(r5) {
    p.events.mulligan=returned.length;
    p.shuffle=cards=>shuffle(cards,random);
  }
  for (const id of returned) p.hand.splice(p.hand.indexOf(id),1);
  const redrawn=p.deck.splice(0, returned.length);
  if(extended) for(const id of redrawn) count(p,'seen:'+id);
  p.hand.push(...redrawn);
  p.deck = shuffle([...p.deck,...returned],random);
  return p;
}
const standing = (p,q) => lanes.filter(i => p.board[i] && !q.board[i]).length;
const field = (p,i) => p.field?.lane === i ? effect(p.field) : undefined;
const hasTribe = (p, tribe) => p.board.some(x => x && card(x.id).family === tribe);
const injuredAt = (p, choices) => choices.filter(i => injured(p.board[i]))
  .sort((a,b) => p.board[a].hp / maxHp(p.board[a]) - p.board[b].hp / maxHp(p.board[b]))[0];
// app hook: a side with chooseAlly picks the neighbour itself when two allies fit; BOT (or none) = Work's rule below
const pickAlly = (p,q,choices,id) => { const cs=choices.filter(i => p.board[i]); if(cs.length>1&&p.chooseAlly){ const v=p.chooseAlly(cs,id); if(v!==BOT&&cs.includes(v)) return v } return allyAt(p,q,choices) };
const allyAt = (p,q,choices) => choices.filter(i => p.board[i]).sort((a,b) =>
  Number(Boolean(q.board[b])) - Number(Boolean(q.board[a])) || p.board[a].hp - p.board[b].hp)[0];
function heal(x,n) {
  if (x) x.hp = Math.min(maxHp(x), x.hp + n);
}
const note=(p,id)=>count(p,'effect:'+id);
const activeSpec=id=>card(id)?.spec;
const scope=(p,i,x=p.board[i])=>({i,x,field:false});
function condition(p,q,s,source,target) {
  const i=source.i;
  for(const [k,param] of s.conditions) {
    if(k==='grave'&&p.grave.filter(id=>card(id).type==='unit').length<+param) return false;
    if(k==='behind'&&p.score>=q.score) return false;
    if(k==='attached'&&!(target??source.x)?.item) return false;
    if(k==='injuredEnemy'&&!injured(q.board[i])) return false;
    if(k==='enemyHp'&&!(q.board[i]?.hp>=+param)) return false;
    if(k==='ownField'&&!p.field) return false;
    if(k==='tribe'&&!hasTribe(p,param)) return false;
    if(k==='otherTribe'&&!p.board.some(x=>x&&x!==source.x&&card(x.id).family===param)) return false;
    if(k==='ownPresent'&&!p.board[i]) return false;
    if(k==='center'&&i!==1) return false;
    if(k==='outer'&&i!==0&&i!==2) return false;
    if(k==='contested'&&!(p.board[i]&&q.board[i])) return false;
  }
  return true;
}
function specOptions(p,q,s,source,automatic=false) {
  const {i}=source;
  const e=s.op, candidates=[];
  const add=(i=null,j=null,from=null)=>candidates.push({i,j,from});
  if(e==='recall'||e==='revive') {
    if((e==='recall'&&p.hand.length>=8&&!automatic&&!source.allowFull)|| (e==='revive'&&p.board[i])) return candidates;
    for(const id of graveTargets(p,s.n)) if(condition(p,q,s,source))
      add(e==='revive'?i:null,null,id);
    return candidates;
  }
  if(e==='move') {
    const from=s.target==='self'?[i]:source.field?(adjacent[i]??[]):lanes;
    for(const a of from) for(const b of adjacent[a]??[]) if(canMove(p,a,b)&&(!source.field||b===i)&&condition(p,q,s,source,p.board[a])) add(a,b);
    return candidates;
  }
  const targetLanes={
    self:[i],nearAlly:adjacent[i]??[],ally:lanes,ownLane:[i],
    enemy:lanes,enemyLane:[i],nearEnemy:adjacent[i]??[],allEnemies:lanes,
  }[s.target];
  if(!targetLanes) {
    if(!condition(p,q,s,source)) return candidates;
    if((e==='draw'&&!p.deck.length)||(e==='questStep'&&!p.quest)) return candidates;
    if(e==='discount'&&!automatic&&(p.discount>0||!p.hand.some(id=>card(id).cost>1))) return candidates;
    add();
    return candidates;
  }
  const other=['enemy','enemyLane','nearEnemy','allEnemies'].includes(s.target);
  const board=other?q.board:p.board;
  for(const target of targetLanes) {
    const x=board[target];
    const scoped=i===null||i===undefined?{...source,i:target}:source;
    if(!x||!condition(p,q,s,scoped,x)) continue;
    if((e==='heal'&&!injured(x))||(e==='ready'&&x.ready)) continue;
    add(s.target==='allEnemies'?null:target);
    if(s.target==='allEnemies') break;
  }
  if(automatic&&candidates.length>1&&e!=='move') {
    candidates.sort((a,b)=>
      e==='heal'?board[a.i].hp/maxHp(board[a.i])-board[b.i].hp/maxHp(board[b.i]):
      other?board[a.i].hp-board[b.i].hp:
      Number(Boolean(q.board[b.i]))-Number(Boolean(q.board[a.i]))||board[a.i].hp-board[b.i].hp);
  }
  return candidates;
}
function restore(p,q,i,n,ctx=null) {
  const x=p.board[i],before=x?.hp;
  heal(x,n);
  if(extended&&x&&x.hp>before) questStep(p,q,'healQuest',1,ctx);
}
function runSpec(p,q,id,s,a,ctx) {
  const x=p.board[a.i], y=q.board[a.i];
  switch(s.op) {
    case 'draw': draw(p,q,s.n,true,ctx); break;
    case 'heal': restore(p,q,a.i,s.n,ctx); break;
    case 'shield': x.shield=Math.max(x.shield,s.n); break;
    case 'buff': x.buff+=s.n; break;
    case 'ready': x.ready=true; break;
    case 'maxHp': x.extraHp=(x.extraHp??0)+s.n; x.hp+=s.n; break;
    case 'discount': p.discount+=s.n; break;
    case 'questStep': questStep(p,q,'any',s.n,ctx); break;
    case 'move': move(p,a.i,a.j,false,q,ctx); break;
    case 'freeze': y.freeze=p.round+s.n; break;
    case 'recall': {
      p.grave.splice(p.grave.indexOf(a.from),1);
      (p.hand.length<8?p.hand:p.grave).push(a.from);
      break;
    }
    case 'revive':
      p.grave.splice(p.grave.indexOf(a.from),1);
      enter(p,q,a.from,a.i,ctx,true);
      break;
    case 'hit':
      if(s.target==='allEnemies') for(const i of lanes) hurt(q,i,s.n,false,ctx);
      else hurt(q,a.i,s.injured!==null&&injured(y)?s.injured:s.n,false,ctx);
      deaths(p,q,null,ctx);
      break;
    default: assert.fail(id+' '+s.op);
  }
  note(p,id);
}
function invokeSpec(p,q,id,event,source,ctx,chosen=null) {
  const s=activeSpec(id);
  if(s?.event!==event) return false;
  const next=chosen??specOptions(p,q,s,source,true)[0];
  if(!next) return false;
  runSpec(p,q,id,s,next,ctx??{owner:p,reacted:false});
  return true;
}
function afterUnit(p,q,x,i,event,ctx) {
  if(!extended||!x) return;
  for(const id of [x.id,...gear(x)]) {
    if(activeSpec(id)?.event===event) {
      const key=event+':'+id;
      if(event==='death'||!x.used.has(key)) {
        if(event!=='death') x.used.add(key);
        invokeSpec(p,q,id,event,scope(p,i,x),ctx);
      }
    }
  }
}
function staticSpecs(p,q,x,i,operation) {
  if(!extended) return [];
  const sources=[x.id,...gear(x),p.field?.lane===i?p.field.id:null];
  return sources.filter(id=>{
    const s=activeSpec(id);
    return s?.event==='static'&&s.op===operation&&condition(p,q,s,scope(p,i,x),x);
  });
}
function attackPower(p,q,i) {
  const x = p.board[i], e = effect(x);
  return card(x.id).atk + x.buff + (x.strength??0) + gear(x).filter(id=>card(id).ability==='power2').length*2 +
    Number(e === 'middlePower' && i === 1) +
    (e==='armorCenter'&&i===1 ? card(x.id).centerGuardPower??0 : 0) +
    Number(e === 'pack' && p.board.some(y => y && y !== x && card(y.id).family === card(x.id).family)) +
    (q.board[i] ? ({contested1:1,contested2:2}[field(p,i)] ?? 0) : 0) +
    (r4&&q.board[i]&&glowUnit(x)&&field(p,i)==='millTower' ? card(p.field.id).glowContestPower??0 : 0) +
    (q.board[i]&&field(p,i)==='forgeGym'&&hasGearType(x,'อุปกรณ์')?card(p.field.id).gymPower??2:0) +
    (e==='petGuard'&&hasGearType(x,'สัตว์เลี้ยง') ? card(x.id).petPower??0 : 0) +
    staticSpecs(p,q,x,i,'buff').reduce((n,id)=>n+activeSpec(id).n,0);
}
function canMove(p,i,j) {
  return p.board[i] && p.board[i].freeze < p.round && !p.board[j] && adjacent[i].includes(j);
}
function once(x,key) {
  if(x.used.has(key)) return false;
  x.used.add(key);
  return true;
}
function move(p,i,j,normal,q,ctx) {
  const x = p.board[i];
  p.board[i] = null;
  p.board[j] = x;
  if(normal) {
    if(r5) x.moved=true;
    else x.ready=false;
  }
  if(r4&&x.poison) {
    x.poison=0;
    count(p,'poisonCleansed');
  }
  if(effect(x) === 'moveHeal' && once(x,'moveHeal')) restore(p,q,j,1,ctx);
  if((hasItem(x,'moveBuff')||hasItem(x,'bunnyTrail'))&&once(x,'moveBuff')) x.buff++;
  if(hasItem(x,'moveReady')&&once(x,'moveReady')&&(!r5||!x.attacked)) x.ready = true;
  count(p,'moves');
  if(extended) {
    questStep(p,q,'moveQuest',1,ctx);
    afterUnit(p,q,x,j,'move',ctx);
  }
}
function questStep(p,q,kind,n=1,ctx=null) {
  const active = p.quest;
  const spec=activeSpec(active?.id);
  if(extended&&spec?.event==='quest') {
    if(kind!=='any'&&kind!==spec.trigger) return;
    active.progress+=n;
    if(active.progress<spec.n) return;
    p.quest=null;
    p.grave.push(active.id);
    count(p,'questDone');
    count(p,'quest:'+active.id);
    const src=scope(p,null);
    const action=specOptions(p,q,{...spec.reward,conditions:[]},src,true)[0];
    if(action) runSpec(p,q,active.id,spec.reward,action,ctx??{owner:p,reacted:false});
    questBonus(p,q,active.id);
    return;
  }
  if(!active || (kind !== 'any' && effect(active) !== kind)) return;
  active.progress += n;
  if(active.progress < 2) return;
  p.quest = null;
  p.grave.push(active.id);
  count(p,'questDone');
  count(p,'quest:'+active.id);
  if(effect(active) === 'deployQuest') draw(p,q,card(active.id).questDraw??1);
  if(effect(active) === 'killQuest') draw(p,q,card(active.id).questDraw??2);
  questBonus(p,q,active.id);
  if(effect(active) === 'drawQuest') {
    const target = p.board[allyAt(p,q,lanes)];
    if(target) target.shield = Math.max(target.shield,2);
  }
}
function questBonus(p,q,id) {
  const c=card(id);
  if(!c.questShield&&!c.questAtk)return;
  const target=p.board[allyAt(p,q,lanes)];
  if(target) {
    target.shield=Math.max(target.shield,c.questShield??0);
    target.buff+=c.questAtk??0;
  }
}
function draw(p,q,n,ability=true,ctx=null) {
  let drew = false;
  while(n-- && p.deck.length) {
    const id = p.deck.shift();
    if(extended) count(p,'seen:'+id);
    if(p.hand.length < 8) p.hand.push(id);
    else p.grave.push(id);
    if(r4&&ability) count(p,'extraDraws');
    drew = true;
  }
  if(ability && drew) questStep(p,q,'drawQuest',1,ctx);
}
let millLimit=DATA.options.millCap??3;
export const setR5MillLimit=n=>{millLimit=n;};
let r5Rules={comeback:true,firstSeatMana:0,openingManaBonus:0,comebackBehindOnly:false,...DATA.options};
export const setR5Rules=options=>{
  r5Rules={comeback:true,firstSeatMana:0,openingManaBonus:0,comebackBehindOnly:false,...options};
};
const canArchive=(p,c)=>r5&&c.archiveCount>0&&p.grave.length>0&&
  p.deck.length<=c.archiveDeckMax&&(p.events.millTaken??0)>=c.archiveMillMin;
const remainingMill = (p,q) => p.round>=3 ? Math.min((r5?millLimit:3)-(q.milledRound??0),q.deck.length) : 0;
const glowUnit = x => Boolean(x?.id.endsWith('_glow'));
const canStripHand = (p,q) => p.round>=3&&q.hand.length>=4&&!q.discardedRound;
function stripHand(p,q) {
  if(!canStripHand(p,q)) return false;
  const priority = id => {
    const c=card(id);
    if(c.type==='unit') return 2+c.atk*0.17+c.hp*0.10-c.cost*0.22;
    if(c.ability==='recycleQuest'&&q.deck.length<=3) return 5;
    return (c.type==='reaction'?1.6:c.ability==='millWounded'?2.1:1.4)-c.cost*0.09;
  };
  const asked=r5&&q.chooseDiscard?q.chooseDiscard([...q.hand]):BOT; // app: BOT = Work's rule
  const chosen=asked!==BOT?asked:
    q.hand.reduce((worst,id)=>priority(id)<priority(worst)?id:worst,q.hand[0]);
  assert.ok(q.hand.includes(chosen),'Invalid discard choice');
  q.hand.splice(q.hand.indexOf(chosen),1);
  q.grave.push(chosen);
  q.discardedRound=true;
  count(p,'forcedDiscard');
  return true;
}
function mill(p,q,id,n) {
  const amount=Math.min(n,remainingMill(p,q));
  if(amount<=0) return;
  q.grave.push(...q.deck.splice(0,amount));
  q.milledRound=(q.milledRound??0)+amount;
  p.events.milled=(p.events.milled??0)+amount;
  q.events.millTaken=(q.events.millTaken??0)+amount;
  note(p,id);
}
function poison(p,target,id) {
  target.poison=2;
  count(p,'poisonApplied');
  note(p,id);
}
function projectedHit(p,i,n,combat,enemy=null) {
  const x = p.board[i];
  const armored=effect(x)==='armor'||hasItem(x,'armor')||(effect(x)==='armorCenter'&&i===1)||
    (effect(x)==='petGuard'&&hasGearType(x,'สัตว์เลี้ยง'));
  if(combat&&!x.used.has('armor')&&n>0) {
    const reductions=enemy?staticSpecs(p,enemy,x,i,'armor'):[];
    const base=armored?Math.max(1,n-1):n;
    n=Math.min(base,...reductions.map(id=>Math.max(activeSpec(id).min,n-activeSpec(id).n)));
  }
  return Math.max(0,n - x.shield);
}
function hurt(p,i,n,combat,ctx,enemy=null) {
  const x = p.board[i];
  if(!x || n <= 0) return;
  let damage = projectedHit(p,i,n,combat,enemy);
  if(extended&&combat&&enemy&&!x.used.has('armor')) for(const id of staticSpecs(p,enemy,x,i,'armor'))
    if(n>activeSpec(id).min) note(p,id);
  if(combat) x.used.add('armor');
  if(x.shield) x.shield = 0;
  if(r5&&ctx.owner!==p&&!ctx.reacted&&damage>0) {
    const options=[...new Set(p.hand)].filter(id=>card(id).type==='reaction'&&card(id).cost<=p.mana)
      .map(id=>({id,cost:card(id).cost,prevent:card(id).reactionPower??activeSpec(id)?.n??2,draw:card(id).reactionDraw??0}));
    if(options.length) {
      count(p,'reactionWindows');
      const view={lane:i,target:x.id,hp:x.hp,damage,combat,options};
      const asked=ctx.reactionChoice?ctx.reactionChoice(p,view):BOT; // app: BOT = Work's rule below
      const selected=asked!==BOT?asked:
        options.filter(o=>(damage>=x.hp&&damage-o.prevent<x.hp)||(o.draw&&p.deck.length>=3&&damage<x.hp))
          .sort((a,b)=>a.cost-b.cost||b.prevent-a.prevent)[0]?.id;
      const option=options.find(o=>o.id===selected);
      assert.ok(selected==null||option,'Invalid reaction choice');
      ctx.onReaction?.(p,view,option?.id??null);
      if(option) {
        ctx.reacted=true;
        p.mana-=option.cost;
        p.hand.splice(p.hand.indexOf(option.id),1);
        p.grave.push(option.id);
        damage=Math.max(0,damage-option.prevent);
        count(p,'reactions');count(p,'play:'+option.id);note(p,option.id);
        if(option.draw) draw(p,ctx.owner,option.draw,true,ctx);
      }
    }
  } else if(!r5&&ctx.owner !== p && !ctx.reacted && damage >= x.hp) {
    const reply=extended? p.hand.filter(id=>card(id).type==='reaction').sort((a,b)=>actualCost(p,card(a))-actualCost(p,card(b))):['tree_bless'];
    const option=reply.find(id=>p.hand.includes(id)&&damage-(activeSpec(id)?.n??2)<x.hp&&p.mana>=actualCost(p,card(id)));
    if(option) {
      p.mana -= actualCost(p,card(option));
      p.hand.splice(p.hand.indexOf(option),1);
      p.grave.push(option);
      damage = Math.max(0,damage-(activeSpec(option)?.n??2));
      p.discount = 0;
      ctx.reacted = true;
      count(p,'reactions');
      if(extended) {
        count(p,'play:'+option);
        note(p,option);
      }
    }
  }
  x.hp -= damage;
}
function deaths(p,q,banished=null,ctx=null) {
  const removed = [];
  for (const [own,opp] of [[p,q],[q,p]]) for (const i of lanes) {
    const x = own.board[i];
    if(x && x.hp <= 0) {
      own.board[i] = null;
      (x===banished?own.exile:own.grave).push(x.id);
      own.grave.push(...gear(x));
      removed.push({own,opp,x,i});
    }
  }
  for(const {own,opp,x,i} of removed) {
    if(effect(x) === 'deathDraw') draw(own,opp,1);
    afterUnit(own,opp,x,i,'death',ctx);
    questStep(opp,own,'killQuest',1,ctx);
  }
}
function enter(p,q,id,i,ctx,fromGrave=false) {
  const x = {id,hp:card(id).hp,ready:false,freeze:0,shield:0,buff:0,item:null,used:new Set()};
  p.board[i] = x;
  if(fromGrave) return;
  questStep(p,q,'deployQuest',1,ctx);
  if(extended) invokeSpec(p,q,id,'entry',scope(p,i),ctx);
  switch(effect(x)) {
    case 'pingEntry': hurt(q,i,1,false,ctx); deaths(p,q,null,ctx); break;
    case 'buffEntry': {
      const ally = p.board[pickAlly(p,q,adjacent[i],id)];
      if(ally) ally.buff++;
      break;
    }
    case 'healNeighbor': restore(p,q,injuredAt(p,adjacent[i]),1,ctx); break;
    case 'healEntry': restore(p,q,injuredAt(p,lanes),2,ctx); break;
    case 'drawEntry': draw(p,q,1); break;
    case 'centerShieldEntry': {
      const ally = p.board[i === 1 ? pickAlly(p,q,adjacent[i],id) : allyAt(p,q,adjacent[i])];
      if(i === 1 && ally) ally.shield = Math.max(ally.shield,2);
      break;
    }
    case 'graveShieldEntry': if(p.grave.filter(id => card(id).type === 'unit').length >= 2) x.shield = card(id).graveShield??1; break;
    case 'selfShieldEntry': x.shield = 1; break;
    case 'discount': p.discount++; break;
    case 'questEntry': questStep(p,q,'any'); break;
    case 'stripEntry': if(stripHand(p,q)) note(p,id); break;
  }
}
function attack(p,q,i,ctx) {
  const a = p.board[i], b = q.board[i], e = effect(a);
  const atk = attackPower(p,q,i);
  const counter = Math.max(0, attackPower(q,p,i) - Number(e === 'web'));
  if(extended) {
    for(const id of staticSpecs(p,q,a,i,'buff')) note(p,id);
    for(const id of staticSpecs(q,p,b,i,'buff')) note(q,id);
  }
  a.ready = false;
  if(r5) a.attacked=true;
  const previousHp=b.hp;
  hurt(q,i,atk,true,ctx,p);
  const wounded=b.hp<previousHp;
  hurt(p,i,counter,true,ctx,q);
  deaths(p,q,null,ctx);
  const ward=gear(b).find(id=>card(id).ability==='guardItem');
  if(q.board[i]===b&&ward&&once(b,'guardItem')) restore(q,p,i,card(ward).healAfter??2,ctx);
  if(q.board[i]===b) afterUnit(q,p,b,i,'counter',ctx);
  count(p,'attacks');
  if(p.board[i] !== a) return;
  if(e === 'freezeAttack' && q.board[i] && once(a,'freezeAttack')) q.board[i].freeze = p.round + 1;
  if(e === 'freezeThisRound' && q.board[i] && once(a,'freezeAttack')) q.board[i].freeze = p.round;
  if(hasItem(a,'attackPing') && q.board[i] && once(a,'attackPing')) {
    hurt(q,i,1,false,ctx); deaths(p,q,null,ctx);
  }
  const splash = () => {
    const target = adjacent[i].filter(j => q.board[j]).sort((a,b) => q.board[a].hp - q.board[b].hp)[0];
    if(target !== undefined) {
      hurt(q,target,1,false,ctx);
      deaths(p,q,null,ctx);
      count(p,'splash');
    }
  };
  if((e === 'splash' || (e === 'outerSplash' && i !== 1)) && once(a,'unitSplash')) splash();
  if(hasItem(a,'splash') && once(a,'itemSplash')) splash();
  if(p.board[i]!==a) return;
  if(q.board[i]!==b) afterUnit(p,q,a,i,'kill',ctx);
  if(p.board[i]===a) afterUnit(p,q,a,i,'attack',ctx);
  if(q.board[i] !== b && e === 'killShield' && once(a,'killShield')) a.shield = Math.max(a.shield,1);
  if(e==='poisonCombat'&&wounded&&q.board[i]===b&&once(a,'poisonCombat')) poison(p,b,a.id);
  if(e==='ninjaChoice'&&wounded&&!p.ninjaUsedRound) return {kind:'ninja',lane:i};
  if(((q.board[i]!==b&&e==='ninja')||(wounded&&e==='ninjaDamage'))&&once(a,'ninja')) return {kind:'spell'};
}

const graveTargets = (p,max) => [...new Set(p.grave.filter(id => card(id).type === 'unit' && card(id).cost <= max))];
const discounted = (p,c) => c.type !== 'leader' && c.cost > 0 && p.discount > 0;
const actualCost=(p,c)=>discounted(p,c)?Math.max(1,c.cost-(r5?Math.min(2,p.discount):p.discount)):c.cost;
function scholarDraw(p,c) {
  const count=(c.scholarMinMana?p.events.highManaSpells:p.events.normalSpells)??0;
  if(count<(c.scholarMinPlays??0)) return 0;
  return count>=(c.spellsForBonus??2)?2:1;
}
const attachedGroup=id=>id.replace(/^(pet_\w+)_\d$/,'$1');
function canAttach(x,c) {
  const ids=gear(x);
  if(!r5) return ids.length===0;
  return ids.length<2&&!ids.some(id=>attachedGroup(id)===attachedGroup(c.id))&&
    !(c.category==='สัตว์เลี้ยง'&&hasGearType(x,c.category));
}
function pickInDeck(p,id,toBottom) {
  const index=p.deck.indexOf(id);
  assert.ok(index>=0);
  if(toBottom) {
    assert.ok(index<5);
    const top=p.deck.splice(0,Math.min(5,p.deck.length));
    p.deck.push(...top.filter((_,i)=>i!==index));
  } else {
    p.deck.splice(index,1);
    p.deck=p.shuffle(p.deck);
  }
  count(p,'seen:'+id);
  p.hand.push(id);
}
function removeGear(host,x,id,bounce) {
  if(x.item===id) {x.item=x.item2??null;x.item2=null;}
  else {assert.equal(x.item2,id);x.item2=null;}
  x.hp=Math.min(x.hp,maxHp(x));
  (bounce&&host.hand.length<8?host.hand:host.grave).push(id);
}
function legal(p,q,follow=null) {
  if(follow?.kind === 'attack') return p.board[follow.lane]?.ready && (!r5||!p.board[follow.lane].attacked) && q.board[follow.lane] ?
    [{kind:'attack',i:follow.lane,cost:0}] : [];
  const out = follow ? [] : [{kind:'pass',cost:0}];
  if(follow?.kind==='ninja') {
    assert.equal(effect(p.board[follow.lane]),'ninjaChoice');
    if(p.hand.length<8) out.push({kind:'ninjaRetreat',i:follow.lane,cost:0});
    if(p.mana>=2) for(const id of new Set(p.hand)) {
      const c=card(id);
      if(c.type==='unit'&&c.family==='เงา'&&c.cost<=3&&id!=='sh_ninja')
        out.push({kind:'ninjaSwap',i:follow.lane,id,cost:2});
    }
  }
  const put = (id) => {
    const c = card(id), e = c.ability;
    const cost = actualCost(p,c);
    if(cost > p.mana || c.type === 'reaction' || (follow && (c.type !== 'spell' || c.cost !== 1))) return;
    const add = (i=null,j=null,from=null,mode=null) => {
      const action={kind:'card',id,i,j,from,cost};
      if(mode) action.mode=mode;
      if(follow?.kind==='ninja') action.ninjaSpell=true;
      out.push(action);
    };
    if(c.type === 'unit') return lanes.filter(i => !p.board[i]).forEach(i => add(i));
    if(c.type === 'item') {
      for(const i of lanes) if(p.board[i]&&canAttach(p.board[i],c)) {
        add(i);
        if(e==='bunnyTrail') for(const j of adjacent[i]) if(canMove(p,i,j)) add(i,j);
        if(extended&&c.spec?.event==='attach'&&c.spec.op==='move')
          for(const a of specOptions(p,q,c.spec,scope(p,i),true)) add(i,a.j);
      }
      return;
    }
    if(c.type === 'quest') { if(!p.quest) add(); return; }
    if(c.type === 'field') {
      for(const i of lanes) {
        add(i);
        if(e === 'move') for(const j of adjacent[i]) if(canMove(p,j,i)) add(i,j);
        if(e === 'reviveCenter' && i === 1 && !p.board[i]) for(const id of graveTargets(p,1)) add(i,null,id);
        if(extended&&c.spec?.event==='entry') {
          const src={...scope(p,i),field:true};
          if(c.spec.op==='move') for(const a of specOptions(p,q,c.spec,src,true)) add(i,a.i);
          if(['recall','revive'].includes(c.spec.op))
            for(const a of specOptions(p,q,c.spec,src,true)) if(c.spec.op!=='recall'||p.hand.length<=8) add(i,null,a.from);
        }
      }
      return;
    }
    switch(e) {
      case 'divine':
        if(p.hand.length<=8) for(const pick of new Set(p.deck.slice(0,5))) add(null,null,pick);
        break;
      case 'searchKin':
        if(p.hand.length<=8) for(const i of lanes) if(p.board[i])
          for(const pick of new Set(p.deck)) if(card(pick).type==='unit'&&card(pick).family===card(p.board[i].id).family&&card(pick).cost<=(c.findCap??3)) add(i,null,pick);
        break;
      case 'breakGear': case 'bounceGear':
        for(const i of lanes) for(const id of gear(q.board[i]))
          if(card(id).category==='อุปกรณ์') add(i,null,id);
        break;
      case 'withdrawTarot':
        for(const i of lanes) if(p.board[i]&&p.hand.length<=8) add(i);
        break;
      case 'bounceTarot':
        for(const i of lanes) if(q.board[i]&&q.hand.length<8&&card(q.board[i].id).cost<=(c.bounceCap??2)) add(i);
        break;
      case 'swapLanes':
        for(const i of [0,1]) if(p.board[i]&&p.board[i+1]&&p.board[i].freeze<p.round&&p.board[i+1].freeze<p.round) add(i,i+1);
        break;
      case 'deployAlly':
        for(const i of lanes) if(!p.board[i]) for(const id of new Set(p.hand))
          if(card(id).type==='unit'&&card(id).cost<=(c.deployCap??2)) add(i,null,id);
        break;
      case 'rise':
        for(const i of lanes) if(!p.board[i])
          for(const id of graveTargets(p,c.reviveCap??2)) add(i,null,id);
        break;
      case 'temper':
        for(const i of lanes) if(p.board[i]&&(p.board[i].strength??0)<3&&p.board[i].temperedAt!==p.round) add(i);
        break;
      case 'millTarot':
        for(const i of lanes) if(remainingMill(p,q)>0&&glowUnit(p.board[i])&&!q.board[i]) add(i);
        break;
      case 'slimeFreeze':
        if(hasTribe(p,'สไลม์')) lanes.filter(i=>p.board[i]&&q.board[i]).forEach(i=>add(i));
        break;
      case 'poisonGrave':
        if(p.grave.filter(id=>card(id).type==='unit').length>=2)
          lanes.filter(i=>injured(q.board[i])).forEach(i=>add(i));
        break;
      case 'banditResource':
        for(const pick of new Set(p.hand))
          if(pick!==id||p.hand.filter(other=>other===id).length>=2) add(null,null,pick,'cycle');
        if(p.board.some(x=>effect(x)==='caravanTrader')&&canStripHand(p,q)) add(null,null,null,'strip');
        break;
      case 'millWounded':
        if(remainingMill(p,q)>0) lanes.filter(i=>glowUnit(p.board[i])&&injured(q.board[i])).forEach(i=>add(i));
        break;
      case 'recycleQuest':
        if(p.quest) add(null,null,null,'quest');
        if(!p.recycledMatch&&p.deck.length<=3) for(const pick of new Set(p.grave)) add(null,null,pick,'recycle');
        break;
      case 'generic':
        if(c.spec.event==='active')
          for(const a of specOptions(p,q,c.spec,{...scope(p,null),allowFull:c.type!=='leader'})) add(a.i,a.j,a.from);
        break;
      case 'move': case 'trail': case 'rangerMove': case 'nomadMove':
        for(const i of lanes) for(const j of adjacent[i])
          if(canMove(p,i,j) && (e !== 'trail' || p.board[i].ready) &&
            (e !== 'rangerMove'||card(p.board[i].id).cost<=2)) add(i,j);
        break;
      case 'draw1': case 'draw2': if(p.deck.length) add(); break;
      case 'scholarStudy': if(p.deck.length&&scholarDraw(p,c)>0) add(); break;
      case 'discount': if(!p.discount && p.hand.some(id => card(id).cost > 1)) add(); break;
      case 'quest2':
        if(p.quest) add();
        if(canArchive(p,c)) add(null,null,null,'archive');
        break;
      case 'recall2':
        if(p.hand.length<8||c.type!=='leader') for(const id of graveTargets(p,2))
          if(!c.recallTribe||card(id).family===c.recallTribe) add(null,null,id);
        break;
      case 'heal3': lanes.filter(i => injured(p.board[i])).forEach(i => add(i)); break;
      case 'buff2': case 'buff3': case 'shield2':
        lanes.filter(i => p.board[i]).forEach(i => add(i)); break;
      case 'rallyAttack': lanes.filter(i=>p.board[i]?.ready&&q.board[i]).forEach(i=>add(i)); break;
      case 'glowCover': lanes.filter(i=>p.board[i]?.id.endsWith('_glow')).forEach(i=>add(i)); break;
      case 'hunterCover': lanes.filter(i=>card(p.board[i]?.item)?.category==='สัตว์เลี้ยง').forEach(i=>add(i)); break;
      case 'forgeCover': lanes.filter(i=>card(p.board[i]?.item)?.category==='อุปกรณ์').forEach(i=>add(i)); break;
      case 'attachedShield': lanes.filter(i => p.board[i]?.item).forEach(i => add(i)); break;
      case 'hitAll': if(q.board.some(Boolean)) add(); break;
      case 'hawkDragon': case 'hitTribe':
        if(!hasTribe(p,c.family)) break;
      // These share enemy-unit targeting.
      case 'hawk': case 'hit2': case 'hit3': case 'hit4': case 'meteorBanish':
        lanes.filter(i => q.board[i]).forEach(i => add(i)); break;
    }
  };
  for(const id of new Set(p.hand)) put(id);
  if(follow) return out;
  if(!p.leaderUsed) put(p.leader);
  for(const i of lanes) if(p.board[i]?.ready||(r5&&p.board[i]?.attacked)) {
    if(p.board[i].ready&&(!r5||!p.board[i].attacked)&&q.board[i]) out.push({kind:'attack',i,cost:0});
    const cost = effect(p.board[i]) === 'freeMove'||staticSpecs(p,q,p.board[i],i,'freeMove').length ? 0 : 1;
    if(cost <= p.mana&&(!r5||!p.board[i].moved)) for(const j of adjacent[i]) if(canMove(p,i,j)) out.push({kind:'move',i,j,cost});
  }
  return out;
}
const damageFor = (e,target) => ({hit2:2,hit3:3,hit4:4,meteorBanish:4,hitTribe:1,hawk:injured(target)?2:1,hawkDragon:injured(target)?3:2}[e]);
function enact(p,q,a,ctx) {
  p.mana -= a.cost;
  if(a.kind==='ninjaRetreat'||a.kind==='ninjaSwap') {
    p.ninjaUsedRound=true;
    const x=p.board[a.i];
    note(p,x.id);
    if(a.kind==='ninjaSwap') p.hand.splice(p.hand.indexOf(a.id),1);
    p.board[a.i]=null;
    p.grave.push(...gear(x));
    p.hand.push(x.id);
    count(p,a.kind);
    if(a.kind==='ninjaSwap') {
      count(p,'play:'+a.id);
      return enter(p,q,a.id,a.i,ctx);
    }
    return;
  }
  if(a.ninjaSpell) {
    p.ninjaUsedRound=true;
    count(p,'ninjaSpell');
    note(p,'sh_ninja');
  }
  if(a.kind === 'attack') return attack(p,q,a.i,ctx);
  if(a.kind === 'move') {
    if(extended&&a.cost===0) for(const id of staticSpecs(p,q,p.board[a.i],a.i,'freeMove')) note(p,id);
    return move(p,a.i,a.j,true,q,ctx);
  }
  if(a.kind === 'pass') return;
  const c = card(a.id), e = c.ability, x = p.board[a.i];
  if(discounted(p,c)) p.discount = 0;
  if(c.type === 'leader') p.leaderUsed = true;
  else p.hand.splice(p.hand.indexOf(a.id),1);
  count(p,'play:'+a.id);
  if(e==='banditResource'&&a.mode==='cycle') {
    p.hand.splice(p.hand.indexOf(a.from),1);
    p.grave.push(a.from);
    count(p,'selfDiscard');
  }
  if(c.type === 'unit') return enter(p,q,c.id,a.i,ctx);
  if(c.type === 'item') {
    if(x.item) x.item2=c.id;
    else x.item=c.id;
    if(e === 'hp2') x.hp += 2;
    if(c.petHp) x.hp+=c.petHp;
    if(e === 'guardItem' && c.equipShield) x.shield=Math.max(x.shield,c.equipShield);
    if(e === 'drawEntry') draw(p,q,1);
    if(extended) {
      questStep(p,q,'itemQuest',1,ctx);
      if(c.spec?.op==='move') {
        if(a.j!==null) invokeSpec(p,q,c.id,'attach',scope(p,a.i),ctx,{i:a.i,j:a.j});
      } else invokeSpec(p,q,c.id,'attach',scope(p,a.i),ctx);
    }
    if(e === 'bunnyTrail'&&a.j!==null) {
      move(p,a.i,a.j,false,q,ctx);
      if(x.ready&&q.board[a.j]) return {kind:'attack',lane:a.j};
    }
    return;
  }
  if(c.type === 'quest') {
    p.quest = {id:c.id,progress:0};
    count(p,'questStart');
    return;
  }
  if(c.type === 'field') {
    if(p.field) p.grave.push(p.field.id);
    p.field = {id:c.id,lane:a.i};
    switch(e) {
      case 'pingEntry': hurt(q,a.i,1,false,ctx); deaths(p,q,null,ctx); break;
      case 'drawCenter': if(a.i === 1) draw(p,q,2); break;
      case 'reviveCenter':
        if(a.from) {
          p.grave.splice(p.grave.indexOf(a.from),1);
          enter(p,q,a.from,a.i,ctx,true);
        }
        break;
      case 'discount': p.discount++; break;
      case 'move': if(a.j !== null) move(p,a.j,a.i,false,q,ctx); break;
      case 'freezeEntry': if(q.board[a.i]) q.board[a.i].freeze = p.round+1; break;
    }
    if(extended) {
      questStep(p,q,'fieldQuest',1,ctx);
      const src={...scope(p,a.i),field:true};
      if(c.spec?.op==='move') {
        if(a.j!==null) invokeSpec(p,q,c.id,'entry',src,ctx,{i:a.j,j:a.i});
      } else if(c.spec?.op==='recall'||c.spec?.op==='revive') {
        if(a.from) invokeSpec(p,q,c.id,'entry',src,ctx,a);
      } else invokeSpec(p,q,c.id,'entry',src,ctx);
    }
    return;
  }
  if(c.type !== 'leader') p.grave.push(c.id);
  if(c.type==='spell') {
    count(p,'normalSpells');
    if(c.cost>=2) count(p,'highManaSpells');
  }
  if(extended&&c.type==='spell') questStep(p,q,'spellQuest',1,ctx);
  if(extended&&c.type==='resource') questStep(p,q,'resourceQuest',1,ctx);
  if(c.type==='resource') for(const y of p.board) if(effect(y)==='caravanTrader'&&once(y,'caravanTrader')) {
    y.buff++;
    y.shield=Math.max(y.shield,card(y.id).tradeShield??1);
  }
  const raw = damageFor(e,q.board[a.i]);
  const damage=raw===undefined?raw:raw+(card(q.board[a.i]?.id)?.family==='อันเดด'?(c.purgeUndead??0):0);
  if(damage !== undefined) {
    const target=q.board[a.i];
    hurt(q,a.i,damage,false,ctx);
    if(e==='meteorBanish'&&target.hp<=0) count(p,'banishes');
    deaths(p,q,e==='meteorBanish'?target:null,ctx);
    return;
  }
  switch(e) {
    case 'divine': case 'searchKin':
      pickInDeck(p,a.from,e==='divine');
      count(p,e);note(p,c.id);
      break;
    case 'breakGear': case 'bounceGear':
      removeGear(q,q.board[a.i],a.from,e==='bounceGear');
      count(p,e);note(p,c.id);
      break;
    case 'withdrawTarot': case 'bounceTarot': {
      const host=e==='withdrawTarot'?p:q, target=host.board[a.i];
      host.board[a.i]=null;
      host.hand.push(target.id);
      host.grave.push(...gear(target));
      count(p,e);note(p,c.id);
      break;
    }
    case 'swapLanes': {
      [p.board[a.i],p.board[a.j]]=[p.board[a.j],p.board[a.i]];
      for(const i of [a.i,a.j]) {
        const target=p.board[i];
        if(target.poison) {target.poison=0;count(p,'poisonCleansed');}
        if(effect(target)==='moveHeal'&&once(target,'moveHeal')) restore(p,q,i,1,ctx);
        if((hasItem(target,'moveBuff')||hasItem(target,'bunnyTrail'))&&once(target,'moveBuff')) target.buff++;
        if(hasItem(target,'moveReady')&&once(target,'moveReady')&&!target.attacked) target.ready=true;
        count(p,'moves');questStep(p,q,'moveQuest',1,ctx);afterUnit(p,q,target,i,'move',ctx);
      }
      count(p,e);note(p,c.id);
      break;
    }
    case 'deployAlly':
      p.hand.splice(p.hand.indexOf(a.from),1);
      count(p,'play:'+a.from);count(p,e);note(p,c.id);
      enter(p,q,a.from,a.i,ctx);
      break;
    case 'rise':
      p.grave.splice(p.grave.indexOf(a.from),1);
      count(p,e);note(p,c.id);enter(p,q,a.from,a.i,ctx,true);
      break;
    case 'temper':
      x.strength=Math.min(3,(x.strength??0)+(c.temperPower??1));
      x.temperedAt=p.round;count(p,e);note(p,c.id);
      break;
    case 'millTarot': mill(p,q,c.id,c.millAmount??2); break;
    case 'slimeFreeze':
      q.board[a.i].freeze=Math.max(q.board[a.i].freeze,p.round);
      note(p,c.id);
      break;
    case 'poisonGrave': poison(p,q.board[a.i],c.id); break;
    case 'banditResource':
      if(a.mode==='cycle') {
        draw(p,q,2);
        note(p,c.id);
      } else if(stripHand(p,q)) note(p,c.id);
      break;
    case 'millWounded':
      mill(p,q,c.id,c.millAmount??2);
      if(c.woundHit) {
        hurt(q,a.i,c.woundHit,false,ctx);
        deaths(p,q,null,ctx);
      }
      break;
    case 'recycleQuest':
      if(a.mode==='quest') questStep(p,q,'any',2,ctx);
      else {
        p.grave.splice(p.grave.indexOf(a.from),1);
        p.deck.push(a.from);
        p.recycledMatch=true;
        count(p,'recycle');
      }
      note(p,c.id);
      break;
    case 'generic': if(extended) runSpec(p,q,c.id,c.spec,a,ctx); break;
    case 'move': move(p,a.i,a.j,false,q,ctx); break;
    case 'nomadMove':
      move(p,a.i,a.j,false,q,ctx);
      if(p.field?.lane===a.j) {
        p.board[a.j].shield=Math.max(p.board[a.j].shield,c.nomadShield??1);
        p.board[a.j].buff+=c.nomadPower??0;
      }
      break;
    case 'trail': case 'rangerMove':
      move(p,a.i,a.j,false,q,ctx);
      if(e==='rangerMove'&&c.rangerBeastPower&&card(x.id).family==='สัตว์ป่า') x.buff+=c.rangerBeastPower;
      if(q.board[a.j]&&p.board[a.j].ready) return {kind:'attack',lane:a.j};
      break;
    case 'draw1': case 'draw2': draw(p,q,e === 'draw1' ? 1 : 2); break;
    case 'scholarStudy': draw(p,q,scholarDraw(p,c)); break;
    case 'discount': p.discount+=c.discountPower??1; break;
    case 'quest2':
      if(a.mode==='archive') {
        const returned=p.grave.splice(-c.archiveCount);
        p.deck.push(...returned);
        count(p,'archive');
        p.events.archivedCards=(p.events.archivedCards??0)+returned.length;
        note(p,c.id);
      } else questStep(p,q,'any',2);
      break;
    case 'recall2':
      p.grave.splice(p.grave.indexOf(a.from),1);
      p.hand.push(a.from);
      break;
    case 'heal3': restore(p,q,a.i,3,ctx); break;
    case 'buff2': case 'buff3': x.buff += e === 'buff2' ? 2 : 3; break;
    case 'rallyAttack': x.buff+=c.rallyPower??1; return {kind:'attack',lane:a.i};
    case 'glowCover': case 'hunterCover': case 'forgeCover':
      x.buff+=c.coverPower??1; x.shield=Math.max(x.shield,2); break;
    case 'shield2': case 'attachedShield': x.shield = Math.max(x.shield,2); break;
    case 'hitAll':
      for(const i of lanes) hurt(q,i,1+(i===1&&q.board.filter(Boolean).length>=2?(c.stormCenterBonus??0):0),false,ctx);
      deaths(p,q,null,ctx);
      break;
  }
}

const scale = (p,q) => (p.round >= 5 || Math.max(p.score,q.score) >= 4) ? 1.32 : p.round === 1 ? 0.71 : 1;
function hitValue(p,q,i,n) {
  const y = q.board[i];
  if(!y) return 0;
  const damage = Math.max(0,n - y.shield);
  return damage >= y.hp ? (p.board[i] ? 5.2 : 3.45)*scale(p,q) + card(y.id).cost*0.18 :
    (damage + Math.min(y.shield,n)*0.42)*(p.board[i] ? 0.74 : 0.45);
}
function attackValue(p,q,i) {
  const x = p.board[i], y = q.board[i];
  const dmg = projectedHit(q,i,attackPower(p,q,i),true,p);
  const counter = projectedHit(p,i,Math.max(0,attackPower(q,p,i) - Number(effect(x) === 'web')),true,q);
  const ourDies = counter >= x.hp, theirDies = dmg >= y.hp;
  let v = 0.50 + dmg*0.45 - counter*0.31;
  if(theirDies && !ourDies) v += 3.4*scale(p,q) + card(y.id).cost*0.21;
  if(ourDies && !theirDies) v -= 3.25*scale(p,q) + card(x.id).cost*0.18;
  if(ourDies && theirDies) v += 0.70 + (card(y.id).cost-card(x.id).cost)*0.40;
  if(theirDies && effect(y) === 'deathDraw') v -= 0.53;
  if(!ourDies && p.mana && ((theirDies&&effect(x)==='ninja'&&p.hand.includes('tree_hawk'))||
    (dmg>0&&['ninjaDamage','ninjaChoice'].includes(effect(x))&&p.hand.some(id=>card(id).type==='spell'&&card(id).cost===1)))) v += 0.74;
  if(!ourDies && (item(x) === 'splash' || ['splash','outerSplash'].includes(effect(x))))
    v += Math.max(0,...adjacent[i].map(j => hitValue(p,q,j,1)))*0.62;
  return v;
}
function evaluateSpec(p,q,s,a) {
  const x=p.board[a.i], y=q.board[a.i], e=s.op;
  switch(e) {
    case 'hit':
      if(s.target==='allEnemies') return lanes.reduce((n,i)=>n+hitValue(p,q,i,s.n),0);
      return hitValue(p,q,a.i,s.injured!==null&&injured(y)?s.injured:s.n);
    case 'heal': return x?Math.min(s.n,maxHp(x)-x.hp)*(y?0.91:0.51):0;
    case 'shield':
      return x&&y&&y.ready&&x.hp<=attackPower(q,p,a.i)&&x.hp+s.n>attackPower(q,p,a.i)?2.46:0.77;
    case 'buff':
      return x&&y&&x.ready&&attackPower(p,q,a.i)<y.hp&&attackPower(p,q,a.i)+s.n>=y.hp?3.36:0.84;
    case 'draw': return 0.62+0.66*s.n+(p.hand.length<4?0.52:0)-(p.round===7?0.52:0);
    case 'discount': return p.hand.some(id=>card(id).cost>1)?0.62:0.02;
    case 'questStep': return p.quest?(1.0+0.42*s.n):0;
    case 'recall': return a.from?(p.hand.filter(id=>card(id).type==='unit').length<=2?2.38:1.37):0;
    case 'revive': return a.from?2.64:0;
    case 'freeze': return y?.ready&&(adjacent[a.i]??[]).some(j=>canMove(q,a.i,j))?1.26:0.50;
    case 'ready': return x&&y?3.05:0.75;
    case 'maxHp': return 0.34*s.n;
  }
  return 0;
}
function moveValue(p,q,i,j) {
  const x = p.board[i], y = q.board[j];
  let v = (Number(!y)-Number(!q.board[i]))*2.25*scale(p,q) +
    (Number(Boolean(y))-Number(Boolean(q.board[i])))*2.42*scale(p,q);
  if(y?.ready && attackPower(q,p,j) >= x.hp) v -= 1.2;
  if(y && x.ready && item(x) === 'moveBuff') v += 0.52;
  if(y && item(x) === 'moveReady') v += 0.56;
  if(r4&&x.poison) v+=x.hp===1?2.35:0.95;
  return v + (j === 1 ? 0.16 : 0);
}
function value(p,q,a,style) {
  const x = p.board[a.i], y = q.board[a.i], weight = scale(p,q);
  const tax = a.cost*(p.round < 3 ? 0.32 : 0.27);
  if(a.kind==='ninjaRetreat') return (x.hp<=1?2.1:0.7)+(y?0.25:-1.25)-(x.item?0.35:0);
  if(a.kind==='ninjaSwap') {
    const c=card(a.id);
    return 0.55+Math.min(3,c.hp-x.hp)*0.56+(y?0.35:0)+(c.ability==='centerShieldEntry'&&a.i===1?0.55:0)-tax;
  }
  if(a.kind === 'pass') {
    const margin = p.score+standing(p,q)-q.score-standing(q,p);
    return margin > 0 ? (p.score+standing(p,q) >= 6 && p.round > 1 ? 2.2 : 0.83) : 0.33;
  }
  if(a.kind === 'move') return moveValue(p,q,a.i,a.j) - tax - 0.31;
  if(a.kind === 'attack') return attackValue(p,q,a.i) + style;
  const c = card(a.id), e = c.ability;
  if(c.type === 'unit') {
    let v = 2.0*weight + c.atk*0.28 + c.hp*0.17 + (a.i===1 ? 0.10 : 0);
    if(y) v += 0.60*weight - (y.ready && attackPower(q,p,a.i) >= c.hp ? 0.82 : 0);
    else if(p.round > 1) v += 0.47*weight;
    if(e === 'middlePower' && a.i === 1) v += 0.52;
    if(e==='stripEntry'&&canStripHand(p,q)) v+=0.95;
    if(r4&&q.field&&effect(q.field)==='millTower'&&q.field.lane===a.i&&glowUnit(y))
      v+=p.deck.length<=4?2.3:0.61;
    if(e === 'pingEntry') v += hitValue(p,q,a.i,1)*0.78;
    if(e === 'drawEntry' && p.deck.length) v += p.hand.length < 4 ? 0.68 : 0.43;
    if(e === 'healEntry' || e === 'healNeighbor') v += 0.45*Number(p.board.some(injured));
    if(e === 'buffEntry' && adjacent[a.i].some(j => p.board[j]?.ready && q.board[j])) v += 0.51;
    if(e === 'questEntry' && p.quest) v += 0.49;
    if(e === 'pack' && hasTribe(p,c.family)) v += 0.42;
    if(extended&&c.spec) {
      if(c.spec.event==='entry') {
        const chosen=specOptions(p,q,c.spec,scope(p,a.i),true)[0];
        if(chosen) v+=0.53*evaluateSpec(p,q,c.spec,chosen);
      } else if(c.spec.op!=='plain') v+=c.spec.event==='static'?0.28:0.19;
    }
    if(p.round === 1 && a.cost < 3 && p.hand.some(id => id !== a.id && card(id).type==='unit' && card(id).cost<=p.mana-a.cost)) v += 0.66;
    return v-tax;
  }
  if(c.type === 'item') {
    let v = 1.25 + (y ? 0.49 : 0.19) + (x.ready && y ? 0.35 : 0);
    if(e === 'drawEntry' && p.deck.length) v += p.hand.length < 4 ? 1.04 : 0.49;
    if(e === 'power2' && y && x.ready && attackPower(p,q,a.i) < y.hp && attackPower(p,q,a.i)+2 >= y.hp) v += 1.70;
    if(e === 'hp2' && y?.ready && attackPower(q,p,a.i) >= x.hp && attackPower(q,p,a.i) < x.hp+2) v += 1.15;
    if(e === 'guardItem'&&y) {
      if(y.ready&&c.equipShield&&attackPower(q,p,a.i)>=x.hp&&attackPower(q,p,a.i)<x.hp+c.equipShield) v+=1.65;
      else if(y.ready) v+=0.45;
    }
    if(e === 'splash' && y && x.ready) v += adjacent[a.i].filter(j => q.board[j]).length*0.48;
    if(e==='bunnyTrail'&&a.j!==null) {
      const target=q.board[a.j];
      v+=moveValue(p,q,a.i,a.j)*0.74;
      if(x.ready&&target&&x.hp>attackPower(q,p,a.j)) v+=attackPower(p,q,a.i)+1>=target.hp?2.28:0.74;
    }
    if(extended&&c.spec) {
      if(c.spec.event==='attach') {
        if(c.spec.op==='move') {
          if(a.j!==null) v+=moveValue(p,q,a.i,a.j)*0.70;
        } else {
          const picked=specOptions(p,q,c.spec,scope(p,a.i),true)[0];
          if(picked) v+=0.66*evaluateSpec(p,q,c.spec,picked);
        }
      } else if(c.spec.event==='static') v+=c.spec.op==='buff'&&y&&x.ready?1.18:0.39;
      else if(y||c.spec.event==='end') v+=0.55;
    }
    return v-tax-style*0.36;
  }
  if(c.type === 'quest') {
    const handUnits = p.hand.filter(id=>card(id).type==='unit').length;
    if(extended&&c.spec?.event==='quest') {
      if(p.round===7) return -1;
      return (c.spec.n>2?0.90:1.24)+q.board.filter(Boolean).length*0.09+
        (c.spec.trigger==='deployQuest'?0.23*handUnits:0)-tax;
    }
    const drawCards = p.hand.filter(id=>['drawEntry','draw1','deathDraw','draw2'].includes(card(id).ability)).length;
    if(p.round === 7) return -1;
    if(e === 'deployQuest') return 1.08 + handUnits*0.23 +(p.hand.includes('npc_apprentice') ? 0.58 : 0)-tax;
    if(e === 'drawQuest') return 0.76 + drawCards*0.30 +(p.hand.includes('npc_apprentice') ? 0.52 : 0)-tax;
    return 1.36+q.board.filter(Boolean).length*0.19-tax;
  }
  if(c.type === 'field') {
    if(e==='millTower') return glowUnit(x)?
      (y?(c.glowContestPower?1.24:0.15):p.round<3?1.18:2.15)+(q.deck.length<=5?1.15:0)-tax:-1;
    const base = p.field ? -0.20 : 0.26;
    if(e === 'pingEntry') return base+hitValue(p,q,a.i,1)-tax;
    if(e === 'drawCenter') return a.i === 1 && p.deck.length ? base+(p.hand.length<4?2.98:2.13)-tax : -1.5;
    if(e === 'reviveCenter') return a.from ? base+2.25*weight+card(a.from).atk*0.34-tax : -1.5;
    if(e === 'move') return a.j !== null ? base+moveValue(p,q,a.j,a.i)-tax : -1;
    if(e === 'endFieldHeal') return x && y ? base+1.20+Number(injured(x))*0.88-tax : -0.7;
    if(e === 'contested1' || e === 'contested2' || e==='forgeGym') return x && y ?
      base+(x.ready?1.42:0.76)+(e==='contested1'?0.32:0.82)-(e==='forgeGym'&&card(x.item)?.category!=='อุปกรณ์'?1.15:0)-tax : -0.7;
    if(e === 'freezeEntry') return y?.ready && adjacent[a.i].some(j=>canMove(q,a.i,j)) ? base+1.18-tax : -0.7;
    if(e === 'discount') return p.hand.some(id=>card(id).cost>1) ? base+0.44-tax : -1;
    if(extended&&c.spec) {
      const s=c.spec, src={...scope(p,a.i),field:true};
      if(s.event==='static') return x&&condition(p,q,s,src,x)?base+(y?2.14:0.65)-tax:-1.0;
      if(s.event==='entry') {
        if(s.op==='move') return a.j!==null?base+moveValue(p,q,a.j,a.i)-tax:-1;
        const picked=a.from?a:specOptions(p,q,s,src,true)[0];
        return picked?base+evaluateSpec(p,q,s,picked)-tax:-0.85;
      }
      if(s.event==='end') {
        const picked=specOptions(p,q,s,src,true)[0];
        return picked?base+evaluateSpec(p,q,s,picked)*0.90+0.28-tax:-0.7;
      }
    }
  }
  const raw=damageFor(e,y);
  const damage=raw===undefined?raw:raw+(card(y?.id)?.family==='อันเดด'?(c.purgeUndead??0):0);
  const caravan=c.type==='resource'&&p.board.some(z=>effect(z)==='caravanTrader'&&!z.used.has('caravanTrader'))?0.55:0;
  if(damage !== undefined) return hitValue(p,q,a.i,damage)-tax+caravan+(e==='meteorBanish'&&projectedHit(q,a.i,damage,false)>=y.hp?0.35:0);
  if(extended&&e==='generic') return c.spec.op==='move'?moveValue(p,q,a.i,a.j)-tax+caravan:
    evaluateSpec(p,q,c.spec,a)-tax+caravan;
  switch(e) {
    case 'divine': case 'searchKin':
      return (1.3+(card(a.from).type==='unit'?(p.board.filter(Boolean).length<3?0.85:0.23):0.24))-
        (p.deck.length<3&&p.round<7?2.4:0)-tax;
    case 'breakGear': case 'bounceGear':
      return (x?1.3:0.42)+hpFromGear(a.from)*0.36+(card(a.from).cost??1)*0.26-tax;
    case 'withdrawTarot': return (x.hp<=1&&y?1.35:0.1)-(q.board[a.i]?0:0.75)-tax;
    case 'bounceTarot': return (x?3.10:1.82)*weight+card(y.id).cost*0.15-tax;
    case 'swapLanes': {
      const right=p.board[a.j];
      const assess=(unit,enemy)=>!enemy?0:(unit.ready&&!unit.attacked?1:0.5)*
        (card(unit.id).atk+unit.buff>=enemy.hp?2.6:0.5);
      return assess(x,q.board[a.j])+assess(right,y)-assess(x,y)-assess(right,q.board[a.j])+0.42-tax;
    }
    case 'deployAlly': case 'rise':
      return 2.28*weight+card(a.from).atk*0.28+card(a.from).hp*0.19+(y?0.38:0.55)-tax;
    case 'temper': return (y&&x.ready?1.68:0.83)+(x.hp>=3?0.39:0)*(c.temperPower??1)-tax;
    case 'millTarot': return (q.deck.length<=2?6:q.deck.length<=6?2.8:1.36)-tax;
    case 'hitAll': return lanes.reduce((v,i)=>v+hitValue(p,q,i,1+(i===1&&q.board.filter(Boolean).length>=2?(c.stormCenterBonus??0):0)),0)-tax;
    case 'move': return moveValue(p,q,a.i,a.j)-tax+0.10+caravan;
    case 'nomadMove': return moveValue(p,q,a.i,a.j)-tax+0.10+
      (p.field?.lane===a.j&&q.board[a.j]?0.82+(c.nomadShield??1)*0.14-0.14+(c.nomadPower??0)*0.22:0);
    case 'trail': case 'rangerMove': {
      const target = q.board[a.j];
      let combo = 0;
      if(target&&x.ready) {
        const outruns = attackPower(p,q,a.i) >= target.hp && x.hp > attackPower(q,p,a.j);
        combo = outruns ? (['ninja','ninjaDamage'].includes(effect(x)) ? 3.48 : 2.75) :
          (effect(x)==='ninjaDamage'&&x.hp>attackPower(q,p,a.j)?1.12:0.46);
      }
      const bonus=e==='rangerMove'&&c.rangerBeastPower&&card(x.id).family==='สัตว์ป่า'&&target?0.37:0;
      return moveValue(p,q,a.i,a.j)*0.86+combo+bonus-tax;
    }
    case 'slimeFreeze': return (y.ready?1.3:0.45)+(adjacent[a.i].some(j=>canMove(q,a.i,j))?0.68:0)-tax;
    case 'poisonGrave': return (y.poison?0.3:y.hp===1?2.8:1.45)-tax;
    case 'banditResource':
      if(a.mode==='strip') return 1.58+(q.hand.length===4?0.25:0)-tax+caravan;
      return 1.4+(p.hand.length<4?0.63:0)-(card(a.from).type==='unit'?0.42:0)-(p.deck.length<=2?2:0)-tax+caravan;
    case 'millWounded': return (q.deck.length<=2?6:q.deck.length<=5?3.0:1.35)+(c.woundHit?hitValue(p,q,a.i,c.woundHit):0)-tax+caravan;
    case 'recycleQuest': return a.mode==='recycle'?(p.deck.length===0?10:p.deck.length===1?2.35:0.59)-tax:1.7-tax;
    case 'draw1': case 'draw2': return (e === 'draw2' ? 1.92 : 1.16)+(p.hand.length<4?0.63:0)+(effect(p.quest)==='drawQuest'?0.47:0)-(p.round===7?0.62:0)-tax+caravan;
    case 'scholarStudy': return (scholarDraw(p,c)===2?1.92:1.16)+(p.hand.length<4?0.63:0)-(p.round===7?0.62:0)-tax;
    case 'quest2': {
      if(a.mode==='archive') return (p.deck.length<=2?6:p.deck.length<=4?4:2.2)-tax;
      const millThreat=c.archiveCount&&(card(q.leader)?.ability==='glowCover'||effect(q.field)==='millTower'||p.events.millTaken);
      const reserve=millThreat&&p.round<7?2.5:0;
      return (effect(p.quest)==='drawQuest'?1.31:2.24)-tax-reserve;
    }
    case 'recall2': return (!p.board.every(Boolean)&&p.hand.filter(id=>card(id).type==='unit').length<=1?2.82:1.46)+card(a.from).atk*0.11-tax;
    case 'heal3': return Math.min(3,maxHp(x)-x.hp)*(y?0.88:0.48)-tax;
    case 'buff2': case 'buff3': {
      const atk = attackPower(p,q,a.i);
      return (y && x.ready ? (atk<y.hp&&atk+(e==='buff2'?2:3)>=y.hp ? 3.88 : 1.16) : 0.32)-tax;
    }
    case 'rallyAttack': {
      const before=attackValue(p,q,a.i);
      const bonus=c.rallyPower??1;
      x.buff+=bonus;
      const after=attackValue(p,q,a.i);
      x.buff-=bonus;
      return after+(after>=before+1 ? 0.15 : -0.75)-tax;
    }
    case 'glowCover': case 'hunterCover': case 'forgeCover':
      return (!x.shield&&y ? 0.92:0.27)
        +(y&&x.ready&&attackPower(p,q,a.i)<y.hp&&attackPower(p,q,a.i)+(c.coverPower??1)>=y.hp?2.20:0.15)-tax;
    case 'shield2': case 'attachedShield': return (!x.shield&&y && attackPower(q,p,a.i)>=x.hp && attackPower(q,p,a.i)<x.hp+2 ? 2.48 : 0.60)-tax;
    case 'discount': return 0.52-tax;
  }
  return -2;
}
function choose(p,q,random,style,follow,featured=null,noise=0.50) {
  let move = null, best = follow ? 0.37 : -Infinity;
  for(const a of legal(p,q,follow)) {
    const reserve=r5&&a.kind!=='pass'&&a.cost>0&&p.mana-a.cost<1&&p.hand.some(id=>card(id).type==='reaction')&&
      p.board.some((x,i)=>x&&q.board[i]&&x.hp<=attackPower(q,p,i))?0.48:0;
    const score = value(p,q,a,style) + (random()-0.5)*noise + (featured&&a.id===featured?7:0)-reserve;
    if(score > best) { move = a; best = score; }
  }
  return move;
}
function verify(p) {
  assert.ok(p.mana >= 0 && p.hand.length <= 8);
  const board = p.board.reduce((n,x)=>n+(x?1+gear(x).length:0),0);
  assert.equal(p.deck.length+p.hand.length+p.grave.length+p.exile.length+board+Number(Boolean(p.field))+Number(Boolean(p.quest)),20);
  for(const x of p.board) if(x) assert.ok(x.hp>0 && x.hp<=maxHp(x));
}
function endEffects(own,opp,reactionHooks=null) {
  for(const i of lanes) {
    if(effect(own.board[i])==='endHeal') restore(own,opp,injuredAt(own,adjacent[i]),card(own.board[i].id).endHealAmount??1);
    if(field(own,i)==='endFieldHeal' && opp.board[i]) restore(own,opp,i,1);
    if(extended) {
      afterUnit(own,opp,own.board[i],i,'end',reactionHooks?{owner:own,reacted:false,...reactionHooks}:null);
      if(own.field?.lane===i) invokeSpec(own,opp,own.field.id,'end',{...scope(own,i),field:true},
        reactionHooks?{owner:own,reacted:false,...reactionHooks}:null);
      if(own.field?.lane===i&&field(own,i)==='millTower'&&glowUnit(own.board[i])&&!opp.board[i])
        mill(own,opp,own.field.id,card(own.field.id).millAmount??2);
    }
  }
}
function tickPoison(p,q) {
  let hit=false;
  for(const [owner,other] of [[p,q],[q,p]]) for(const x of owner.board) if(x?.poison) {
    hit=true;
    x.hp--;
    x.poison--;
    count(other,'poisonTicks');
    if(x.hp<=0) count(other,'poisonKills');
  }
  if(hit) deaths(p,q);
}
function deckOut(p) {
  if(p.every(x=>x.deck.length)) return null;
  return p[0].deck.length?0:p[1].deck.length?1:-1;
}
function fullTurnMatch(state,decisions,start,styles,observe,featured,controls) {
  const {p}=state;
  if(controls?.discardChoice) for(const [side,own] of p.entries())
    own.chooseDiscard=hand=>controls.discardChoice(side,hand);
  if(controls?.allyChoice) for(const [side,own] of p.entries())
    own.chooseAlly=(lanes,id)=>controls.allyChoice(side,lanes,id);
  const reactionChoice=controls?.reactionChoice?
    (owner,view)=>controls.reactionChoice(p.indexOf(owner),view):undefined;
  const onReaction=observe?
    (owner,view,choice)=>observe({type:'reaction',side:p.indexOf(owner),round:state.round,...view,choice}):undefined;
  for(let round=1;round<=7;round++) {
    state.round=round;
    const first=(start+round-1)%2;
    for(const own of p) {
      own.round=round;
      Object.assign(own,{ninjaUsedRound:false,milledRound:0,discardedRound:false});
      for(const x of own.board) if(x) Object.assign(x,{shield:0,buff:0,used:new Set()});
    }
    for(const side of [first,1-first]) {
      const own=p[side],opp=p[1-side], random=decisions[side];
      if(round>1&&!own.deck.length)
        return {...state,winner:opp.deck.length?1-side:-1,reason:'deck_out'};
      own.mana=manaCurve[round-1]+(side===first?r5Rules.firstSeatMana:0);
      if(round===1&&side===first) own.mana+=r5Rules.openingManaBonus;
      own.discount=0;
      for(const x of own.board) if(x) Object.assign(x,{ready:true,attacked:false,moved:false});
      const drawCount=round>1?Math.max(1,3-own.hand.length):0;
      const drawn=Math.min(drawCount,own.deck.length);
      if(drawn>1) own.events.refillDraw=(own.events.refillDraw??0)+drawn-1;
      draw(own,opp,drawCount,false);
      observe?.({type:'turnStart',round,side,mana:own.mana,drawn,hand:own.hand.length});
      let steps=0;
      for(;;) {
        assert.ok(steps<80,'Turn action cap');
        const decide=(follow=null)=>{
          if(!controls?.actionChoice)return choose(own,opp,random,styles[side],follow,side===0?featured:null);
          const options=legal(own,opp,follow);
          const index=controls.actionChoice(side,{round,mana:own.mana,follow,options:structuredClone(options)});
          if(index===BOT)return choose(own,opp,random,styles[side],follow,side===0?featured:null); // app
          if(index&&typeof index==='object'&&index.noise!=null)return choose(own,opp,random,styles[side],follow,side===0?featured:null,index.noise); // app: bot level
          if(index==null&&follow)return null;
          assert.ok(Number.isInteger(index)&&index>=0&&index<options.length,'Invalid main action choice');
          return options[index];
        };
        const a=decide();
        if(a.kind==='pass') break;
        const ctx={owner:own,reacted:false,reactionChoice,onReaction};
        let action=a;
        for(let chain=0;chain<3&&action;chain++) {
          steps++;
          observe?.({type:'action',round,side,step:chain,action});
          const next=enact(own,opp,action,ctx);
          if(chain===1) count(own,'chain2');
          if(chain===2) count(own,'triple');
          action=next&&chain<2?decide(next):null;
        }
      }
      own.discount=0;
      own.events.actions=(own.events.actions??0)+steps;
      count(own,'turns');
      if(steps>=2) count(own,'multiActionTurns');
      observe?.({type:'turnEnd',round,side,steps,mana:own.mana});
      verify(own);verify(opp);
    }
    tickPoison(p[0],p[1]);
    for(const side of [first,1-first]) endEffects(p[side],p[1-side],{reactionChoice,onReaction});
    for(const side of [first,1-first]) if(p[side].board[1]&&!p[1-side].board[1]) questStep(p[side],p[1-side],'centerQuest');
    const points=round>1?[standing(p[0],p[1]),standing(p[1],p[0])]:[0,0];
    for(const side of [0,1]) p[side].score+=points[side];
    observe?.({type:'round',round,score:p.map(side=>side.score),points});
    if(round===7||(Math.max(p[0].score,p[1].score)>=6&&p[0].score!==p[1].score))
      return {...state,winner:p[0].score===p[1].score?-1:p[0].score>p[1].score?0:1,reason:'points'};
    if(round>=4&&r5Rules.comeback) for(const side of [0,1]) if(points[1-side]&&p[side].deck.length&&
      (!r5Rules.comebackBehindOnly||p[side].score<p[1-side].score)) {
      draw(p[side],p[1-side],1,false);
      count(p[side],'comebackDraw');
      observe?.({type:'comebackDraw',round,side});
    }
    for(const own of p) verify(own);
  }
}
export function match(a,b,seed,start,styles=[0,0],observe=null,featured=null,controls=null) {
  const p = [player(a,rng(seed^0x357215),featured,controls?.mulligan?.[0]),player(b,rng(seed^0x1bc0197),null,controls?.mulligan?.[1])];
  const decisions = [rng(seed^0x6ad51c0),rng(seed^0xbb32e43)];
  const state = {p,round:0,winner:-1};
  controls?.onState?.(state); // app: the stepper keeps a handle on the live state
  if(r5) {
    observe?.({type:'setup',start,hands:p.map(side=>[...side.hand]),mulligans:p.map(side=>side.events.mulligan)});
    return fullTurnMatch(state,decisions,start,styles,observe,featured,controls);
  }
  for(let round=1;round<=7;round++) {
    state.round = round;
    if(r4&&round>1) {
      const result=deckOut(p);
      if(result!==null) return {...state,winner:result,reason:'deck_out'};
    }
    for(const side of [0,1]) {
      const own=p[side], opp=p[1-side];
      own.round=round; own.mana=manaCurve[round-1]; own.discount=0;
      if(r4) Object.assign(own,{ninjaUsedRound:false,milledRound:0,discardedRound:false});
      for(const x of own.board) if(x) Object.assign(x,{ready:true,shield:0,buff:0,used:new Set()});
      if(round>1) draw(own,opp,1,false);
    }
    let side=(start+round-1)%2, passes=0, actions=0;
    while(passes<2) {
      assert.ok(++actions <= 110, 'Round action cap');
      const own=p[side], opp=p[1-side], random=decisions[side], style=styles[side];
      let a0=choose(own,opp,random,style,null,side===0?featured:null);
      passes=a0.kind==='pass' ? passes+1 : 0;
      const ctx={owner:own,reacted:false};
      for(let step=0;step<3 && a0;step++) {
        if(observe && a0.kind!=='pass') observe({type:'action',round,side,step,action:a0});
        const next=enact(own,opp,a0,ctx);
        if(step===1) count(own,'chain2');
        if(step===2) count(own,'triple');
        a0=next&&step<2 ? choose(own,opp,random,style,next,side===0?featured:null) : null;
      }
      side=1-side;
    }
    if(r4) tickPoison(p[0],p[1]);
    if(extended) for(const side of [0,1]) endEffects(p[side],p[1-side]);
    if(extended) for(const side of [0,1]) if(p[side].board[1]&&!p[1-side].board[1])
      questStep(p[side],p[1-side],'centerQuest');
    for(const side of [0,1]) {
      const own=p[side], opp=p[1-side];
      if(!extended) endEffects(own,opp);
      if(round>1) own.score+=standing(own,opp);
      verify(own);
    }
    if(observe) observe({type:'round',round,score:p.map(side=>side.score)});
    if(round===7 || (Math.max(p[0].score,p[1].score)>=6 && p[0].score!==p[1].score)) {
      state.winner=p[0].score===p[1].score?-1:p[0].score>p[1].score?0:1;
      if(r4) state.reason='points';
      return state;
    }
  }
}

export const scenarioTools={player,rng,enter,legal,enact,attackPower,maxHp,move,endEffects,tickPoison,deckOut,draw,deaths,hurt};

// app: exports used by the stepper (play.js) and the screen
export {lanes, adjacent, manaCurve, staticSpecs, activeSpec, hasTribe, card, maxHp, injured, gear, rng, shuffle, player, legal, enact, value, choose,
  attackPower, standing, draw, endEffects, questStep, verify, actualCost, canAttach, projectedHit};
