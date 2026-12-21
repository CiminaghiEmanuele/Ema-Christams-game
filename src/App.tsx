import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Play, Share2, Snowflake, Star, Trophy, UserRound, Volume2, VolumeX } from 'lucide-react'
import { AchievementPanel, AudioPanel, Leaderboard, ProfilePanel } from './components/ArcadePanel'
import { Brand } from './components/Brand'
import { Dialog } from './components/Ui'
import { Village } from './screens/Village'
import { GameRoom } from './screens/GameRoom'
import { Results } from './screens/Results'
import { games, githubUrl, socialLinks } from './config/arcade'
import { audio, defaultAudio } from './audio/chimes'
import type { AudioSettings } from './audio/chimes'
import { applyResult, newProfile, readProfile, stars, validateNickname, writeProfile } from './services/profile'
import type { Profile } from './services/profile'
import { canRank, cloudEnabled, ensurePlayer, openRound, readCloudPlayer, submitRound } from './services/cloud'
import type { CloudPlayer, CloudRound } from './services/cloud'
import { challengeUrl, share } from './services/sharing'
import { gameIds } from './types/arcade'
import type { Difficulty, GameId, GameResult } from './types/arcade'

const audioKey = 'ema-arcade-audio-v1'
type Panel = 'profile' | 'board' | 'achievements' | 'audio' | 'start'
type Round = { game: GameId; seed: number; difficulty: Difficulty; key: number; cloud?: { player: CloudPlayer; round: CloudRound } }
type Finished = { round: Round; result: GameResult; unlocked: string[]; online: string; rank?: number }

function getInitial() {
  try {
    const raw = localStorage.getItem(audioKey)
    const parsed = raw ? JSON.parse(raw) as AudioSettings : defaultAudio
    const settings = [parsed.music, parsed.effects].every(value => Number.isFinite(value) && value >= 0 && value <= 1) ? parsed : defaultAudio
    return { profile: readProfile(localStorage), settings, notice: '' }
  } catch {
    return { profile: null, settings: defaultAudio, notice: 'Non è stato possibile leggere i salvataggi locali.' }
  }
}

function initialGame(): GameId {
  const id = new URLSearchParams(location.search).get('gioco')
  return gameIds.find(candidate => candidate === id) ?? 'azure-outage'
}

export function App() {
  const [initial] = useState(getInitial)
  const [profile, setProfile] = useState<Profile | null>(initial.profile)
  const [settings, setSettings] = useState<AudioSettings>(initial.settings)
  const [selected, select] = useState<GameId>(initialGame)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [notice, setNotice] = useState(initial.notice)
  const [link, setLink] = useState('')
  const [nickname, setNickname] = useState('')
  const [nickError, setNickError] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>(6)
  const [ranked, setRanked] = useState(cloudEnabled)
  const [spinner, setSpinner] = useState(false)
  const [round, setRound] = useState<Round | null>(null)
  const [finished, setFinished] = useState<Finished | null>(null)
  const [player, setPlayer] = useState<CloudPlayer>()
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  const [updateWorker, setUpdateWorker] = useState<(() => Promise<void>) | null>(null)
  const currentRound = useRef(0)
  const ended = useRef(0)
  const opening = useRef(false)

  useEffect(() => {
    audio.set(initial.settings)
    let interacted = false
    const unlock = () => {
      interacted = true
      void audio.unlock().catch(() => setNotice('Il browser non ha consentito di avviare l’audio.'))
    }
    const visibility = () => {
      if (document.hidden) void audio.suspend()?.catch(() => setNotice('Non è stato possibile sospendere l’audio.'))
      else if (interacted) unlock()
    }
    const changed = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('click', unlock, { once: true, capture: true })
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('fullscreenchange', changed)
    if (import.meta.env.PROD) {
      void import('virtual:pwa-register').then(({ registerSW }) => {
        const apply = registerSW({
          onNeedRefresh() { setUpdateWorker(() => () => apply(true)) },
          onRegisterError() { setNotice('Installazione offline non disponibile in questo browser.') },
        })
      })
    }
    return () => {
      document.removeEventListener('click', unlock, true)
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('fullscreenchange', changed)
      void audio.suspend()
    }
  }, [initial.settings])

  function persist(next: Profile) {
    setProfile(next)
    try { writeProfile(localStorage, next) }
    catch { setNotice('Memoria locale non disponibile: i progressi valgono solo per questa scheda.') }
  }

  async function begin(game: GameId, mode: Difficulty, account: Profile) {
    if (opening.current) return
    opening.current = true
    setSpinner(true)
    audio.play('button')
    setNotice('')
    setFinished(null)
    const key = ++currentRound.current
    let cloud: Round['cloud']
    if (ranked && canRank(game)) {
      try {
        const onlinePlayer = player ?? await ensurePlayer(account)
        setPlayer(onlinePlayer)
        const session = await openRound(onlinePlayer, game, mode)
        cloud = { player: onlinePlayer, round: session }
      } catch {
        setNotice('Rete non disponibile: questa partita verrà salvata solo su questo dispositivo.')
      }
    }
    setSpinner(false)
    opening.current = false
    if (currentRound.current !== key) return
    setRound({ game, seed: cloud?.round.seed ?? crypto.getRandomValues(new Uint32Array(1))[0], difficulty: mode, key, cloud })
    setPanel(null)
    window.scrollTo({ top: 0 })
  }

  function start(game: GameId) {
    select(game)
    audio.play('button')
    setNickError('')
    if (profile && game !== 'christmas-memory' && (!cloudEnabled || !canRank(game))) void begin(game, 6, profile)
    else setPanel('start')
  }

  function recordResult(result: GameResult) {
    if (!round || !profile || ended.current === round.key || currentRound.current !== round.key) return
    ended.current = round.key
    audio.play(result.won ? 'win' : 'lose')
    const next = applyResult(profile, round.game, result, new Date().toISOString())
    persist(next)
    const unlocked = next.unlocked.filter(id => !profile.unlocked.includes(id))
    setRound(null)
    setFinished({ round, result, unlocked, online: round.cloud && result.replay ? 'Verifica pubblica in corso…' : 'Risultato salvato su questo dispositivo.' })
    if (round.cloud && result.replay) {
      void submitRound(round.cloud.player, round.cloud.round, result.replay).then(
        response => setFinished(state => state?.round.key === round.key ? { ...state, online: 'Risultato verificato e pubblicato.', rank: response.rank } : state),
        () => setFinished(state => state?.round.key === round.key ? { ...state, online: 'Risultato non pubblicato. Il record locale resta disponibile.' } : state),
      )
    }
    window.scrollTo({ top: 0 })
  }

  function exit() {
    ++currentRound.current
    setRound(null)
    setFinished(null)
    window.scrollTo({ top: 0 })
  }

  function updateAudio(next: AudioSettings) {
    audio.set(next)
    setSettings(next)
    try { localStorage.setItem(audioKey, JSON.stringify(next)) }
    catch { setNotice('Le preferenze audio non possono essere salvate.') }
  }

  function openPanel(value: Panel) {
    audio.play('button')
    setPanel(value)
    if (value === 'board' && cloudEnabled && profile && !player) {
      try { setPlayer(readCloudPlayer(profile)) }
      catch { setNotice('Non è stato possibile leggere il tuo passaporto online.') }
    }
  }

  async function fullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { setNotice('Lo schermo intero non è disponibile qui. Su iPhone, puoi aggiungere l’app alla schermata Home.') }
  }

  async function shareVillage() {
    const url = challengeUrl()
    try {
      const outcome = await share('Vieni a giocare nel villaggio di Ema. Sei sfide ti aspettano!', url)
      setNotice(outcome === 'shared' ? 'Villaggio condiviso.' : 'Invito e link del villaggio copiati.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setLink(url)
      setNotice('Copia il link qui sotto per condividere il villaggio.')
    }
  }

  const panels = { profile: 'Il tuo passaporto', board: 'Classifiche', achievements: 'Distintivi di Natale', audio: 'Audio', start: games[selected].title }
  return <div className="app-shell">
    <a className="skip" href="#contenuto">Vai al contenuto</a>
    <header className="topbar">
      <button className="home-brand" onClick={() => { if (round) { setNotice('Metti in pausa per tornare al villaggio.') } else exit() }} aria-label="Ema’s Arcade, villaggio"><Brand compact /></button>
      <nav aria-label="Comandi del villaggio">
        {!round && <><button className="nav-btn" aria-label="Classifica" onClick={() => openPanel('board')}><Trophy size={18} /> <span>Classifica</span></button>
          <button className="nav-btn stars-btn" onClick={() => openPanel('achievements')} aria-label={`Distintivi, ${profile ? stars(profile) : 0} stelle`}><Star size={18} fill="currentColor" /> <b>{profile ? stars(profile) : 0}</b><span>stelle</span></button>
          <button className="nav-btn" aria-label="Profilo" onClick={() => openPanel('profile')}><UserRound size={18} /> <span>Profilo</span></button></>}
        <button className="icon-btn" aria-label="Impostazioni audio" onClick={() => openPanel('audio')} disabled={Boolean(round)}>{settings.music + settings.effects ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
        <button className="icon-btn" aria-label={fullscreen ? 'Esci dallo schermo intero' : 'Schermo intero'} onClick={() => void fullScreen()}>{fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}</button>
        {!round && <button className="icon-btn share-village" aria-label="Condividi il villaggio" onClick={() => void shareVillage()}><Share2 size={18} /></button>}
      </nav>
    </header>
    {notice && <div className="global-notice" role="status"><p>{notice}</p>{link && <input aria-label="Link del villaggio" readOnly value={link} onFocus={e => e.target.select()} />}<button className="secondary" onClick={() => { setNotice(''); setLink('') }}>Chiudi avviso</button></div>}
    {round ? <GameRoom key={round.key} game={round.game} seed={round.seed} difficulty={round.difficulty} finish={recordResult} exit={exit} restart={() => profile && void begin(round.game, round.difficulty, profile)} /> :
      finished && profile ? <Results key={finished.round.key} game={finished.round.game} result={finished.result}
        nickname={profile.nickname} unlocked={finished.unlocked} retry={() => void begin(finished.round.game, finished.round.difficulty, profile)}
        exit={exit} online={finished.online} rank={finished.rank} /> :
        <Village records={profile?.records ?? {}} start={start} selected={selected} select={select} />}
    {spinner && !panel && <p className="global-notice" role="status">Preparazione della prossima partita…</p>}
    <footer className="footer"><Snowflake size={20} /><div>
      <strong>Made with Christmas spirit by Emanuele Ciminaghi</strong>
      <p>Microsoft MVP | Microsoft Certified Trainer</p>
      <p>Built with GitHub Copilot &amp; Microsoft Azure</p>
    </div><div className="footer-links"><a href={githubUrl}>GitHub</a>{socialLinks.map(item => <a key={item.url} href={item.url}>{item.label}</a>)}
      {!round && <button className="mobile-share" onClick={() => void shareVillage()}>Condividi il villaggio</button>}
      <p>Progetto indipendente, non ufficiale Microsoft.</p></div></footer>
    {updateWorker && !round && <div className="global-notice"><p>Una nuova versione del villaggio è pronta.</p><button className="secondary" onClick={() => void updateWorker()}>Aggiorna</button></div>}
    {panel && <Dialog title={panels[panel]} wide={panel === 'board'} close={() => { if (!spinner) setPanel(null) }}>
      {panel === 'profile' && <ProfilePanel profile={profile} />}
      {panel === 'board' && <Leaderboard profile={profile} player={player} />}
      {panel === 'achievements' && <AchievementPanel profile={profile} />}
      {panel === 'audio' && <AudioPanel settings={settings} update={updateAudio} />}
      {panel === 'start' && <form className="panel-body start-form" onSubmit={event => {
        event.preventDefault()
        if (profile) { void begin(selected, difficulty, profile); return }
        const validated = validateNickname(nickname)
        if (validated.error !== undefined) { setNickError(validated.error); return }
        const next = newProfile(crypto.randomUUID(), validated.value)
        persist(next)
        void begin(selected, difficulty, next)
      }}>
        <p>{games[selected].description}</p>
        {!profile && <label>Il tuo nickname
          <input autoFocus value={nickname} aria-invalid={Boolean(nickError)} aria-describedby={nickError ? 'nick-error' : 'nick-help'} onChange={e => { setNickname(e.target.value); setNickError('') }} autoComplete="off" maxLength={24} required placeholder="Es. FollettoBlu" />
          <small id="nick-help">Nessuna email, nessuna registrazione.</small>
          {nickError && <small id="nick-error" role="alert">{nickError}</small>}</label>}
        {selected === 'christmas-memory' && <label>Difficoltà
          <select value={difficulty} onChange={e => setDifficulty(Number(e.target.value) as Difficulty)}>
            <option value={6}>Facile · 6 coppie</option><option value={8}>Media · 8 coppie</option><option value={9}>Difficile · 9 coppie</option>
          </select></label>}
        {cloudEnabled && canRank(selected) && <label className="ranked-choice"><input type="checkbox" checked={ranked} onChange={e => setRanked(e.target.checked)} /> Partecipa alla classifica pubblica</label>}
        <button className="cta" disabled={spinner} type="submit"><Play size={19} fill="currentColor" /> {spinner ? 'Preparazione…' : 'Inizia la partita'}</button>
      </form>}
    </Dialog>}
  </div>
}
