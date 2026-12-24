import { createServer } from 'vite'
const S = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
const T = await S.ssrLoadModule('/src/lib/play/stages.js'), I = await S.ssrLoadModule('/src/lib/play/index.js'), B = await S.ssrLoadModule('/tests/play/bots.mjs')
const [id,N=20]=process.argv.slice(2), G=I.rulesOf(id,true), F=I.rulesOf(id,false)
const P={...I.PLAY,[id]:G}
for (const [nm,sk,kit] of [['low',.4,{}],['mid',.7,{pow:.05}],['good',.92,{}],['full',.92,{pow:.25,life:2,first:1}]]) { const o=[]; for (const m of T.LANDS){ const st=T.stageOf(id,m); let w=0,t=0,mi=0,q=0; for(let i=0;i<N;i++){ const s=B.run(id,P,'s'+i+m,{...st.opt,kit},sk); w+=!!s.won; t+=s.t; mi+=!!st.mission.done(s); q+=I.gradeRun(id,s).q } o.push(`${m.slice(0,6)} ${Math.round(w/N*100)}% m${Math.round(mi/N*100)} q${(q/N).toFixed(2)} ${Math.round(t/N)}s`) } console.log(nm,o.join(' | ')) }
for (const sk of [.4,.7,.92]) { let a=[],t=0; for(let i=0;i<N;i++){ const s=B.run(id,{...I.PLAY,[id]:F},'f'+i,{},sk); a.push(I.gradeFree(id,s).q); t+=s.t } a.sort(); console.log('free',sk,a[N>>2].toFixed(2),a[N>>1].toFixed(2),a[N*3>>2].toFixed(2),Math.round(t/N)+'s') }
await S.close()
