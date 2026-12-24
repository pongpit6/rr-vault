// stand-in for the app's store on the try page: only the sound switches
const st = { ui: { sfx: true, music: true, sfxVol: 0.7, musicVol: 0.4 }, setUi: (p) => { st.ui = { ...st.ui, ...p } } }
export const useStore = Object.assign((f) => f(st), { getState: () => st, setState: () => {}, subscribe: () => () => {} })
