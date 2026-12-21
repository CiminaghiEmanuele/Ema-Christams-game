import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, ChevronRight, Compass, Flag, Gift, MountainSnow, Play, Server, Snowflake, Sparkles, Star, Swords, Trees } from 'lucide-react'
import { games, scoreText } from '../config/arcade'
import { gameIds } from '../types/arcade'
import type { GameId } from '../types/arcade'
import { Brand } from '../components/Brand'
import { Snow } from '../components/Ui'

const signs = [Flag, Swords, Snowflake, Gift, Server, Trees]
const lamps = [[24.9, 56], [38.9, 64], [61.7, 64], [71.6, 52], [70.3, 79], [81.7, 64], [90.7, 49]]

export function Village({ records, start, selected, select }: {
  records: Partial<Record<GameId, { score: number }>>
  start: (id: GameId) => void
  selected: GameId
  select: (id: GameId) => void
}) {
  const reduced = useReducedMotion()
  const map = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; left: number; moving: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  const game = games[selected]
  const landmarkIndex = gameIds.indexOf(selected)
  useLayoutEffect(() => {
    const viewport = map.current
    if (viewport) viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2
  }, [])
  function pan(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || event.pointerType !== 'mouse') return
    const delta = event.clientX - drag.current.x
    if (!drag.current.moving && Math.abs(delta) > 8) {
      drag.current.moving = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    if (drag.current.moving) event.currentTarget.scrollLeft = drag.current.left - delta
  }
  function parallax(event: PointerEvent<HTMLElement>) {
    if (reduced || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--view-x', `${(event.clientX - box.left - box.width / 2) / box.width * 30}px`)
    event.currentTarget.style.setProperty('--view-y', `${(event.clientY - box.top - box.height / 2) / box.height * 18}px`)
  }
  function navigate(direction: number) {
    const next = gameIds[(landmarkIndex + direction + gameIds.length) % gameIds.length]
    select(next)
    const viewport = map.current
    if (viewport) {
      const width = viewport.firstElementChild?.clientWidth ?? viewport.clientWidth
      viewport.scrollTo({ left: width * games[next].x / 100 - viewport.clientWidth / 2, behavior: reduced ? 'instant' : 'smooth' })
    }
  }
  return (
    <main className="village scene-enter" id="contenuto">
      <section className="village-frame" aria-labelledby="village-title" onPointerMove={parallax}
        onPointerLeave={event => { event.currentTarget.style.removeProperty('--view-x'); event.currentTarget.style.removeProperty('--view-y') }}>
        <div className="village-viewport" ref={map} data-dragging={dragging}
          onPointerDown={event => {
            if (event.pointerType === 'mouse' && event.button === 0) drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moving: false }
          }}
          onPointerMove={pan}
          onPointerUp={() => { drag.current = null; setDragging(false) }}
          onPointerCancel={() => { drag.current = null; setDragging(false) }}
          onPointerLeave={() => { if (!drag.current?.moving) drag.current = null }}
        >
          <div className="village-map">
            <img className="village-art" src="/assets/environment/villaggio.svg" alt="" draggable="false" fetchPriority="high" />
            <div className="village-lighting" aria-hidden="true">{lamps.map(([x, y], i) =>
              <i key={x} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * .63}s` }} />)}</div>
            <div className="village-hero">
              <div className="hero-halo" />
              <div className="hero-shadow" />
              <img src="/assets/characters/ema/pose/pollice.png" alt="Ema, con cappello di Babbo Natale e felpa da Microsoft MVP" draggable="false" fetchPriority="high" />
            </div>
            <span className="village-twinkle twinkle-one" aria-hidden="true"><Sparkles /></span>
            <span className="village-twinkle twinkle-two" aria-hidden="true"><Sparkles /></span>
            {gameIds.map((id, index) => {
              const place = games[id]
              const Icon = signs[index]
              return <button key={id} type="button" data-testid={`landmark-${id}`}
                className="landmark" style={{ left: `${place.x}%`, top: `${place.y}%`, '--landmark': place.hue } as React.CSSProperties}
                aria-label={`${place.landmark}: ${place.title}`} aria-pressed={selected === id}
                onMouseEnter={() => select(id)} onFocus={() => select(id)} onClick={() => select(id)}>
                <span className="landmark-light" /><span className="landmark-pin"><Icon size={18} aria-hidden="true" />{id === 'azure-outage' && <b aria-label="Sfida principale" />}</span><span className="landmark-label">{place.landmark}</span>
              </button>
            })}
          </div>
        </div>
        <div className="village-aurora" aria-hidden="true" />
        <Snow count={25} layer="far" />
        <div className="village-lanterns" aria-hidden="true"><i /><i /></div>
        <div className="village-heading">
          <div className="edition"><span /> POLO NORD <span className="edition-dot" /> EDIZIONE NATALE</div>
          <Brand />
          <h1 id="village-title">Il Natale ha bisogno di te!</h1>
        </div>
        <Snow count={25} />
        <div className="explore"><Compass size={16} /> Scorri per esplorare il villaggio <ChevronRight size={15} /></div>
      </section>
      <div className="village-bottom">
        <div className="map-navigation" aria-label="Esplora le attrazioni">
          <button className="icon-btn" type="button" aria-label="Attrazione precedente" onClick={() => navigate(-1)}><ArrowLeft size={19} /></button>
          <span><MountainSnow size={18} /> <b>IL VILLAGGIO</b><small>{landmarkIndex + 1} / 6 attrazioni</small></span>
          <button className="icon-btn" type="button" aria-label="Attrazione successiva" onClick={() => navigate(1)}><ArrowRight size={19} /></button>
        </div>
        <motion.section className="destination" key={selected} aria-label="Attrazione selezionata"
          initial={{ opacity: .6, y: reduced ? 0 : 4 }} animate={{ opacity: 1, y: 0 }}
          style={{ '--landmark': game.hue } as React.CSSProperties}>
          <div className="destination-copy">
            <p className="eyebrow">{game.landmark}{selected === 'azure-outage' ? ' · SFIDA PRINCIPALE' : ''}</p>
            <h2>{game.title}</h2>
            <p>{game.description}</p>
          </div>
          <div className="destination-action">
            <span className="record"><Star size={14} /> Record: {records[selected] ? scoreText.format(records[selected].score) : '—'}</span>
            <button className="cta" type="button" onClick={() => start(selected)}><Play size={19} fill="currentColor" /> Gioca</button>
          </div>
        </motion.section>
      </div>
    </main>
  )
}
