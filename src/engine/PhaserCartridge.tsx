import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import type { GameProps } from '../types/arcade'
import { ArcadeScene, H, W } from './ArcadeScene'
import type { SceneOptions } from './ArcadeScene'

export function PhaserCartridge({ Scene, duration, props, label }: {
  Scene: new (options: SceneOptions) => ArcadeScene
  duration: number
  props: GameProps
  label: string
}) {
  const parent = useRef<HTMLDivElement>(null)
  const instance = useRef<ArcadeScene | null>(null)
  const live = useRef(props)
  const [failed, setFailed] = useState(false)
  useEffect(() => { live.current = props }, [props])
  useEffect(() => {
    const node = parent.current
    if (!node) return
    const scene = new Scene({
      seed: props.seed, duration,
      updateHud: hud => live.current.updateHud(hud),
      react: reaction => live.current.react(reaction),
      finish: result => live.current.finish(result),
      ready: () => { if (live.current.paused) scene.scene.pause() },
      loadError: () => setFailed(true),
    })
    instance.current = scene
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: node,
      audio: { noAudio: true },
      input: { keyboard: true, mouse: { preventDefaultDown: false, preventDefaultUp: false } },
      scene: [scene],
      backgroundColor: '#10264a',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
      fps: { target: 60, smoothStep: true },
      disableContextMenu: true,
      render: { antialias: true },
      callbacks: {
        postBoot: game => {
          game.canvas.setAttribute('role', 'img')
          game.canvas.setAttribute('aria-label', label)
        },
      },
    })
    return () => {
      instance.current = null
      game.destroy(true)
    }
  }, [Scene, duration, label, props.seed])
  useEffect(() => {
    const scene = instance.current
    if (!scene?.scene) return
    if (props.paused || failed) scene.scene.pause()
    else scene.wake()
  }, [failed, props.paused])
  if (failed) return <div role="alert" className="game-loading">Alcune illustrazioni non sono disponibili. Torna al villaggio e riprova.</div>
  return <div className="phaser-stage" ref={parent} aria-label={label} data-testid="phaser-stage"
    onPointerDown={event => { if (event.pointerType === 'touch') event.currentTarget.setPointerCapture(event.pointerId) }} />
}
