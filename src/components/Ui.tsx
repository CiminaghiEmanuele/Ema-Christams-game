import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])
  return (
    <dialog className="dialog" ref={dialog} aria-label={title} onCancel={(event) => { event.preventDefault(); close() }}>
      <header className="dialog-title"><h2>{title}</h2><button className="icon-btn" aria-label="Chiudi" onClick={close}><X size={20} /></button></header>
      {children}
    </dialog>
  )
}

export function Snow({ count = 35 }: { count?: number }) {
  return <div className="snowfall" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <i key={i} style={{
        left: `${(i * 71.37) % 100}%`,
        width: `${2 + i % 4}px`, height: `${2 + i % 4}px`,
        animationDelay: `${-(i * 1.49) % 16}s`, animationDuration: `${9 + i % 8}s`,
      }} />
    ))}
  </div>
}
