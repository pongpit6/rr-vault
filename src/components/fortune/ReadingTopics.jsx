import { PxIcon } from '../px'
import PixelSummary from '../PixelSummary'
import { signOf, SIGNS } from '../../lib/fortune/daily'

export const TOPIC_ICON = { work: 'Briefcase', money: 'Coins', love: 'ev_peach', health: 'HeartPulse' }
export const TOPIC_COLOR = { work: '#7dd3fc', money: '#fde047', love: '#f9a8d4', health: '#86efac' }
export function Sign({ s, label = true, className = '' }) {
  const x = SIGNS[s]
  return <span className={`ftn-sign ${className}`} style={{ '--c': x.color }}><i aria-hidden="true">{x.mark}</i>{label && x.th}</span>
}
/** the four readings: picture, traffic light, headline, one piece of advice; where it comes from is one tap away */
export default function ReadingTopics({ rows, testid = 'reading-topics' }) {
  return (
    <dl className="ftn-topics" data-testid={testid}>
      {rows.map(({ id, label, headline, advice, reason }) => (
        <div key={id} data-topic={id} style={{ '--t': TOPIC_COLOR[id] }}>
          <dt><PxIcon name={TOPIC_ICON[id]} size={30} /><span className="min-w-0 flex-1"><small>{label}</small><b>{headline}</b></span><Sign s={signOf(headline)} /></dt>
          <dd>{advice}</dd>
          {reason && <dd><details><PixelSummary>ทำไมถึงบอกแบบนี้</PixelSummary><p>{reason}</p></details></dd>}
        </div>
      ))}
    </dl>
  )
}
