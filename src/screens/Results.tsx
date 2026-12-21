import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, Download, Image, Link2, RotateCcw, Share2, Snowflake, Swords, Trophy } from 'lucide-react'
import { games, rankTitle, scoreText } from '../config/arcade'
import { badges } from '../services/profile'
import { challengeUrl, copyLink, postcard, share } from '../services/sharing'
import type { GameId, GameResult } from '../types/arcade'
import { Badge } from '../components/ArcadePanel'
import { Snow } from '../components/Ui'
import { faceUrl } from '../controllers/AvatarReactionController'

export function Results({ game, result, nickname, unlocked, retry, exit, online, rank }: {
  game: GameId; result: GameResult; nickname: string; unlocked: string[]; retry: () => void; exit: () => void; online: string; rank?: number
}) {
  const reduced = useReducedMotion()
  const [story, setStory] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [fallback, setFallback] = useState(false)
  const [preview, setPreview] = useState(false)
  const [previewFailed, setPreviewFailed] = useState(false)
  const [card, setCard] = useState<{ file: File; story: boolean; rank?: number }>()
  const url = challengeUrl(game)
  const text = `Ho fatto ${scoreText.format(result.score)} punti in ${games[game].title} su Ema’s Christmas Arcade! Riesci a battermi?`
  const file = card?.story === story && card.rank === rank ? card.file : undefined
  useEffect(() => {
    if (file || (!preview && (!navigator.share || !navigator.canShare))) return
    let current = true
    void postcard(game, result, nickname, story, rank).then(
      image => { if (current) { setCard({ file: image, story, rank }); setPreviewFailed(false) } },
      error => { if (current) setPreviewFailed(true); console.warn('Cartolina non disponibile.', error) },
    )
    return () => { current = false }
  }, [file, game, nickname, preview, rank, result, story])
  async function action(kind: 'share' | 'download' | 'copy' | 'challenge') {
    setBusy(true)
    setFallback(false)
    try {
      if (kind === 'download') {
        const image = file ?? await postcard(game, result, nickname, story, rank)
        const href = URL.createObjectURL(image)
        const link = document.createElement('a')
        link.href = href
        link.download = image.name
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(href), 5000)
        setNotice('Cartolina PNG pronta.')
      } else if (kind === 'copy') {
        await copyLink(url)
        setNotice('Link copiato.')
      } else {
        const message = kind === 'challenge' ? `${nickname} ti sfida a ${games[game].title}: supera ${scoreText.format(result.score)} punti!` : text
        const status = await share(message, url, kind === 'share' ? file : undefined)
        setNotice(status === 'copied' ? 'Testo e link copiati: incollali dove vuoi condividere la sfida.' : 'Risultato condiviso.')
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setFallback(kind !== 'download')
      setNotice(kind === 'download' ? 'Non è stato possibile generare la cartolina.' : 'La condivisione automatica non è disponibile: copia il link qui sotto.')
    } finally {
      setBusy(false)
    }
  }
  const Outcome = result.won ? Trophy : Snowflake
  return <main id="contenuto" className="result-room scene-enter">
    <section className="result-card" data-outcome={result.won ? 'win' : 'loss'}>
      <div className="result-theatre" aria-hidden="true" />
      <Snow count={24} />
      <div className="result-spotlight">
        <p className="eyebrow result-ribbon"><Outcome size={16} /> {result.won ? 'MISSIONE COMPIUTA' : 'MISSIONE CONCLUSA'}</p>
        <div className="result-emblem">
          <motion.img className="result-avatar" alt={result.won ? 'Ema felice per la vittoria' : 'Ema triste per la sconfitta'}
            src={faceUrl(result.won ? 'win' : 'gameOver')} initial={{ scale: reduced ? 1 : .8 }} animate={{ scale: 1 }} />
        </div>
      </div>
      <div className="result-summary">
      <p className="eyebrow">{games[game].title}</p>
      <h1>{result.won ? 'Che Natale!' : 'La sfida è finita!'}</h1>
      <p className="result-score">{scoreText.format(result.score)} <small>punti</small></p>
      {game === 'azure-outage' && <p className="result-rank">{rankTitle(result.score)} <small>· titolo ludico non ufficiale</small></p>}
      <p role="status" className="muted">{online}{rank ? ` · Posizione pubblica: ${rank}` : ''}</p>
      {!!unlocked.length && <ul className="unlocks" aria-label="Nuovi distintivi">{badges.flatMap((item, index) => unlocked.includes(item.id) ?
        <motion.li key={item.id} initial={{ scale: reduced ? 1 : .82 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: index % 5 * .08 }}>
          <Badge item={item} index={index} unlocked /><div><small>SBLOCCATO</small><strong>{item.name}</strong></div>
        </motion.li> : [])}</ul>}
      <div className="result-actions">
        <button className="cta" onClick={retry}><RotateCcw size={18} /> Gioca ancora</button>
        <button className="secondary" onClick={exit}><ArrowLeft size={17} /> Torna al villaggio</button>
      </div>
      </div>
      <section className="result-share" aria-label="Cartolina della partita">
      <header><div><p className="eyebrow">POSTA DAL POLO NORD</p><h2>Spedisci la tua impresa</h2></div>
        <button className="secondary" aria-expanded={preview} onClick={() => { setPreviewFailed(false); setPreview(!preview) }}><Image size={16} /> {preview ? 'Chiudi anteprima' : 'Apri anteprima'}</button>
      </header>
      {preview && <div className="postcard-preview">
        {file ? <PostcardPreview file={file} alt={`Anteprima della cartolina di ${nickname} in ${games[game].title}`} /> :
          <p role="status">{previewFailed ? 'Anteprima non disponibile.' : 'Preparazione della cartolina…'}</p>}
      </div>}
      <div className="share-actions">
        <button className="secondary" disabled={busy} onClick={() => void action('share')}><Share2 size={16} /> Condividi</button>
        <button className="secondary" disabled={busy} onClick={() => void action('download')}><Download size={16} /> Scarica risultato</button>
        <button className="secondary" disabled={busy} onClick={() => void action('copy')}><Link2 size={16} /> Copia link</button>
        <button className="secondary" disabled={busy} onClick={() => void action('challenge')}><Swords size={16} /> Sfida un amico</button>
        <label>Formato <select value={story ? 'story' : 'square'} onChange={e => { setPreviewFailed(false); setStory(e.target.value === 'story') }}>
          <option value="square">Quadrato 1080×1080</option><option value="story">Storia 1080×1920</option>
        </select></label>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {fallback && <input aria-label="Link della sfida" readOnly value={url} onFocus={e => e.target.select()} />}
      </section>
    </section>
  </main>
}

function PostcardPreview({ file, alt }: { file: File; alt: string }) {
  const [image, setImage] = useState<{ file: File; url: string }>()
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setImage({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  return image?.file === file ? <img src={image.url} alt={alt} /> : <p role="status">Preparazione della cartolina…</p>
}
