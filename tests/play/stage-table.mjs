import { createServer } from 'vite'; import { run } from './bots.mjs'
const S=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'}); const {PLAY:P,gradeRun}=await S.ssrLoadModule('/src/lib/play/index.js'), T=await S.ssrLoadModule('/src/lib/play/stages.js')
const ids=(process.argv[2]||'ride,delve,brawl,fort,blade,pot,fling').split(','), N=+(process.argv[3]||16)
const kits={bare:{}, mid:{pow:.2,life:1,first:1}, full:{pow:.5,life:3,first:1,offer:1}}
for(const id of ids) for(const [kn,kit] of Object.entries(kits)) for(const sk of [.5,.9]) { const o=[]; for(const m of T.LANDS){ const st=T.stageOf(id,m); let w=0,mi=0,a=0,t=0; for(let i=0;i<N;i++){ const o={...st.opt,kit}; if(id==='brawl'&&kn!=='bare') o.kit={...kit,wpn:{k:'sword',el:'fire'}}; const s=run(id,P,`${m}${i}`,o,sk); const g=gradeRun(id,s); w+=!!s.won; mi+=st.mission.done(s); a+=!!s.won&&g.q>=.78; t+=s.t } o.push(`${Math.round(w/N*100)}/${Math.round(a/N*100)}/${Math.round(mi/N*100)}·${Math.round(t/N)}s`) } console.log(id.padEnd(6),kn.padEnd(5),sk,o.join('  ')) }
await S.close()
