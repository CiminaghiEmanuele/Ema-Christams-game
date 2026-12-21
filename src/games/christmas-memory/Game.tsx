import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Gift, Sparkles } from 'lucide-react'
import { audio } from '../../audio/chimes'
import { usePlayClock } from '../../hooks/usePlayClock'
import type { GameProps } from '../../types/arcade'
import { emptyMemory, faceNames, memoryDeck, memoryFaces, memoryLimit, memoryResult, memoryScore, memoryTurn, revealDelay } from './rules'

export default function Game({ seed, difficulty, paused, updateHud, react, finish }: GameProps) {
  const deck = useMemo(() => memoryDeck(seed, difficulty), [seed, difficulty])
  const [state, setState] = useState(emptyMemory)
  const [first, selectFirst] = useState<number | null>(null)
  const [pending, setPending] = useState<{ a: number; b: number; until: number; matched: boolean; at: number } | null>(null)
  const [message, setMessage] = useState('Scopri due carte uguali.')
  const { ms, now } = usePlayClock(paused)
  const finished = useRef(false)
  const elapsed = Math.floor(ms / 1000)
  const solved = state.matched.length === deck.length

  useEffect(() => {
    updateHud({ score: memoryScore(state, difficulty, pending?.matched && solved ? pending.at : elapsed * 1000), seconds: elapsed, duration: 0, combo: state.combo,
      detail: `${state.moves.length} mosse · ${state.matched.length / 2}/${difficulty} coppie` })
  }, [state, difficulty, elapsed, updateHud, pending, solved])

  useEffect(() => {
    if (paused || finished.current) return
    if (pending && ms >= pending.until) {
      setPending(null)
      if (solved) {
        finished.current = true
        finish(memoryResult(state, difficulty, pending.at))
        return
      }
    }
    if (!solved && ms >= memoryLimit) {
      finished.current = true
      finish(memoryResult(state, difficulty, memoryLimit))
    }
  }, [ms, paused, pending, solved, state, difficulty, finish])

  function flip(index: number) {
    if (paused || pending || finished.current || first === index || state.matched.includes(index) || now() >= memoryLimit) return
    if (first === null) { selectFirst(index); audio.play('button'); return }
    const at = Math.max(120, now())
    const next = memoryTurn(deck, state, { a: first, b: index, ms: at })
    if (!next) return
    const match = deck[first] === deck[index]
    setPending({ a: first, b: index, until: at + revealDelay(match), matched: match, at })
    selectFirst(null)
    setState(next)
    if (match) {
      setMessage(next.matched.length === deck.length ? 'Tutte le coppie trovate!' : `Coppia trovata${next.combo > 1 ? ` · serie ×${next.combo}` : ''}!`)
      if (next.matched.length === deck.length) react('win')
      else if (next.combo >= 2) react('combo')
      else audio.play('gift')
    } else {
      setMessage('Non sono uguali. Memorizza le espressioni e riprova.')
      react('hit')
    }
  }

  return <section className="memory-stage" aria-label="Tavolo di Christmas Memory" data-testid="memory-stage">
    <header><Sparkles size={16} /> CHALET DELLE ESPRESSIONI <Sparkles size={16} /></header>
    <div className={`memory-grid memory-${difficulty}`}>
      {deck.map((face, i) => {
        const matched = state.matched.includes(i)
        const open = first === i || pending?.a === i || pending?.b === i || matched
        return <button className="memory-card" key={i} data-open={open} data-matched={matched}
          aria-label={`Carta ${i + 1}${open ? `: ${faceNames[face]}` : ' coperta'}${matched ? ', abbinata' : ''}`}
          aria-disabled={Boolean(pending) || matched} onClick={() => flip(i)}>
          <span className="card-flipper">
            <span className="card-back"><Gift /><i>EMA</i></span>
            <span className="card-face">
              {open && <img src={`/assets/characters/ema/volti/${memoryFaces[face]}.png`} alt="" />}
              {matched && <Check size={17} className="match-mark" />}
            </span>
          </span>
          {matched && pending && (pending.a === i || pending.b === i) && <span className="card-sparks" aria-hidden="true">{Array.from({ length: 6 }, (_, spark) => <i key={spark} style={{ '--angle': `${spark * 60}deg` } as React.CSSProperties} />)}</span>}
        </button>
      })}
    </div>
    <p className="memory-message" role="status">{message} <span>{state.errors} errori</span></p>
  </section>
}
