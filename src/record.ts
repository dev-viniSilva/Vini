import type Lenis from 'lenis'

// Só no localhost, em /?record: rolagem automática em tela cheia para gravar vídeos.
// Espaço começa (ou recomeça), Esc para.

/** [segundo, posição na página] */
function points(): [number, number][] {
  const h = window.innerHeight
  const top = (selector: string) => (document.querySelector(selector)?.getBoundingClientRect().top ?? 0) + window.scrollY
  const show = top('.showcase')
  const end = show + (document.querySelector('.showcase') as HTMLElement).offsetHeight - h
  const cards = Array.from(document.querySelectorAll('.card'))
  const lastCard = cards[cards.length - 1].getBoundingClientRect().bottom + window.scrollY - h * 0.85
  const services = document.querySelector('.services__grid')!.getBoundingClientRect()
  const path: [number, number][] = [
    [0, 0],
    [1.8, 0],
    [4, show],
    [9, show + (end - show) * 0.42],
    [13, show + (end - show) * 0.72],
    [16.5, end],
  ]
  // Depois do celular: velocidade calma e igual em qualquer tela, para dar tempo de ler.
  const speed = h * 0.12
  const last = Math.max(top('.services') + 60, services.bottom + window.scrollY - h * 0.85)
  for (const y of [top('.work') - 40, lastCard, top('.services') - 40, last]) {
    const [time, from] = path[path.length - 1]
    if (y > from) path.push([time + (y - from) / speed, y])
  }
  path.push([path[path.length - 1][0] + 2, last])
  return path
}

/** Curva suave que passa por todos os pontos sem voltar para trás. */
function smoothPath(p: [number, number][]): (t: number) => number {
  const slope = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0]))
  const m = p.map((_, i) => {
    const a = slope[i - 1], b = slope[i]
    return a === undefined || b === undefined || a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return (t) => {
    if (t <= p[0][0]) return p[0][1]
    const i = p.findIndex((q) => t < q[0]) - 1
    if (i < 0) return p[p.length - 1][1]
    const d = p[i + 1][0] - p[i][0], s = (t - p[i][0]) / d, s2 = s * s, s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * p[i][1] + (s3 - 2 * s2 + s) * d * m[i] + (3 * s2 - 2 * s3) * p[i + 1][1] + (s3 - s2) * d * m[i + 1]
  }
}

export function setupRecording(lenis: Lenis | null): void {
  document.head.insertAdjacentHTML(
    'beforeend',
    `<style>html{scrollbar-width:none}*{cursor:none!important}.cursor,.spot{display:none!important}
    .record-hint{position:fixed;left:50%;bottom:32px;z-index:99;translate:-50% 0;padding:14px 22px;border-radius:99px;background:#f0ece2;color:#0d0d0d;font:600 16px Inter,sans-serif;white-space:nowrap}</style>`,
  )
  const hint = document.createElement('p')
  hint.className = 'record-hint'
  hint.textContent = 'Press Space to start. Esc to stop.'
  document.body.append(hint)

  const path = () => {
    const p = points()
    return { duration: p[p.length - 1][0], at: smoothPath(p) }
  }
  // Usado pelo script que gera o vídeo.
  Object.assign(window, { __recordPath: path })

  let run = 0
  const stop = () => {
    run++
    lenis?.start()
    hint.hidden = false
  }
  window.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') return stop()
    if (e.code !== 'Space') return
    e.preventDefault()
    const id = ++run
    hint.hidden = true
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {})
    lenis?.stop()
    window.scrollTo(0, 0)
    // Tempo para a tela cheia assentar e para começar a gravar.
    await new Promise((done) => setTimeout(done, 3000))
    if (id !== run) return
    const { duration, at } = path()
    const begin = performance.now()
    const frame = (now: number) => {
      if (id !== run) return
      const t = (now - begin) / 1000
      window.scrollTo(0, at(t))
      if (t < duration + 1) requestAnimationFrame(frame)
      else stop()
    }
    requestAnimationFrame(frame)
  })
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) stop()
  })
}
