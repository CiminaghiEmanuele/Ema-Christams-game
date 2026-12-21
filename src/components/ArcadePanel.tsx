import { useEffect, useState } from 'react'
import { Award, Crown, LockKeyhole, Medal, Star, Trophy } from 'lucide-react'
import { games, scoreText } from '../config/arcade'
import { badges, stars, totalScore } from '../services/profile'
import type { Profile } from '../services/profile'
import { cloudEnabled, getBoard } from '../services/cloud'
import type { Board, BoardGame, CloudPlayer } from '../services/cloud'
import { gameIds } from '../types/arcade'
import type { GameId } from '../types/arcade'
import type { AudioSettings } from '../audio/chimes'

const date = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short' })

export function Badge({ item, index, unlocked }: { item: typeof badges[number]; index: number; unlocked: boolean }) {
  const id = `badge-${item.id}-${unlocked ? 'a' : 'b'}`
  return <svg className="badge-art" viewBox="0 0 64 70" aria-hidden="true">
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={unlocked ? item.color : '#7692ad'} /><stop offset="1" stopColor={unlocked ? '#794880' : '#3d536e'} /></linearGradient></defs>
    <path d={index % 2 ? 'M32 2 59 19v31L32 67 5 50V19Z' : 'M32 3 56 11v25q0 18-24 31Q8 54 8 36V11Z'} fill={`url(#${id})`} stroke={unlocked ? '#fff3bd' : '#7d91af'} strokeWidth="3" />
    <path d={index % 2 ? 'M32 10 51 22v24L32 59 13 46V22Z' : 'M32 11 48 17v18q0 13-16 23-16-10-16-23V17Z'} fill="#101d43" fillOpacity=".57" stroke="#fff" strokeOpacity=".4" />
    <path transform={`rotate(${index * 18} 32 32)`} d={index % 3 === 0 ? 'M32 19l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z' : index % 3 === 1 ? 'M32 17l13 15-13 17-13-17zM32 17v32M19 32h26' : 'M32 14v36M16 23l32 18M16 41l32-18M26 18l6 7 6-7M26 46l6-7 6 7'} fill="none" stroke={unlocked ? item.color : '#c4d2e1'} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
}

export function ProfilePanel({ profile }: { profile: Profile | null }) {
  return <div className="panel-body">
    {profile ? <>
      <div className="profile-head"><img src="/assets/characters/ema/volti/sorriso.png" alt="" />
        <div><p className="eyebrow">ESPLORATORE DEL POLO NORD</p><h3>{profile.nickname}</h3>
          <p>{profile.totals.plays} partite · {scoreText.format(totalScore(profile))} / 60.000 punti · {stars(profile)} / 18 stelle</p></div></div>
      <h3>I tuoi record</h3>
      <ul className="record-list">{gameIds.map(id => {
        const record = profile.records[id]
        return <li key={id}><span>{games[id].title}</span><b>{record ? `${scoreText.format(record.score)} punti` : '—'}</b>
          {record && <small>{date.format(new Date(record.date))} · {record.plays} partite</small>}</li>
      })}</ul>
    </> : <Empty text="Il tuo passaporto si attiva quando inizi la prima partita." />}
  </div>
}

export function AchievementPanel({ profile }: { profile: Profile | null }) {
  const count = profile?.unlocked.length ?? 0
  return <div className="panel-body">
    <p className="badge-progress"><Award size={21} /> {count} di {badges.length} distintivi sbloccati</p>
    <progress max={badges.length} value={count} aria-label="Distintivi sbloccati" />
    <ul className="badge-list">{badges.map((item, index) => {
      const unlocked = profile?.unlocked.includes(item.id) ?? false
      return <li key={item.id}><Badge item={item} index={index} unlocked={unlocked} /><div>
        <h3>{item.name} {!unlocked && <LockKeyhole size={13} aria-label="Bloccato" />}</h3><p>{item.description}</p>
      </div></li>
    })}</ul>
  </div>
}

function Empty({ text }: { text: string }) {
  return <div className="empty"><div><img src="/assets/environment/lanterna.svg" alt="" /><Star size={16} /></div><b>Nessun record sulla neve</b><p>{text}</p></div>
}

export function Leaderboard({ profile, player }: { profile: Profile | null; player?: CloudPlayer }) {
  const [mode, setMode] = useState<'local' | 'cloud'>(cloudEnabled ? 'cloud' : 'local')
  const [game, setGame] = useState<BoardGame>('total')
  const [limit, setLimit] = useState<10 | 100>(10)
  return <div className="panel-body">
    {cloudEnabled && <div className="segments" aria-label="Origine classifica">
      <button aria-pressed={mode === 'cloud'} onClick={() => setMode('cloud')}>Pubblica</button>
      <button aria-pressed={mode === 'local'} onClick={() => setMode('local')}>Su questo dispositivo</button>
    </div>}
    <div className="board-filters">
      <label>Gioco <select value={game} onChange={e => setGame(e.target.value as BoardGame)}>
        <option value="total">Generale</option>{gameIds.map(id => <option key={id} value={id}>{games[id].title}</option>)}
      </select></label>
      <label>Risultati <select value={limit} onChange={e => setLimit(e.target.value === '100' ? 100 : 10)}>
        <option value={10}>Top 10</option><option value={100}>Top 100</option>
      </select></label>
    </div>
    {mode === 'cloud' ? <PublicBoard key={`${game}-${limit}-${player?.id ?? ''}`} game={game} limit={limit} player={player} /> :
      <><p className="muted">Record su questo dispositivo. Le partite offline non vengono pubblicate.</p>
        <BoardRows board={localBoard(profile, game)} /></>}
  </div>
}

function localBoard(profile: Profile | null, game: BoardGame): Board {
  if (!profile || !profile.totals.plays) return { rows: [] }
  const record = game === 'total' ? {
    score: totalScore(profile), date: Object.values(profile.records).map(row => row.date).sort().at(-1) ?? '',
  } : profile.records[game as GameId]
  if (!record) return { rows: [] }
  const row = { ...record, rank: 1, id: profile.id, nickname: profile.nickname }
  return { rows: [row], mine: row }
}

function PublicBoard({ game, limit, player }: { game: BoardGame; limit: 10 | 100; player?: CloudPlayer }) {
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    void getBoard(game, limit, player).then(data => { if (current) setBoard(data) }, () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [game, limit, player])
  return <>
    <p className="muted">La classifica pubblica accetta solo partite online con una ripetizione verificabile: Memory e Outage.</p>
    {failed ? <p className="notice" role="alert">Classifica non raggiungibile. I record locali restano disponibili.</p> :
      board ? <BoardRows board={board} /> : <p role="status">Caricamento della classifica…</p>}
  </>
}

function BoardRows({ board }: { board: Board }) {
  if (!board.rows.length) return <Empty text="Gioca una partita e lascia la prima impronta." />
  const podium = board.rows.filter(row => row.rank >= 1 && row.rank <= 3)
  const rest = board.rows.filter(row => row.rank > 3)
  return <>
    {!!podium.length && <section className="podium-stage" aria-labelledby="podium-heading">
      <p className="podium-heading" id="podium-heading"><Trophy size={15} /> PODIO DEL POLO NORD</p>
      <ol className="podium" data-count={podium.length} aria-label="Primi classificati">
        {podium.map(row => <li key={row.id} data-rank={row.rank} value={row.rank} data-mine={row.id === board.mine?.id}>
          <div className="podium-medal">{row.rank === 1 ? <Crown /> : <Medal />}</div>
          <span className="podium-name" title={row.nickname}>{row.nickname}</span>
          <strong>{scoreText.format(row.score)} <small>pt</small></strong>
          <time dateTime={row.date || undefined}>{row.date ? date.format(new Date(row.date)) : '—'}</time>
          <div className="podium-block"><b>{row.rank}</b><small>{['', 'Oro', 'Argento', 'Bronzo'][row.rank]}</small></div>
        </li>)}
      </ol>
    </section>}
    {!!rest.length && <ol start={rest[0].rank} className="board-list">{rest.map(row => <li key={row.id} value={row.rank} className={row.id === board.mine?.id ? 'mine' : ''}>
      <span className="medal">{row.rank}</span>
      <span>{row.nickname}<small>{row.date ? date.format(new Date(row.date)) : '—'}</small></span>
      <strong>{scoreText.format(row.score)}</strong>
    </li>)}</ol>}
    <p className="eyebrow">{board.mine ? `La tua posizione: ${board.mine.rank}` : 'Nessun risultato personale in questa classifica'}</p>
  </>
}

export function AudioPanel({ settings, update }: { settings: AudioSettings; update: (settings: AudioSettings) => void }) {
  return <div className="panel-body audio-controls">
    <p>Le campanelle e la musica sono sintetizzate dal vivo. L’audio parte dopo la prima interazione.</p>
    <label>Musica <output>{Math.round(settings.music * 100)}%</output>
      <input type="range" min={0} max={100} value={Math.round(settings.music * 100)} onChange={e => update({ ...settings, music: Number(e.target.value) / 100 })} /></label>
    <label>Effetti <output>{Math.round(settings.effects * 100)}%</output>
      <input type="range" min={0} max={100} value={Math.round(settings.effects * 100)} onChange={e => update({ ...settings, effects: Number(e.target.value) / 100 })} /></label>
    <button className="secondary" onClick={() => update({ music: 0, effects: 0 })}>Silenzia tutto</button>
  </div>
}
