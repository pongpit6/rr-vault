/** The short stories of the townsfolk, four for each step. id = language, step, number. Nothing else may be read from here. */
const loaders = import.meta.glob('../../data/stories/*.js')
const got = {}
export async function loadStories(lang) { if (!got[lang]) { const f = loaders[`../../data/stories/${lang}.js`], n = {}; got[lang] = f ? (await f()).default.map((s) => { const no = (n[s.sec] = (n[s.sec] ?? -1) + 1); return { ...s, no, id: `${lang}${s.sec}${no}` } }) : [] } return got[lang] }
