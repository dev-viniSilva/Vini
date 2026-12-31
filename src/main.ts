import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { icons } from './icons'
import { buildShowcase, enablePointerEffects, prepareShowcase } from './showcase'
import { applyLang, initialLang, t, type Lang } from './i18n'

gsap.registerPlugin(ScrollTrigger)

// No celular a barra de endereço some e volta ao rolar; isso não deve recalcular
// as animações (evita saltos). O toque continua com a rolagem nativa, que é a mais fluida.
ScrollTrigger.config({ ignoreMobileResize: true })

// Ao recarregar, começa sempre do topo, onde está a animação de entrada.
history.scrollRestoration = 'manual'
window.scrollTo(0, 0)

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
document.documentElement.classList.toggle('has-mouse', finePointer)

// ---------- Ícones ----------
function fillIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const svg = icons[el.dataset.icon ?? '']
    if (svg) el.innerHTML = svg
  })
}

const stack: [icon: string, name: string][] = [
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['react', 'React'],
  ['nodedotjs', 'Node.js'],
  ['html5', 'HTML'],
  ['css', 'CSS'],
  ['tailwindcss', 'Tailwind CSS'],
  ['fastify', 'Fastify'],
  ['sqlite', 'SQLite'],
  ['supabase', 'Supabase'],
  ['git', 'Git'],
  ['github', 'GitHub'],
  ['vite', 'Vite'],
]

function buildStack(): void {
  const host = document.getElementById('stack')
  if (!host) return
  // A faixa é duplicada para o loop infinito; a cópia fica escondida dos leitores de tela.
  const row = (hidden: boolean) =>
    `<ul class="stack__row"${hidden ? ' aria-hidden="true"' : ''}>${stack
      .map(([icon, name]) => `<li class="stack__item">${icons[icon]}<span>${name}</span></li>`)
      .join('')}</ul>`
  host.innerHTML = `<div class="stack__track">${row(false)}${row(true)}</div>`
}

// ---------- Texto palavra por palavra ----------
function splitWords(): void {
  document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
    const words = (el.textContent ?? '').trim().split(/\s+/)
    el.innerHTML = words.map((w) => `<span class="word">${w}</span>`).join(' ')
  })
}

// ---------- Rolagem suave ----------
let lenis: Lenis | null = null
if (!reduceMotion) {
  lenis = new Lenis({ anchors: true, lerp: 0.1, wheelMultiplier: 0.75 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis?.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

// ---------- Animações ligadas à rolagem ----------
function buildScroll(): gsap.Context {
  return gsap.context(() => {
    if (!reduceMotion) buildMotion()

    // Menu: destaca a seção atual (vale também com movimento reduzido).
    const groups: [string, string][] = [
      ['#showcase', 'work'],
      ['#work', 'work'],
      ['#services', 'services'],
      ['#about', 'about'],
      ['.journey', 'about'],
      ['#contact', 'contact'],
    ]
    groups.forEach(([selector, name]) => {
      ScrollTrigger.create({
        trigger: selector,
        start: 'top 55%',
        end: 'bottom 55%',
        onToggle: (self) => self.isActive && setActiveNav(name),
      })
    })
    ScrollTrigger.create({
      trigger: '.hero',
      start: 'top top',
      end: 'bottom 55%',
      onToggle: (self) => self.isActive && setActiveNav(''),
    })
  })
}

function buildMotion(): void {
    // Foto do hero afasta e escurece ao rolar.
    gsap.to('.hero__photo img', {
      scale: 1.12,
      opacity: 0.25,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    })

    // O texto do hero sobe mais devagar que a página.
    gsap.to('.hero__reveal, .hero__meta', {
      y: 90,
      opacity: 0,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: '25% top', end: 'bottom 15%', scrub: true },
    })

    buildShowcase()

    // "Sobre mim": cada palavra acende conforme a rolagem.
    gsap.fromTo(
      '.about .word',
      { opacity: 0.15 },
      {
        opacity: 1,
        stagger: 0.05,
        ease: 'none',
        scrollTrigger: { trigger: '.about', start: 'top 75%', end: 'bottom 60%', scrub: true },
      },
    )

    // Títulos: sobem por trás de uma linha.
    gsap.utils.toArray<HTMLElement>('.section__title, .contact__title, .services__title').forEach((el) => {
      gsap.from(el, {
        y: 70,
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 1.1,
        ease: 'expo.out',
        clearProps: 'clipPath',
        scrollTrigger: { trigger: el, start: 'top 92%' },
      })
    })

    // Cartões dos projetos: cada um desliza uma vez, no seu tempo, sem depender da velocidade da rolagem.
    gsap.utils.toArray<HTMLElement>('.card').forEach((el, i) => {
      const secondColumn = window.innerWidth >= 900 && i % 2 === 1
      gsap.from(el, {
        y: 70,
        scale: 0.97,
        opacity: 0,
        duration: 1.4,
        delay: secondColumn ? 0.14 : 0,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      })
    })

    gsap.utils.toArray<HTMLElement>('.journey__row, .service, .step, .services__cta, .form').forEach((el) => {
      gsap.from(el, {
        y: 40,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%' },
      })
    })

    // Linha do tempo: a barra laranja cresce com a rolagem.
    gsap.fromTo(
      '.journey__list',
      { '--p': 0 },
      {
        '--p': 1,
        ease: 'none',
        scrollTrigger: { trigger: '.journey__list', start: 'top 70%', end: 'bottom 60%', scrub: true },
      },
    )
}

function setActiveNav(name: string): void {
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((a) => {
    a.classList.toggle('is-active', a.dataset.nav === name)
  })
}

// ---------- Idioma ----------
let lang: Lang = initialLang()
let scrollCtx: gsap.Context | null = null

function setLang(next: Lang): void {
  lang = next
  scrollCtx?.revert()
  applyLang(lang)
  // A mensagem do formulário não usa data-i18n; limpa para não ficar no idioma antigo.
  const status = document.getElementById('form-status')
  if (status) {
    status.textContent = ''
    delete status.dataset.state
  }
  splitWords()
  scrollCtx = buildScroll()
  ScrollTrigger.refresh()
}

document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.lang as Lang
    if (next !== lang) setLang(next)
  })
})

// ---------- Menu do celular ----------
const menuButton = document.getElementById('menu-button')

function toggleMenu(open: boolean): void {
  menuButton?.setAttribute('aria-expanded', String(open))
  document.documentElement.classList.toggle('menu-open', open)
}

menuButton?.addEventListener('click', () => toggleMenu(menuButton.getAttribute('aria-expanded') !== 'true'))
document.getElementById('nav')?.addEventListener('click', () => toggleMenu(false))
document.addEventListener('pointerdown', (e) => {
  if (!(e.target as Element).closest('.topbar')) toggleMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || menuButton?.getAttribute('aria-expanded') !== 'true') return
  toggleMenu(false)
  menuButton.focus()
})

// ---------- Cursor (bolinha laranja que segue o mouse) ----------
const cursor = document.getElementById('cursor') as HTMLElement
const pointer = { x: -100, y: -100 }
const dot = { x: -100, y: -100 }

if (finePointer) {
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX
    pointer.y = e.clientY
  })

  gsap.ticker.add(() => {
    const ease = reduceMotion ? 1 : 0.2
    dot.x += (pointer.x - dot.x) * ease
    dot.y += (pointer.y - dot.y) * ease
    cursor.style.transform = `translate3d(${dot.x}px, ${dot.y}px, 0)`
  })
}

// ---------- Entrada do hero ao abrir a página ----------
function playHeroIntro(): void {
  const reveal = () => document.documentElement.classList.remove('is-loading')
  if (reduceMotion) {
    reveal()
    return
  }

  // Os from() abaixo já aplicam o estado inicial (invisível) ao serem criados;
  // só então o hero deixa de estar escondido, então nada pisca.
  gsap
    .timeline({ onStart: reveal })
    .from('.hero__photo img', { scale: 1.15, opacity: 0, duration: 1.6, ease: 'power3.out' }, 0)
    .from('.hero__title.reveal__front .line > span', { yPercent: 110, duration: 1, stagger: 0.09, ease: 'power4.out' }, 0.25)
    .from('.hero__meta > *', { y: 20, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.7)
    .from('.topbar, .side-social, .side-status', { opacity: 0, duration: 0.8 }, 0.8)
}

// ---------- Formulário (api/contact.ts envia pelo Resend) ----------
const form = document.getElementById('contact-form') as HTMLFormElement
const formDone = document.getElementById('form-done') as HTMLElement
const statusEl = document.getElementById('form-status') as HTMLElement
const required = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]'))

// "Pedir orçamento" já marca o serviço escolhido.
document.querySelectorAll<HTMLAnchorElement>('[data-service]').forEach((a) => {
  a.addEventListener('click', () => {
    const choice = form.querySelector<HTMLInputElement>(`input[name="topic"][value="${a.dataset.service}"]`)
    if (choice) choice.checked = true
  })
})

function checkField(field: HTMLInputElement | HTMLTextAreaElement): boolean {
  const ok = field.value.trim() !== '' && field.validity.valid
  field.setAttribute('aria-invalid', String(!ok))
  const error = document.getElementById(`e-${field.name}`)
  if (error) error.hidden = ok
  return ok
}

// Só corrige enquanto digita depois que o erro já apareceu.
required.forEach((field) => {
  field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') checkField(field)
  })
})

function showDone(done: boolean): void {
  form.hidden = done
  formDone.hidden = !done
  ScrollTrigger.refresh()
}

document.getElementById('form-again')?.addEventListener('click', () => {
  showDone(false)
  required[0].focus()
})

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const invalid = required.filter((field) => !checkField(field))
  if (invalid.length) {
    invalid[0].focus()
    return
  }

  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  const label = form.querySelector<HTMLElement>('.form__send-text')
  button?.setAttribute('disabled', '')
  if (label) label.textContent = t(lang, 'form.sending')
  statusEl.textContent = ''
  delete statusEl.dataset.state

  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
    })
    if (res.ok) {
      form.reset()
      showDone(true)
      formDone.focus()
    } else {
      statusEl.textContent = t(lang, res.status === 429 ? 'form.limit' : res.status === 503 ? 'form.off' : 'form.error')
      statusEl.dataset.state = 'error'
    }
  } catch {
    statusEl.textContent = t(lang, 'form.error')
    statusEl.dataset.state = 'error'
  } finally {
    button?.removeAttribute('disabled')
    if (label) label.textContent = t(lang, 'form.send')
  }
})

// ---------- Início ----------
fillIcons()
buildStack()
setLang(lang)
playHeroIntro()
prepareShowcase()
if (finePointer && !reduceMotion) enablePointerEffects()

// Modo de gravação: só existe no localhost, em /?record.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('record')) {
  import('./record').then(({ setupRecording }) => setupRecording(lenis))
}
