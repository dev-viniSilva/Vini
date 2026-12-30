// Recebe o formulário de contato e envia por e-mail com o Resend (Vercel Function).
// A chave fica só no servidor (RESEND_API_KEY no painel da Vercel), nunca em variável VITE_.

const RESEND_URL = 'https://api.resend.com/emails'
const MAX_BODY_BYTES = 16 * 1024

const topics = {
  website: 'Full website',
  landing: 'One-page site',
  updates: 'Changes to a site',
  video: 'Short videos',
  ads: 'Online ads',
  job: 'Job offer',
  other: 'Something else',
} as const

type Contact = { name: string; email: string; phone: string; topic: keyof typeof topics; message: string }

const emailPattern = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]+$/

function reply(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}

// ---------- Limite de envios ----------
// Vale por instância da função: segura rajadas. O limite global fica no Firewall da Vercel (ver README).
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_IP = 5
const MAX_TOTAL = 30
const hits = new Map<string, number[]>()

function overLimit(key: string, max: number, now: number): boolean {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS)
  if (recent.length >= max) {
    hits.set(key, recent)
    return true
  }
  recent.push(now)
  hits.set(key, recent)
  return false
}

function dropExpired(now: number): void {
  for (const [key, times] of hits) {
    if (times.every((time) => now - time >= WINDOW_MS)) hits.delete(key)
  }
}

// ---------- Leitura e validação ----------
/** Lê o corpo e desiste assim que passa do limite de tamanho. */
async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}

/** Uma linha só: sem quebras, ninguém consegue forjar outras linhas do e-mail. */
function singleLine(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const clean = value.replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').trim()
  return clean && clean.length <= max ? clean : null
}

function parseContact(data: Record<string, unknown>): Contact | null {
  const name = singleLine(data.name, 100)
  const email = singleLine(data.email, 200)
  // Telefone é opcional: vazio passa. Só limita o tamanho, para aceitar formatos como "ext. 5".
  const phone = data.phone === undefined || data.phone === '' ? '' : singleLine(data.phone, 40)
  const topic = data.topic
  if (!name || !email || !emailPattern.test(email)) return null
  if (phone === null) return null
  if (typeof topic !== 'string' || !Object.hasOwn(topics, topic)) return null
  if (typeof data.message !== 'string') return null
  const message = data.message.replace(/[^\P{C}\n\t]/gu, '').trim()
  if (!message || message.length > 5000) return null
  return { name, email, phone, topic: topic as Contact['topic'], message }
}

// ---------- Envio ----------
async function sendEmail(contact: Contact, apiKey: string, to: string, from: string): Promise<boolean> {
  // Só texto puro: nada que o visitante digitar vira HTML.
  const body = JSON.stringify({
    from,
    to: [to],
    reply_to: contact.email,
    subject: `Website: ${topics[contact.topic]} - ${contact.name}`,
    text: `New message from your website\n\nName: ${contact.name}\nEmail: ${contact.email}\nPhone: ${contact.phone || '-'}\nNeeds: ${topics[contact.topic]}\n\nMessage:\n${contact.message}\n`,
  })

  // O mesmo pedido enviado duas vezes tem a mesma chave, então o Resend entrega uma vez só.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
  const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(RESEND_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `contact/${key}`,
        },
        body,
        signal: AbortSignal.timeout(4000),
      })
      await res.body?.cancel()
      if (res.ok) return true
      // Nunca registrar os dados do visitante nem a chave.
      console.error(JSON.stringify({ event: 'contact_failed', attempt, status: res.status }))
      if (res.status < 500 && res.status !== 429) return false
    } catch (error) {
      console.error(JSON.stringify({ event: 'contact_failed', attempt, error: error instanceof Error ? error.name : 'unknown' }))
    }
  }
  return false
}

export async function POST(request: Request): Promise<Response> {
  // Só aceita pedidos feitos pela própria página.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  const origin = request.headers.get('origin')
  if (!host || !origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    return reply(403, { error: 'forbidden' })
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415, { error: 'unsupported_type' })
  }

  const now = Date.now()
  dropExpired(now)
  // A Vercel define x-real-ip; o visitante não consegue falsificar.
  const ip = request.headers.get('x-real-ip') ?? 'unknown'
  if (overLimit(`ip:${ip}`, MAX_PER_IP, now)) return reply(429, { error: 'too_many_requests' })

  const text = await readBody(request)
  if (text === null) return reply(413, { error: 'too_large' })

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return reply(400, { error: 'invalid' })
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return reply(400, { error: 'invalid' })

  // Campo escondido que só robô preenche. Falha de forma visível, para nunca enganar uma pessoa real.
  if ((data as Record<string, unknown>).contactRef) return reply(400, { error: 'invalid' })

  const contact = parseContact(data as Record<string, unknown>)
  if (!contact) return reply(400, { error: 'invalid' })

  const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = process.env
  if (!RESEND_API_KEY || !CONTACT_TO) {
    console.error(JSON.stringify({ event: 'contact_failed', error: 'missing_config' }))
    return reply(503, { error: 'unavailable' })
  }
  if (overLimit('total', MAX_TOTAL, now)) return reply(429, { error: 'too_many_requests' })

  const from = CONTACT_FROM || 'Portfolio <onboarding@resend.dev>'
  return (await sendEmail(contact, RESEND_API_KEY, CONTACT_TO, from)) ? reply(200, { ok: true }) : reply(502, { error: 'send_failed' })
}
