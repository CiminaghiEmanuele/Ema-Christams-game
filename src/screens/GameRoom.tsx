import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { ArrowLeft, Clock3, Heart, Pause, Play, RotateCcw, Sparkles, Star } from 'lucide-react'
import { AvatarReactionController, faceUrl, faces } from '../controllers/AvatarReactionController'
import { games, scoreText } from '../config/arcade'
import { audio } from '../audio/chimes'
import type { Difficulty, GameHud, GameId, GameProps, GameResult, Reaction } from '../types/arcade'
import { Dialog } from '../components/Ui'

const modules = import.meta.glob<{ default: ComponentType<GameProps> }>('../games/*/Game.tsx')
const cartridges = Object.fromEntries(Object.entries(modules).map(([path, loader]) => [path.split('/')[2], lazy(loader)]))

class GameError extends Component<{ children: ReactNode; exit: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <section role="alert" className="game-loading"><h2>Impossibile caricare il gioco</h2><p>Riprova dopo aver verificato la connessione.</p><button className="secondary" onClick={this.props.exit}>Torna al villaggio</button></section>
      : this.props.children
  }
}

export function GameRoom({ game, seed, difficulty, finish, exit, restart }: {
  game: GameId; seed: number; difficulty: Difficulty; finish: (result: GameResult) => void; exit: () => void; restart: () => void
}) {
  const Cartridge = cartridges[game]
  const data = games[game]
  const [hud, setHud] = useState<GameHud>({ score: 0, seconds: data.duration, duration: data.duration })
  const [paused, setPaused] = useState(false)
  const [face, setFace] = useState<Reaction>('playing')
  const [reward, setReward] = useState<{ points: number; streak: boolean; key: number }>()
  const controller = useRef(new AvatarReactionController())
  const hudRef = useRef(hud)
  const frame = useRef<HTMLElement>(null)
  const mounted = useRef(false)
  const rewardTimer = useRef<number>(undefined)
  useEffect(() => {
    mounted.current = true
    const visibility = () => { if (document.hidden) setPaused(true) }
    const activity = () => controller.current.touch(performance.now())
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setPaused(value => !value)
    }
    const tick = window.setInterval(() => {
      const live = hudRef.current
      setFace(controller.current.current(live.seconds, live.duration, performance.now()))
    }, 250)
    const images = faces.map(url => { const image = new Image(); image.src = url; return image })
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pointerdown', activity)
    window.addEventListener('keydown', activity)
    window.addEventListener('keydown', escape)
    return () => {
      mounted.current = false
      window.clearInterval(tick)
      window.clearTimeout(rewardTimer.current)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pointerdown', activity)
      window.removeEventListener('keydown', activity)
      window.removeEventListener('keydown', escape)
      images.length = 0
    }
  }, [])
  useEffect(() => { if (!paused) frame.current?.focus({ preventScroll: true }) }, [paused])
  const react = useCallback((reaction: Reaction) => {
    if (!mounted.current) return
    controller.current.react(reaction, performance.now())
    setFace(reaction)
    if (reaction === 'combo') audio.play('combo')
    if (reaction === 'bonus') audio.play('bells')
    if (reaction === 'hit') audio.play('error')
  }, [])
  const updateHud = useCallback((next: GameHud) => {
    const points = next.score - hudRef.current.score
    if (points > 0) {
      setReward(previous => ({ points, streak: (next.combo ?? 0) > 1, key: (previous?.key ?? 0) + 1 }))
      window.clearTimeout(rewardTimer.current)
      rewardTimer.current = window.setTimeout(() => setReward(undefined), 950)
    }
    hudRef.current = next
    setHud(next)
  }, [])
  return <main id="contenuto" className="game-room scene-enter" data-game={game} style={{ '--landmark': data.hue } as React.CSSProperties}>
    <nav className="game-nav" aria-label="Comandi partita">
      <button className="secondary" onClick={() => setPaused(true)}><ArrowLeft size={17} /> Villaggio</button>
      <span className="eyebrow">{data.landmark}</span>
      <button className="secondary" aria-label="Pausa" onClick={() => setPaused(true)}><Pause size={18} /> Pausa</button>
    </nav>
    <section className="game-frame" ref={frame} tabIndex={-1} aria-label={data.title}>
      <header className="game-header">
        <div className="game-player"><img src={faceUrl(face)} alt="Ritratto di Ema" /><div><p className="eyebrow">IN PARTITA</p><h1>{data.title}</h1></div></div>
        <div className="hud">
          <span className="hud-score" aria-label={`${hud.score} punti`}><Star size={17} />{scoreText.format(hud.score)}
            {reward && <b key={reward.key} className="score-pop" data-streak={reward.streak} aria-hidden="true">+{scoreText.format(reward.points)}</b>}</span>
          <span className={hud.duration && hud.seconds <= 10 ? 'urgent' : ''} aria-label={`${hud.seconds} secondi`}><Clock3 size={17} />{Math.floor(hud.seconds / 60)}:{String(hud.seconds % 60).padStart(2, '0')}</span>
          {hud.lives !== undefined && <span aria-label={`${hud.lives} vite`}><Heart size={17} />{hud.lives}</span>}
        </div>
      </header>
      {hud.duration > 0 && <progress className="game-progress" max={hud.duration} value={hud.seconds} aria-label="Tempo residuo" />}
      <GameError exit={exit}>
        <Suspense fallback={<p className="game-loading" role="status">Preparazione della pista…</p>}>
          {Cartridge ? <Cartridge seed={seed} difficulty={difficulty} paused={paused} updateHud={updateHud} react={react} finish={finish} /> :
            <div className="game-loading"><p>Gioco non disponibile.</p><button className="secondary" onClick={exit}>Torna al villaggio</button></div>}
        </Suspense>
      </GameError>
      <div className="game-controls"><span>{data.controls}</span>{hud.detail && <strong>{hud.detail}</strong>}
        {(hud.combo ?? 0) > 1 && <b className="combo-chip" aria-label={`Combo ${hud.combo}`}><Sparkles size={16} /> ×{hud.combo}</b>}</div>
    </section>
    {paused && <Dialog title="Partita in pausa" close={() => setPaused(false)}>
      <div className="panel-body pause-actions">
        <button className="cta" onClick={() => setPaused(false)}><Play size={19} /> Riprendi</button>
        <button className="secondary" onClick={restart}><RotateCcw size={18} /> Ricomincia</button>
        <button className="secondary" onClick={exit}><ArrowLeft size={18} /> Torna al villaggio</button>
      </div>
    </Dialog>}
  </main>
}
