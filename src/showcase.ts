import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector)

/** Celular 3D preso na tela: cada trecho da rolagem mostra um site real. */
export function buildShowcase(): void {
  const stage = document.querySelector<HTMLElement>('.showcase__stage')
  if (!stage) return
  const [phone] = all('.phone')
  const [screen] = all('.phone__screen')
  const pages = all('.phone__screen img')
  const shots = all('.shot')
  const glows = all('.glow')
  const caps = all('.cap')
  const pings = all('.ping')
  const wide = () => window.innerWidth >= 900
  // A cena é medida em em, então acompanha qualquer tamanho de tela.
  const em = (n: number) => () => n * parseFloat(getComputedStyle(stage).fontSize)
  const pick = (big: number, small: number) => () => em(wide() ? big : small)()
  const scrollPage = (i: number, part: number) => () => -(pages[i].offsetHeight - screen.offsetHeight) * part

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '.showcase', start: 'top 65%', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true },
  })

  const showCap = (i: number, at: number, until?: number) => {
    tl.fromTo(caps[i], { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, at)
    if (until) tl.to(caps[i], { autoAlpha: 0, y: -50, duration: 0.3, ease: 'power2.in' }, until)
  }
  // Janela do computador atrás do celular.
  const showShot = (i: number, at: number, until: number) => {
    tl.fromTo(
      shots[i],
      { x: pick(40, 30), y: pick(-6, -20), z: em(-60), rotationY: -50, opacity: 0 },
      { x: pick(-12, -4), y: pick(-9, -16), z: em(-24), rotationY: 20, opacity: 0.9, duration: 0.8, ease: 'power3.out' },
      at,
    )
    tl.to(shots[i], { x: pick(-15, -8), rotationY: 14, duration: until - at - 0.8 }, at + 0.8)
    // Sai para o fundo, sem passar por cima do texto.
    tl.to(shots[i], { x: 0, y: pick(-22, -26), z: em(-90), opacity: 0, duration: 0.4, ease: 'power2.in' }, until)
  }
  const glow = (i: number, at: number, until?: number) => {
    tl.fromTo(glows[i], { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'power2.out' }, at)
    if (until) tl.to(glows[i], { opacity: 0, scale: 1.15, duration: 0.7 }, until)
  }
  const shine = (at: number) => tl.fromTo('.phone__shine', { xPercent: -45 }, { xPercent: 45, duration: 0.9 }, at)
  // Troca de site no instante em que o celular está de perfil: ninguém vê a troca.
  const flip = (from: number, to: number, at: number, rest: number) => {
    tl.to(phone, { rotationY: 90, scale: 0.92, duration: 0.4, ease: 'power2.in' }, at)
    tl.set(pages[from], { opacity: 0 }, at + 0.4)
    tl.set(pages[to], { opacity: 1 }, at + 0.4)
    tl.set(phone, { rotationY: -90 }, at + 0.4)
    tl.to(phone, { rotationY: rest, scale: 1, duration: 0.6, ease: 'power3.out' }, at + 0.4)
  }

  tl.fromTo('.showcase__ring', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 1, ease: 'power3.out' }, 0)
  tl.to('.showcase__ring', { scale: 1.35, opacity: 0.35, duration: 6 }, 1)

  // 1. Barbearia
  glow(0, 0, 3)
  tl.fromTo(
    phone,
    { x: em(10), y: em(62), rotationX: 52, rotationY: -42, rotationZ: 16, scale: 0.75 },
    { x: pick(9, 5), y: 0, rotationX: 4, rotationY: -16, rotationZ: 2, scale: 1, duration: 1.2, ease: 'power3.out' },
    0,
  )
  shine(0.7)
  showShot(0, 0.7, 2.9)
  showCap(0, 0.6, 2.85)
  tl.fromTo(pages[0], { y: 0 }, { y: scrollPage(0, 1), duration: 1.9, ease: 'power1.inOut' }, 1.1)
  tl.to(phone, { rotationY: -8, rotationX: 0, duration: 1.8 }, 1.2)

  // 2. Limpeza
  flip(0, 1, 3, 14)
  glow(1, 3.1, 5.4)
  showShot(1, 3.3, 5.3)
  showCap(1, 3.3, 5.25)
  shine(3.5)
  tl.fromTo(pages[1], { y: 0 }, { y: scrollPage(1, 1), duration: 1.5, ease: 'power1.inOut' }, 3.9)
  tl.to(phone, { rotationY: 6, rotationZ: -2, duration: 1.4 }, 4)

  // 3. O pedido chega
  glow(2, 5.4)
  showCap(2, 5.5)
  tl.to(pages[1], { y: 0, duration: 0.8, ease: 'power2.inOut' }, 5.35)
  tl.to(phone, { x: pick(2, 0), rotationY: -22, rotationX: 8, rotationZ: 5, scale: 0.94, duration: 0.9, ease: 'power2.inOut' }, 5.4)
  const spots = [
    [pick(-15, -2.5), pick(-14, -15)],
    [pick(13, 2.5), pick(9, 12)],
  ]
  pings.forEach((ping, i) => {
    tl.fromTo(
      ping,
      { x: 0, y: em(8), z: em(4), scale: 0.4, rotationZ: i ? 10 : -10, opacity: 0 },
      { x: spots[i][0], y: spots[i][1], z: em(12), scale: 1, rotationZ: i ? 2 : -3, opacity: 1, duration: 0.6, ease: 'back.out(1.6)' },
      5.9 + i * 0.35,
    )
  })
  tl.to({}, { duration: 0.6 }, 7)

  // Flutua de leve, só enquanto está na tela.
  const float = gsap.to('.scene', { y: em(1.2), duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true })
  ScrollTrigger.create({
    trigger: '.showcase',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => (self.isActive ? float.play() : float.pause()),
  })
}

/** Só com mouse: a cena olha para o ponteiro e os cartões inclinam com uma luz. */
export function enablePointerEffects(): void {
  const scene = document.querySelector<HTMLElement>('.scene')
  const pin = document.querySelector<HTMLElement>('.showcase__pin')
  if (scene && pin) {
    const turnX = gsap.quickTo(scene, 'rotationX', { duration: 0.9, ease: 'power3' })
    const turnY = gsap.quickTo(scene, 'rotationY', { duration: 0.9, ease: 'power3' })
    pin.addEventListener('pointermove', (e) => {
      turnY((e.clientX / window.innerWidth - 0.5) * 14)
      turnX((0.5 - e.clientY / window.innerHeight) * 10)
    })
  }

  all('.card, .service, .form').forEach((el) => {
    const spot = document.createElement('span')
    spot.className = 'spot'
    el.classList.add('has-spot')
    el.append(spot)
    const x = gsap.quickTo(spot, 'x', { duration: 0.4, ease: 'power3' })
    const y = gsap.quickTo(spot, 'y', { duration: 0.4, ease: 'power3' })
    el.addEventListener('pointermove', (e) => {
      const box = el.getBoundingClientRect()
      x(e.clientX - box.left)
      y(e.clientY - box.top)
    })
  })

  // A foto dos projetos inclina; o cartão em si pertence à animação de rolagem.
  all('.card .card__visual').forEach((el) => {
    const card = el.parentElement as HTMLElement
    gsap.set(el, { transformPerspective: 900 })
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3' })
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3' })
    card.addEventListener('pointermove', (e) => {
      const box = card.getBoundingClientRect()
      ry(((e.clientX - box.left) / box.width - 0.5) * 9)
      rx((0.5 - (e.clientY - box.top) / box.height) * 7)
    })
    card.addEventListener('pointerleave', () => {
      rx(0)
      ry(0)
    })
  })
}

/** Baixa e decodifica as imagens da cena antes de aparecerem, para a rolagem não engasgar. */
export function prepareShowcase(): void {
  const load = () => {
    all('.showcase img, .card img').forEach((el) => {
      const img = el as HTMLImageElement
      img.loading = 'eager'
      img.decode().catch(() => {})
    })
  }
  if (document.readyState === 'complete') load()
  else window.addEventListener('load', load, { once: true })
}
