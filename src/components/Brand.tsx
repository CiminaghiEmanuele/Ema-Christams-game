import { Sparkles } from 'lucide-react'

export function Brand({ compact = false }: { compact?: boolean }) {
  return compact ? (
    <span className="brand-small"><img src="/assets/icons/arcade.svg" alt="" /> Ema’s <b>Arcade</b></span>
  ) : (
    <div className="brand-logo" role="img" aria-label="Ema's Christmas Arcade">
      <div className="logo-ema"><Sparkles aria-hidden="true" /> EMA’S <Sparkles aria-hidden="true" /></div>
      <div className="logo-christmas" data-text="CHRISTMAS">CHRISTMAS</div>
      <div className="logo-arcade">ARCADE</div>
    </div>
  )
}
