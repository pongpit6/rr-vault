/* 🔊 and 🎵: the same two switches as in Settings, small enough to sit on any game screen */
import { useStore } from '../store'
import { sfxOn, previewSfx } from '../lib/sfx'
import { musicOn } from '../lib/music'
import { PxIcon } from './px'

export function useSound() {
  const ui = useStore((s) => s.ui), setUi = useStore((s) => s.setUi), on = sfxOn(ui), music = musicOn(ui)
  return { on, music, toggle: () => { setUi({ sfx: !on }); if (!on) previewSfx('coin') }, toggleMusic: () => setUi({ music: !music }) }
}
export default function SoundBtns({ className = 'px-chip', size = 18, id = 'snd' }) {
  const s = useSound()
  const Btn = ({ on, name, act, k, a, b }) => (
    <button type="button" className={className} onClick={(e) => { e.stopPropagation(); act() }} aria-pressed={on} title={on ? a : b} aria-label={on ? a : b} data-testid={`${id}-${k}`} data-no-tap>
      <span className="relative inline-grid place-items-center" style={{ width: size, height: size, opacity: on ? 1 : 0.55 }}><PxIcon name={name} size={size} />{!on && <i className="absolute block" style={{ width: size * 1.25, height: 3, background: '#ef4444', transform: 'rotate(-40deg)' }} />}</span>
    </button>)
  return <><Btn on={s.on} name="Volume2" act={s.toggle} k="sfx" a="ปิดเสียง" b="เปิดเสียง" /><Btn on={s.music} name="Music" act={s.toggleMusic} k="music" a="ปิดเพลง" b="เปิดเพลง" /></>
}
