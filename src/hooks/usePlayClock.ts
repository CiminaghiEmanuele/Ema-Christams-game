import { useEffect, useRef, useState } from 'react'

export function usePlayClock(paused: boolean) {
  const active = useRef({ total: 0, start: null as number | null })
  const [ms, setMs] = useState(0)
  useEffect(() => {
    if (paused) return
    active.current.start = performance.now()
    const timer = window.setInterval(() => setMs(readClock(active.current)), 120)
    const state = active.current
    return () => {
      window.clearInterval(timer)
      state.total = readClock(state)
      state.start = null
    }
  }, [paused])
  return { ms, now: () => readClock(active.current) }
}

function readClock(clock: { total: number; start: number | null }) {
  return Math.floor(clock.total + (clock.start === null ? 0 : performance.now() - clock.start))
}
