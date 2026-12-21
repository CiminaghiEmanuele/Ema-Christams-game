import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, children, close, wide = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])
  return (
    <dialog className="dialog" data-wide={wide} ref={dialog} aria-label={title} onCancel={(event) => { event.preventDefault(); close() }}>
      <header className="dialog-title"><h2>{title}</h2><button className="icon-btn" aria-label="Chiudi" onClick={close}><X size={20} /></button></header>
      {children}
    </dialog>
  )
}

export function Snow({ count = 35, layer = 'near' }: { count?: number; layer?: 'far' | 'near' }) {
  return <div className="snowfall" data-layer={layer} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <i key={i} style={{
        left: `${(i * 71.37) % 100}%`,
        width: `${(layer === 'far' ? 1 : 2) + i % (layer === 'far' ? 3 : 5)}px`,
        height: `${(layer === 'far' ? 1 : 2) + i % (layer === 'far' ? 3 : 5)}px`,
        top: `${(i * 17.31) % 100}%`,
        animationDelay: `${-(i * 1.49) % 16}s`, animationDuration: `${(layer === 'far' ? 17 : 8) + i % 8}s`,
      }} />
    ))}
  </div>
}
