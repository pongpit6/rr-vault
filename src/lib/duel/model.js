// Crystal Duel rules + reference bot — R3 Final.
// Ported 1:1 from Work's balance model (cd814-balance-model.mjs) so our matches,
// RNG draws and bot choices replay the reference traces exactly. Do not reorder
// option generation, RNG calls or scoring: tests/check-duel.mjs replays Work's traces.
import DATA from './model-data.json';

const assert = (ok, msg) => { if(!ok) throw new Error('duel: '+(msg??'assert')); };
assert.ok = assert;
assert.equal = (a,b,msg) => assert(a===b, msg??(a+' !== '+b));
assert.fail = (msg) => assert(false, msg);
assert.deepEqual = (a,b,msg) => assert(JSON.stringify(a)===JSON.stringify(b), msg??'deepEqual');
const cards = DATA.cards;
export const LINEUP = DATA.lineup;
export const REVISION = DATA.revision;
const lanes = [0,1,2];
const adjacent = [[1],[0,2],[1]];
const manaCurve = [3,4,5,6,7,7,7];
let activeCards=cards;
let extended=true;
const card = id => activeCards[id];
export const useCards = (cardPool,{full=false}={}) => { activeCards=cardPool; extended=full; };
const effect = x => card(x?.id)?.ability;
const item = x => card(x?.item)?.ability;
const maxHp = x => card(x.id).hp + (item(x) === 'hp2' ? 2 : 0) + (card(x.item)?.petHp??0) + (x.extraHp??0);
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
function player(deck, random,featured=null) {
  const p = {deck:shuffle(deck.list,random),leader:deck.leader,leaderUsed:false,hand:[],grave:[],exile:[],
    board:[null,null,null],field:null,quest:null,mana:0,discount:0,score:0,events:{},round:1};
  if(featured&&p.deck.includes(featured)) {
    const index=p.deck.indexOf(featured);
    [p.deck[0],p.deck[index]]=[p.deck[index],p.deck[0]];
  }
  p.hand = p.deck.splice(0,5);
  if(extended) for(const id of p.hand) count(p,'seen:'+id);
  const lowUnits = p.hand.filter(id => card(id).type === 'unit' && card(id).cost <= 2).length;
  const returned = p.hand.filter(id => id!==featured&&(card(id).cost >= 4 || (lowUnits === 0 && card(id).type !== 'unit'))).slice(0,3);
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
  for(const id of [x.id,x.item]) {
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
  const sources=[x.id,x.item,p.field?.lane===i?p.field.id:null];
  return sources.filter(id=>{
    const s=activeSpec(id);
    return s?.event==='static'&&s.op===operation&&condition(p,q,s,scope(p,i,x),x);
  });
}
function attackPower(p,q,i) {
  const x = p.board[i], e = effect(x);
  return card(x.id).atk + x.buff + (item(x) === 'power2' ? 2 : 0) +
    Number(e === 'middlePower' && i === 1) +
    (e==='armorCenter'&&i===1 ? card(x.id).centerGuardPower??0 : 0) +
    Number(e === 'pack' && p.board.some(y => y && y !== x && card(y.id).family === card(x.id).family)) +
    (q.board[i] ? ({contested1:1,contested2:2}[field(p,i)] ?? 0) : 0) +
    Number(Boolean(q.board[i]) && field(p,i)==='forgeGym' && card(x.item)?.category==='อุปกรณ์')*2 +
    (e==='petGuard'&&card(x.item)?.category==='สัตว์เลี้ยง' ? card(x.id).petPower??0 : 0) +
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
  if(normal) x.ready = false;
  if(effect(x) === 'moveHeal' && once(x,'moveHeal')) restore(p,q,j,1,ctx);
  if(['moveBuff','bunnyTrail'].includes(item(x)) && once(x,'moveBuff')) x.buff++;
  if(item(x) === 'moveReady' && once(x,'moveReady')) x.ready = true;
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
    return;
  }
  if(!active || (kind !== 'any' && effect(active) !== kind)) return;
  active.progress += n;
  if(active.progress < 2) return;
  p.quest = null;
  p.grave.push(active.id);
  count(p,'questDone');
  count(p,'quest:'+active.id);
  if(effect(active) === 'deployQuest') draw(p,q,1);
  if(effect(active) === 'killQuest') draw(p,q,2);
  if(effect(active) === 'drawQuest') {
    const target = p.board[allyAt(p,q,lanes)];
    if(target) target.shield = Math.max(target.shield,2);
  }
}
function draw(p,q,n,ability=true,ctx=null) {
  let drew = false;
  while(n-- && p.deck.length) {
    const id = p.deck.shift();
    if(extended) count(p,'seen:'+id);
    if(p.hand.length < 8) p.hand.push(id);
    else p.grave.push(id);
    drew = true;
  }
  if(ability && drew) questStep(p,q,'drawQuest',1,ctx);
}
function projectedHit(p,i,n,combat,enemy=null) {
  const x = p.board[i];
  const armored=effect(x)==='armor'||item(x)==='armor'||(effect(x)==='armorCenter'&&i===1)||
    (effect(x)==='petGuard'&&card(x.item)?.category==='สัตว์เลี้ยง');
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
  // p.autoReact===false is the human player's "hold my reaction cards" switch (undefined for bots, so sims are unchanged)
  if(ctx.owner !== p && !ctx.reacted && damage >= x.hp && p.autoReact !== false) {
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
      if(x.item) own.grave.push(x.item);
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
      const ally = p.board[allyAt(p,q,adjacent[i])];
      if(ally) ally.buff++;
      break;
    }
    case 'healNeighbor': restore(p,q,injuredAt(p,adjacent[i]),1,ctx); break;
    case 'healEntry': restore(p,q,injuredAt(p,lanes),2,ctx); break;
    case 'drawEntry': draw(p,q,1); break;
    case 'centerShieldEntry': {
      const ally = p.board[allyAt(p,q,adjacent[i])];
      if(i === 1 && ally) ally.shield = Math.max(ally.shield,2);
      break;
    }
    case 'graveShieldEntry': if(p.grave.filter(id => card(id).type === 'unit').length >= 2) x.shield = card(id).graveShield??1; break;
    case 'selfShieldEntry': x.shield = 1; break;
    case 'discount': p.discount++; break;
    case 'questEntry': questStep(p,q,'any'); break;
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
  const previousHp=b.hp;
  hurt(q,i,atk,true,ctx,p);
  const wounded=b.hp<previousHp;
  hurt(p,i,counter,true,ctx,q);
  deaths(p,q,null,ctx);
  if(q.board[i]===b&&item(b)==='guardItem'&&once(b,'guardItem')) restore(q,p,i,card(b.item).healAfter??2,ctx);
  if(q.board[i]===b) afterUnit(q,p,b,i,'counter',ctx);
  count(p,'attacks');
  if(p.board[i] !== a) return;
  if(e === 'freezeAttack' && q.board[i] && once(a,'freezeAttack')) q.board[i].freeze = p.round + 1;
  if(e === 'freezeThisRound' && q.board[i] && once(a,'freezeAttack')) q.board[i].freeze = p.round;
  if(item(a) === 'attackPing' && q.board[i] && once(a,'attackPing')) {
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
  if(item(a) === 'splash' && once(a,'itemSplash')) splash();
  if(p.board[i]!==a) return;
  if(q.board[i]!==b) afterUnit(p,q,a,i,'kill',ctx);
  if(p.board[i]===a) afterUnit(p,q,a,i,'attack',ctx);
  if(q.board[i] !== b && e === 'killShield' && once(a,'killShield')) a.shield = Math.max(a.shield,1);
  if(((q.board[i]!==b&&e==='ninja')||(wounded&&e==='ninjaDamage'))&&once(a,'ninja')) return {kind:'spell'};
}

const graveTargets = (p,max) => [...new Set(p.grave.filter(id => card(id).type === 'unit' && card(id).cost <= max))];
const discounted = (p,c) => c.type !== 'leader' && c.cost > 0 && p.discount > 0;
const actualCost=(p,c)=>discounted(p,c)?Math.max(1,c.cost-p.discount):c.cost;
function scholarDraw(p,c) {
  const count=(c.scholarMinMana?p.events.highManaSpells:p.events.normalSpells)??0;
  if(count<(c.scholarMinPlays??0)) return 0;
  return count>=(c.spellsForBonus??2)?2:1;
}
function legal(p,q,follow=null) {
  if(follow?.kind === 'attack') return p.board[follow.lane]?.ready && q.board[follow.lane] ?
    [{kind:'attack',i:follow.lane,cost:0}] : [];
  const out = follow ? [] : [{kind:'pass',cost:0}];
  const put = (id) => {
    const c = card(id), e = c.ability;
    const cost = actualCost(p,c);
    if(cost > p.mana || c.type === 'reaction' || (follow && (c.type !== 'spell' || c.cost !== 1))) return;
    const add = (i=null,j=null,from=null) => out.push({kind:'card',id,i,j,from,cost});
    if(c.type === 'unit') return lanes.filter(i => !p.board[i]).forEach(i => add(i));
    if(c.type === 'item') {
      for(const i of lanes) if(p.board[i]&&!p.board[i].item) {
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
      case 'quest2': if(p.quest) add(); break;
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
  for(const i of lanes) if(p.board[i]?.ready) {
    if(q.board[i]) out.push({kind:'attack',i,cost:0});
    const cost = effect(p.board[i]) === 'freeMove'||staticSpecs(p,q,p.board[i],i,'freeMove').length ? 0 : 1;
    if(cost <= p.mana) for(const j of adjacent[i]) if(canMove(p,i,j)) out.push({kind:'move',i,j,cost});
  }
  return out;
}
const damageFor = (e,target) => ({hit2:2,hit3:3,hit4:4,meteorBanish:4,hitTribe:1,hawk:injured(target)?2:1,hawkDragon:injured(target)?3:2}[e]);
function enact(p,q,a,ctx) {
  p.mana -= a.cost;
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
  if(c.type === 'unit') return enter(p,q,c.id,a.i,ctx);
  if(c.type === 'item') {
    x.item = c.id;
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
    case 'discount': p.discount++; break;
    case 'quest2': questStep(p,q,'any',2); break;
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
    (dmg>0&&effect(x)==='ninjaDamage'&&p.hand.some(id=>card(id).type==='spell'&&card(id).cost===1)))) v += 0.74;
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
  return v + (j === 1 ? 0.16 : 0);
}
function value(p,q,a,style) {
  const x = p.board[a.i], y = q.board[a.i], weight = scale(p,q);
  const tax = a.cost*(p.round < 3 ? 0.32 : 0.27);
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
    case 'draw1': case 'draw2': return (e === 'draw2' ? 1.92 : 1.16)+(p.hand.length<4?0.63:0)+(effect(p.quest)==='drawQuest'?0.47:0)-(p.round===7?0.62:0)-tax+caravan;
    case 'scholarStudy': return (scholarDraw(p,c)===2?1.92:1.16)+(p.hand.length<4?0.63:0)-(p.round===7?0.62:0)-tax;
    case 'quest2': return (effect(p.quest) === 'drawQuest' ? 1.31 : 2.24)-tax;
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
function choose(p,q,random,style,follow,featured=null) {
  let move = null, best = follow ? 0.37 : -Infinity;
  for(const a of legal(p,q,follow)) {
    const score = value(p,q,a,style) + (random()-0.5)*0.50 + (featured&&a.id===featured?7:0);
    if(score > best) { move = a; best = score; }
  }
  return move;
}
function verify(p) {
  assert.ok(p.mana >= 0 && p.hand.length <= 8);
  const board = p.board.reduce((n,x)=>n+(x?(x.item?2:1):0),0);
  assert.equal(p.deck.length+p.hand.length+p.grave.length+p.exile.length+board+Number(Boolean(p.field))+Number(Boolean(p.quest)),20);
  for(const x of p.board) if(x) assert.ok(x.hp>0 && x.hp<=maxHp(x));
}
function endEffects(own,opp) {
  for(const i of lanes) {
    if(effect(own.board[i])==='endHeal') restore(own,opp,injuredAt(own,adjacent[i]),card(own.board[i].id).endHealAmount??1);
    if(field(own,i)==='endFieldHeal' && opp.board[i]) restore(own,opp,i,1);
    if(extended) {
      afterUnit(own,opp,own.board[i],i,'end',null);
      if(own.field?.lane===i) invokeSpec(own,opp,own.field.id,'end',{...scope(own,i),field:true},null);
    }
  }
}
export function match(a,b,seed,start,styles=[0,0],observe=null,featured=null) {
  const p = [player(a,rng(seed^0x357215),featured),player(b,rng(seed^0x1bc0197))];
  const decisions = [rng(seed^0x6ad51c0),rng(seed^0xbb32e43)];
  const state = {p,round:0,winner:-1};
  for(let round=1;round<=7;round++) {
    state.round = round;
    for(const side of [0,1]) {
      const own=p[side], opp=p[1-side];
      own.round=round; own.mana=manaCurve[round-1]; own.discount=0;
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
        if(step===2) count(own,'triple');
        a0=next&&step<2 ? choose(own,opp,random,style,next,side===0?featured:null) : null;
      }
      side=1-side;
    }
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
      return state;
    }
  }
}


// --- Work's per-card probes and R3 change checks (used by tests/check-duel.mjs; tree-shaken from the app) ---
function legacyProbe(c,p,q,a,before,ctx) {
  const i=a.i,x=p.board[i],y=q.board[i],e=c.ability, near=adjacent[i]?.[0];
  switch(e) {
    case 'plain': return Boolean(x&&x.hp===c.hp);
    case 'questEntry': return p.quest?.progress===1;
    case 'quest2': return !p.quest&&p.events['quest:core_story_1']===1;
    case 'draw1': case 'drawEntry': return p.deck.length===before.deck-1;
    case 'scholarStudy': return p.deck.length===before.deck-scholarDraw(p,c);
    case 'draw2': return p.deck.length===before.deck-2;
    case 'discount': return p.discount===1;
    case 'buffEntry': return p.board.some(z=>z&&z.buff>0);
    case 'buff3': return x.buff===3;
    case 'selfShieldEntry': case 'graveShieldEntry': return x.shield===(c.graveShield??1);
    case 'centerShieldEntry': return p.board.some(z=>z&&z!==x&&z.shield===2);
    case 'healNeighbor': case 'healEntry': return p.board.some((z,j)=>z&&z!==x&&z.hp>before.hp[j]);
    case 'heal3': return x.hp===Math.min(maxHp(x),before.hp[i]+3);
    case 'hp2': return x.hp===before.hp[i]+2&&maxHp(x)===card(x.id).hp+2;
    case 'pingEntry': case 'hitTribe': return y.hp===before.enemyHp[i]-1;
    case 'hit2': return y.hp===before.enemyHp[i]-2;
    case 'hit3': return y.hp===before.enemyHp[i]-3;
    case 'hitAll': return q.board.every((z,j)=>z&&z.hp===before.enemyHp[j]-1);
    case 'hawk': return y.hp===before.enemyHp[i]-(before.enemyHp[i]<maxHp(y)?2:1);
    case 'hawkDragon': return y.hp===before.enemyHp[i]-(before.enemyHp[i]<maxHp(y)?3:2);
    case 'meteorBanish': return !y&&q.exile.includes(before.enemyId[i]);
    case 'forgeCover': case 'hunterCover': case 'glowCover': return x.buff===(c.coverPower??1)&&x.shield===2;
    case 'recall2': return p.hand.includes(a.from)&&p.grave.length===before.grave-(c.type==='leader'?1:0);
    case 'reviveCenter': return x?.id===a.from&&!x.ready&&x.hp===maxHp(x);
    case 'move': return c.type==='field'?p.board[i]===before.units[a.j]&&a.j!==null:p.board[a.j]===before.units[i];
    case 'nomadMove': return p.board[a.j]===before.units[i]&&p.board[a.j].shield===(c.nomadShield??1)&&
      p.board[a.j].buff===(c.nomadPower??0);
    case 'trail': case 'rangerMove': return p.board[a.j]===before.units[i]&&before.follow?.kind==='attack';
    case 'bunnyTrail': return p.board[a.j]===before.units[i]&&p.board[a.j].buff===1&&before.follow?.kind==='attack';
    case 'rallyAttack': return x.buff===(c.rallyPower??1)&&before.follow?.kind==='attack';
    case 'forgeGym': case 'power2': return attackPower(p,q,i)===before.atk[i]+2;
    case 'middlePower': return attackPower(p,q,i)===c.atk+1;
    case 'freeMove':
      x.ready=true; p.board[near]=null;
      return legal(p,q).some(z=>z.kind==='move'&&z.i===i&&z.j===near&&z.cost===0);
    case 'armor': case 'armorCenter': return projectedHit(p,i,4,true,q)===3&&
      (e!=='armorCenter'||attackPower(p,q,i)===c.atk+(c.centerGuardPower??0));
    case 'petGuard':
      x.item='pet_fox_1';
      return projectedHit(p,i,4,true,q)===3&&attackPower(p,q,i)===c.atk+(c.petPower??0);
    case 'pack': return attackPower(p,q,i)===c.atk+1;
    case 'moveHeal': case 'moveReady': {
      if(c.petHp) assert.equal(x.hp,before.hp[i]+c.petHp);
      p.board[near]=null; x.hp=Math.min(x.hp,maxHp(x)-1);
      const hp=x.hp;
      move(p,i,near,true,q,ctx);
      return e==='moveHeal'?x.hp===hp+1:x.ready;
    }
    case 'endHeal':
      endEffects(p,q);
      return p.board.some((z,j)=>z&&z!==x&&z.hp===Math.min(maxHp(z),before.hp[j]+(c.endHealAmount??1))&&z.hp>before.hp[j]);
    case 'deathDraw':
      hurt(p,i,20,false,{owner:q,reacted:false},q);
      deaths(q,p,null,{owner:q,reacted:false});
      return !p.board[i]&&p.deck.length===before.deck-1;
    case 'guardItem': {
      const initial=x.hp;
      assert.equal(x.shield,2);
      y.ready=true;y.buff+=2-attackPower(q,p,i);
      attack(q,p,i,{owner:q,reacted:false});
      return x.hp===initial+1&&x.shield===0;
    }
    case 'caravanTrader': {
      p.hand.push('mat_ink');
      const use=legal(p,q).find(z=>z.id==='mat_ink');
      assert.ok(use);
      enact(p,q,use,ctx);
      return x.buff===1&&x.shield===(c.tradeShield??1);
    }
    case 'ninjaDamage': case 'freezeThisRound': case 'freezeAttack': case 'killShield':
    case 'web': case 'splash': case 'outerSplash': {
      x.ready=true;
      const hp=x.hp, expected=Math.max(0,attackPower(q,p,i)-1);
      if(e==='killShield') y.hp=1;
      if(e==='freezeAttack'||e==='freezeThisRound'||e==='ninjaDamage') x.shield=2;
      const sideHp=q.board[near].hp;
      const following=attack(p,q,i,ctx);
      if(e==='killShield') return x.shield===1&&!q.board[i];
      if(e==='ninjaDamage') return following?.kind==='spell';
      if(e==='freezeAttack'||e==='freezeThisRound') return y.freeze===p.round+Number(e==='freezeAttack');
      if(e==='web') return x.hp===hp-expected;
      return q.board[near].hp===sideHp-1;
    }
    default: assert.fail(c.id+' unsupported R2 fixture '+e);
  }
}

export function probeCatalogCard(id,compiled,host,foe) {
  const c=card(id), s=c.spec??compiled;
  const p=player(host,rng(117)), q=player(foe,rng(259));
  const ctx={owner:p,reacted:false};
  p.mana=7;
  q.mana=7;
  p.round=q.round=3;
  p.score=0;
  q.score=2;
  p.grave=c.recallTribe?['rabbit','skeleton']:['rabbit','boar'];
  p.field={id:'map_forest',lane:1};
  p.quest=s?.op==='questStep'||c.ability==='questEntry'?{id:'core_story_1',progress:0}:null;
  p.hand=c.type==='leader'?['tree_meteor']:[id,'tree_meteor'];
  q.hand=[];
  if(c.type==='leader') p.leader=id;
  const typed=(k)=>s?.conditions?.find(([key])=>key===k)?.[1];
  const has=(k)=>s?.conditions?.some(([key])=>key===k);
  const lane=(c.ability==='outerSplash'||s?.event==='move'&&(has('center')||s.target==='nearAlly')||has('outer')&&s?.event!=='move')?0:1;
  const neighbour=adjacent[lane][0];
  const remaining=lanes.find(i=>i!==lane&&i!==neighbour);
  const place=(own,opp,cardId,i,ready=true)=>{
    // Fixtures describe a board carried over from the previous round.
    enter(own,opp,cardId,i,{owner:own,reacted:false},true);
    own.board[i].ready=ready;
    return own.board[i];
  };
  for(const i of lanes) {
    const a=place(p,q,'iron_golem',i);
    a.hp=4;
    const b=place(q,p,'iron_golem',i);
    b.hp=typed('enemyHp')?Math.max(6,+typed('enemyHp')):6;
    b.buff+=1-attackPower(q,p,i);
  }
  const needed=typed('tribe')??typed('otherTribe')??
    (['hitTribe','hawkDragon','pack'].includes(c.ability)?c.family:null);
  if(needed) {
    const ally=Object.values(activeCards).find(item=>item.type==='unit'&&item.family===needed&&item.id!==id);
    assert.ok(ally,id+' tribe');
    place(p,q,ally.id,remaining);
  }
  if(has('attached')) for(const i of [lane,neighbour]) p.board[i].item='eq_meadow_sword';
  if(s?.op==='ready') p.board[lane].ready=false;

  if(c.type==='reaction') {
    p.hand=[id];
    p.board[lane].hp=2;
    hurt(p,lane,3,false,{owner:q,reacted:false},q);
    assert.ok(p.events['play:'+id]&&p.board[lane].hp>0,id);
    return {played:true,effect:true,scenario:'reaction'};
  }
  if(c.type==='unit'||(c.type==='field'&&(s?.op==='revive'||['reviveCenter','move'].includes(c.ability)))) p.board[lane]=null;
  if(c.type==='item') p.board[lane].item=null;
  if(c.type==='field'&&s?.op==='move') p.board[lane]=null;
  if(c.type==='quest') p.quest=null;
  if(c.ability==='rangerMove') place(p,q,'rabbit',lane);
  if((s?.op==='move'||c.ability==='move')&&c.type!=='field' || ['rangerMove','nomadMove','trail','bunnyTrail'].includes(c.ability)) p.board[neighbour]=null;
  if(c.spec?.event==='active'&&s.op==='move'&&p.board[lane]===null) place(p,q,'boar',lane);
  if(c.ability==='glowCover') place(p,q,'rabbit_glow',lane);
  if(c.ability==='hunterCover') p.board[lane].item='pet_fox_1';
  if(c.ability==='forgeCover') p.board[lane].item='eq_meadow_sword';
  if(c.ability==='quest2') p.quest={id:'core_story_1',progress:0};
  if(c.ability==='forgeGym') p.board[lane].item='eq_meadow_sword';
  if(c.ability==='nomadMove') p.field.lane=neighbour;
  if(c.ability==='meteorBanish') q.board[lane].hp=4;
  if(c.ability==='scholarStudy'&&c.scholarMinPlays) {
    p.events[c.scholarMinMana?'highManaSpells':'normalSpells']=c.spellsForBonus;
  }
  const wantsMove=s?.op==='move'||['move','trail','rangerMove','nomadMove','bunnyTrail'].includes(c.ability);
  const wantsGrave=['recall','revive','recall2','reviveCenter'].includes(s?.op)||['recall2','reviveCenter'].includes(c.ability);
  const actions=legal(p,q).filter(a=>a.id===id);
  assert.ok(actions.length,id+' has no legal fixture play');
  const selected=actions.find(a=>a.i===lane&&(!wantsMove||a.j!==null)&&(!wantsGrave||a.from))
    ?? actions.find(a=>(!wantsMove||a.j!==null)&&(!wantsGrave||a.from))??actions[0];
  const before={units:[...p.board],hp:p.board.map(v=>v?.hp),enemyHp:q.board.map(v=>v?.hp),enemyId:q.board.map(v=>v?.id),
    atk:p.board.map((v,i)=>v?attackPower(p,q,i):null),deck:p.deck.length,grave:p.grave.length};
  before.follow=enact(p,q,selected,ctx);
  if(c.type==='quest') {
    const quest=compiled;
    assert.equal(p.quest.progress,0,id);
    questStep(p,q,'irrelevant');
    assert.equal(p.quest.progress,0,id);
    for(let n=1;n<=quest.n;n++) {
      questStep(p,q,quest.trigger,1,ctx);
      if(n<quest.n) assert.equal(p.quest.progress,n,id);
    }
    assert.ok(!p.quest&&p.events['quest:'+id]===1,id);
    return {played:true,effect:true,scenario:'quest_reward'};
  }
  if(!c.spec) return {played:true,effect:legacyProbe(c,p,q,selected,before,ctx),scenario:'R2_implementation',op:c.ability};

  if(s.event==='static'&&has('attached')&&p.board[lane]&&!p.board[lane].item)
    p.board[lane].item='eq_meadow_sword';
  if(s.op==='heal'&&p.board[lane]) p.board[lane].hp=Math.max(1,Math.min(p.board[lane].hp,maxHp(p.board[lane])-1));

  if(s.event==='attack'||s.event==='kill'||s.event==='counter') {
    p.board[lane].ready=q.board[lane].ready=true;
    if(s.event==='kill') {
      q.board[lane].hp=1;
      q.board[lane].buff=-attackPower(q,p,lane)+q.board[lane].buff;
    }
    else if(s.op==='hit') q.board[lane].hp=7;
    if(s.event==='counter') {
      p.board[lane].hp=4;
      if(s.op==='heal') p.board[lane].hp=3;
      p.board[lane].buff=-1;
      attack(q,p,lane,{owner:q,reacted:false});
    } else {
      if(s.op==='heal') p.board[lane].hp=Math.max(1,Math.min(4,maxHp(p.board[lane])-1));
      if(s.event==='attack'&&s.target==='enemyLane') p.board[lane].buff=-Math.max(0,card(p.board[lane].id).atk-2);
      attack(p,q,lane,ctx);
    }
  } else if(s.event==='move') {
    p.board[neighbour]=null;
    p.board[lane].ready=true;
    move(p,lane,neighbour,true,q,ctx);
  } else if(s.event==='death') {
    hurt(p,lane,20,false,{owner:q,reacted:false},q);
    deaths(q,p,null,{owner:q,reacted:false});
  } else if(s.event==='end') {
    endEffects(p,q);
  } else if(s.event==='static') {
    if(s.op==='armor') hurt(p,lane,3,true,{owner:q,reacted:false},q);
    if(s.op==='buff') {
      p.board[lane].ready=true;
      attack(p,q,lane,ctx);
    }
    if(s.op==='freeMove') {
      p.board[neighbour]=null;
      p.board[lane].ready=true;
      const m=legal(p,q).find(a=>a.kind==='move'&&a.i===lane&&a.j===neighbour&&a.cost===0);
      assert.ok(m,id);
      enact(p,q,m,ctx);
    }
  }
  assert.ok(p.events['play:'+id],id+' not played');
  return {played:true,effect:Boolean(p.events['effect:'+id])||s.op==='plain',
    scenario:s.event,op:s.op,conditions:s.conditions};
}

export function verifyRebalance(profile,decksById) {
  useCards(profile,{full:true});
  const cases=[];
  const d=decksById.spell,o=decksById.fort;
  const scholar=card('skin_scholar');
  if(scholar.ability==='scholarStudy') {
    for(const prior of new Set([0,scholar.spellsForBonus-1,scholar.spellsForBonus])) {
      const p=player(d,rng(9)),q=player(o,rng(27));
      const id=scholar.scholarMinMana?'tree_storm':'tree_hawk';
      p.hand=Array(prior).fill(id);
      p.mana=7;
      enter(q,p,'iron_golem',1,{owner:q,reacted:false},true);
      for(let k=0;k<prior;k++) {
        const a=legal(p,q).find(a=>a.id===id);
        assert.ok(a);
        enact(p,q,a,{owner:p,reacted:false});
      }
      const n=p.deck.length;
      const cast=legal(p,q).find(x=>x.id==='skin_scholar');
      const expected=prior<(scholar.scholarMinPlays??0)?0:prior>=scholar.spellsForBonus?2:1;
      if(expected) {
        assert.ok(cast);
        enact(p,q,cast,{owner:p,reacted:false});
        assert.equal(n-p.deck.length,expected);
        assert.ok(!legal(p,q).some(x=>x.id==='skin_scholar'));
      } else assert.equal(cast,undefined);
    }
    if(scholar.scholarMinMana) {
      const p=player(d,rng(9)),q=player(o,rng(27));
      p.hand=['tree_hawk'];p.mana=7;
      enter(q,p,'iron_golem',1,{owner:q,reacted:false},true);
      enact(p,q,legal(p,q).find(a=>a.id==='tree_hawk'),{owner:p,reacted:false});
      if(scholar.scholarMinPlays) assert.ok(!legal(p,q).some(x=>x.id==='skin_scholar'));
    }
    cases.push('ชุดนักปราชญ์ตรวจจำนวนและค่าพิมพ์ของเวทที่เล่นจริง จ่ายมานาและใช้ได้ครั้งเดียว');
  }
  for(const withUndead of [false,true]) {
    const p=player(decksById.grave,rng(10)),q=player(o,rng(19));
    enter(p,q,'skull_mage_glow',1,{owner:p,reacted:false},true);
    if(withUndead) enter(p,q,'skeleton',0,{owner:p,reacted:false},true);
    const left=p.deck.length;
    hurt(p,1,5,false,{owner:q,reacted:false},q);
    deaths(q,p,null,{owner:q,reacted:false});
    assert.equal(left-p.deck.length,Number(withUndead));
  }
  cases.push('จอมเวทหัวกะโหลกจั่วเมื่อถูกกำจัดเฉพาะเมื่อยังมีอันเดดฝ่ายเดียวกันอีกตัว');
  if(card('skin_dark').recallTribe) {
    const p=player(decksById.grave,rng(11)),q=player(o,rng(19));
    p.mana=4;
    p.hand=[];
    p.grave=['rabbit'];
    assert.ok(!legal(p,q).some(a=>a.id==='skin_dark'));
    p.grave.push('skeleton');
    const options=legal(p,q).filter(a=>a.id==='skin_dark');
    assert.deepEqual(options.map(a=>a.from),['skeleton']);
    enact(p,q,options[0],{owner:p,reacted:false});
    assert.deepEqual(p.hand,['skeleton']);
    assert.deepEqual(p.grave,['rabbit']);
    assert.equal(p.mana,3);
    assert.ok(!legal(p,q).some(a=>a.id==='skin_dark'));
    cases.push('ชุดอัศวินรัตติกาลคืนเฉพาะอันเดดที่เข้าเงื่อนไข จ่าย 1 มานาและใช้ได้ครั้งเดียว');
  }
  if(card('skin_ranger').rangerBeastPower) {
    for(const [id,n] of [['rabbit',card('skin_ranger').rangerBeastPower],['slime_g',0]]) {
      const p=player(decksById.rush,rng(3)),q=player(o,rng(29));
      p.mana=2; p.hand=[];
      enter(p,q,id,0,{owner:p,reacted:false},true);
      enter(q,p,'boar',1,{owner:q,reacted:false},true);
      p.board[0].ready=true;
      const a=legal(p,q).find(z=>z.id==='skin_ranger'&&z.j===1);
      assert.ok(a);
      assert.deepEqual(enact(p,q,a,{owner:p,reacted:false}),{kind:'attack',lane:1});
      assert.equal(p.board[1].buff,n);
    }
    cases.push('ชุดพรานป่าให้โบนัสพลังเฉพาะสัตว์ป่า แต่ยังโยกยูนิตเผ่าอื่นได้');
  }
  for(const id of ['tree_arcane','tree_meteor']) if(card(id).purgeUndead) {
    for(const target of ['lich','iron_golem']) {
      const p=player(d,rng(23)),q=player(o,rng(91));
      p.hand=[id];p.mana=7;q.hand=[];
      enter(q,p,target,1,{owner:q,reacted:false},true);
      const hp=q.board[1].hp;
      const spell=legal(p,q).find(a=>a.id===id&&a.i===1);
      assert.ok(spell);
      enact(p,q,spell,{owner:p,reacted:false});
      const damage=(id==='tree_arcane'?3:4)+(target==='lich'?card(id).purgeUndead:0);
      assert.equal(q.board[1]?.hp??0,Math.max(0,hp-damage));
    }
    cases.push('เวท '+id+' เพิ่มดาเมจเฉพาะเป้าหมายอันเดด');
  }
  useCards(cards,{full:true});
  return cases;
}


export {lanes, adjacent, manaCurve, staticSpecs, activeSpec, hasTribe, card, maxHp, injured, rng, shuffle, player, legal, enact, value, choose,
  attackPower, projectedHit, canMove, standing, endEffects, questStep, actualCost, scale, draw, verify, cards as CARDS};
