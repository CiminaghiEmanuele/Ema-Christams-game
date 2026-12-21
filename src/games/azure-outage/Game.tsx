import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, AlertTriangle, ArrowRight, BookOpen, CircleDollarSign, Gauge, Gift, RadioTower, Server, Shield, Snowflake } from 'lucide-react'
import { usePlayClock } from '../../hooks/usePlayClock'
import type { GameProps } from '../../types/arcade'
import { decisionDelay, emptyOutage, failedOutage, outageDeck, outageLimit, outageResult, outageTurn, resourceNames } from './rules'

const gauges = [Activity, CircleDollarSign, Shield, Gift]

function MapMonitor({ incident }: { incident: number }) {
  const points = [[89, 52], [166, 40], [231, 68], [216, 104], [112, 100], [148, 79]]
  const focus = points[incident % points.length]
  return <div className="monitor-map" aria-hidden="true">
    <span><RadioTower size={14} /> TELEMETRIA DELLA SLITTA</span>
    <svg viewBox="0 0 310 146">
      <defs><pattern id="monitor-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0v18" fill="none" stroke="#5b9abf" strokeOpacity=".28" /></pattern></defs>
      <rect width="310" height="146" rx="10" fill="url(#monitor-grid)" />
      <g fill="#2f6081" stroke="#72a7c6" strokeWidth="1.4">
        <path d="m44 36 14-15 39-5 19 7 12 12-9 10-15 4-9 20-15 6 1 11-11-5-9-18-13-6zM95 83l18 7 12 15-8 12-2 12-12 11-7-15 2-11-9-16zM130 19l15-7 10 6-5 14-13 2z" />
        <path d="m156 39 14-16 28 6 11-11 38 8 24 7 18 13-17 10-18-2-14 13-8 13-12-5-7 10-15-19-11 3-5-11-12 2-13-7zM149 65l20-6 16 13-2 21-12 21-13-13-5-16-10-9zM207 81l21 8 7 12-15 1zM233 110l15-13 19 3 11 15-13 10-26-2z" />
      </g>
      <path d="M87 52Q148 1 166 40Q218 17 231 68Q254 94 216 104Q148 142 112 100Q94 86 148 79Q141 53 89 52" fill="none" stroke="#9ee7ec" strokeOpacity=".7" strokeDasharray="4 5" strokeWidth="2" />
      {points.map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.8" fill="#90f0d5" />)}
      <circle className="map-signal" cx={focus[0]} cy={focus[1]} r="11" fill="none" stroke="#ffb277" strokeWidth="2" />
      <g transform={`translate(${focus[0] + 8} ${focus[1] - 16})`}>
        <path d="M1 11h19q5 0 6-6M3 2h17l-3 7H6z" fill="#ea5e77" stroke="#ffd176" strokeWidth="1.5" />
        <path d="M8 2v-7h8v7m-4-7V2" fill="none" stroke="#a4e7f4" strokeWidth="2" />
      </g>
    </svg>
    <div><Server size={15} /> POLO NORD · RETE OPERATIVA</div>
  </div>
}

export default function Game({ seed, paused, updateHud, react, finish }: GameProps) {
  const deck = useMemo(() => outageDeck(seed), [seed])
  const [state, setState] = useState(emptyOutage)
  const [feedback, setFeedback] = useState(false)
  const { ms, now } = usePlayClock(paused)
  const done = useRef(false)
  const incident = deck[Math.max(0, state.moves.length - Number(feedback))]
  const previous = state.moves.at(-1)
  const seconds = Math.ceil((outageLimit - Math.min(outageLimit, ms)) / 1000)
  const canAdvance = Boolean(previous && ms >= previous.ms + decisionDelay)
  const terminal = failedOutage(state) || state.moves.length === deck.length

  useEffect(() => {
    updateHud({ score: Math.max(0, Math.min(10000, state.score)), seconds, duration: 180, detail: `${state.solved} incidenti risolti` })
  }, [seconds, state.score, state.solved, updateHud])
  useEffect(() => {
    if (paused || ms < outageLimit || done.current) return
    done.current = true
    finish(outageResult(deck, state, terminal ? previous!.ms : outageLimit))
  }, [deck, finish, ms, paused, previous, state, terminal])

  function choose(choice: number) {
    if (paused || feedback || done.current || !incident || now() >= outageLimit) return
    const next = outageTurn(deck, state, { choice, ms: Math.max(350, now()) })
    if (!next) return
    setState(next)
    setFeedback(true)
    react(next.last?.quality === 0 ? next.solved % 3 === 0 ? 'combo' : 'bonus' : 'hit')
  }

  function advance() {
    if (paused || !feedback || !canAdvance || !previous || done.current) return
    if (terminal) {
      done.current = true
      finish(outageResult(deck, state, previous.ms))
    } else setFeedback(false)
  }

  const control = useRef({ choose, advance })
  useEffect(() => { control.current = { choose, advance } })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.repeat || (event.target instanceof HTMLElement && event.target.closest('dialog, input, select'))) return
      if (/^[1-3]$/.test(event.key)) { event.preventDefault(); control.current.choose(Number(event.key) - 1) }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
  return <section className="outage-stage" data-testid="outage-stage" aria-label="Sala di controllo del Polo Nord">
    <header className="outage-banner">
      <span><RadioTower size={17} /> POLO NORD <b>24 DIC · 23:57</b></span>
      <span><Snowflake size={16} /> CENTRO CONTROLLO REGALI</span>
    </header>
    <div className="gauges">
      {state.resources.map((value, i) => {
        const Icon = gauges[i]
        return <div className="gauge" data-health={value >= 60 ? 'ok' : value >= 25 ? 'warn' : 'low'} key={resourceNames[i]}>
          <span><Icon size={16} /> {resourceNames[i]} <b>{value}</b></span>
          <meter min={0} max={100} value={value} aria-label={resourceNames[i]} />
        </div>
      })}
    </div>
    {state.budgetWarning && <p className="outage-warning" role="status"><AlertTriangle size={17} /> Budget a zero: penalità simulate su disponibilità e consegna. I servizi reali non si spengono al superamento di un budget.</p>}
    <div className="control-room">
      <aside className="outage-console">
        <MapMonitor incident={state.moves.length} />
        <div className="server-stack" aria-hidden="true">{[0, 1, 2].map(ii => <div key={ii}><Server size={17} /><i /><i /><i /></div>)}</div>
        <p><Gauge size={15} /> Babbo Natale ha migrato il Polo Nord su Azure. Ora tocca a te rimettere in volo la slitta prima di mezzanotte.</p>
      </aside>
      <article className="incident" aria-label="Incidente corrente">
        {incident && <>
          <p className="eyebrow incident-index">Incidente {Math.min(deck.length, state.moves.length + Number(!feedback))}/{deck.length} · Livello {incident.incident.level} · {incident.incident.area}</p>
          {incident.incident.special && <p className="special"><AlertTriangle size={15} /> {incident.incident.special}</p>}
          <h2>{incident.incident.title}</h2>
          <p className="incident-context">{incident.incident.context}</p>
          {feedback && state.last ? <div className="incident-feedback" data-quality={state.last.quality} aria-live="polite">
            <strong>{state.last.quality === 0 ? 'Incidente risolto!' : state.last.quality === 1 ? 'Misura parziale' : 'Scelta critica'}</strong>
            <p>{incident.incident.explanation}</p>
            <ul>{state.last.delta.map((value, i) => <li key={resourceNames[i]} data-change={Math.sign(value)}>{resourceNames[i]}: <b>{value > 0 ? '+' : ''}{value}</b></li>)}</ul>
            <div className="feedback-actions">
              <a href={incident.incident.url} target="_blank" rel="noreferrer"><BookOpen size={16} /> Microsoft Learn</a>
              <button className="cta" disabled={!canAdvance} onClick={advance}>{terminal ? 'Vedi il risultato' : 'Prossimo incidente'} <ArrowRight size={17} /></button>
            </div>
          </div> : <ol className="incident-choices" aria-label="Azioni possibili">
            {incident.order.map((choice, index) => <li key={index}><button onClick={() => choose(index)}><kbd>{index + 1}</kbd>{incident.incident.choices[choice]}</button></li>)}
          </ol>}
        </>}
      </article>
    </div>
  </section>
}
