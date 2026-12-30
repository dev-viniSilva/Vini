import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { POST } from '../api/contact.ts'

const valid = { name: 'Maria', email: 'maria@example.com', phone: '(732) 555-0100', topic: 'website', message: 'Hello\nVini', contactRef: '' }
let ip = 0
let sent: { headers: Record<string, string>; body: Record<string, unknown> }[] = []

function mockResend(...statuses: number[]) {
  sent = []
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push({ headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) })
    return new Response('{}', { status: statuses[sent.length - 1] ?? 200 })
  }) as typeof fetch
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request('https://site.test/api/contact', {
      method: 'POST',
      headers: { host: 'site.test', origin: 'https://site.test', 'content-type': 'application/json', 'x-real-ip': `10.0.0.${ip}`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
}

beforeEach(() => {
  ip++
  console.error = () => {}
  process.env.RESEND_API_KEY = 'test-key'
  process.env.CONTACT_TO = 'inbox@example.com'
  delete process.env.CONTACT_FROM
  mockResend()
})

test('envia uma mensagem válida como texto puro', async () => {
  const res = await post(valid)
  assert.equal(res.status, 200)
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].body.to, ['inbox@example.com'])
  assert.equal(sent[0].body.reply_to, 'maria@example.com')
  assert.equal(sent[0].body.html, undefined)
  assert.match(sent[0].body.text as string, /Hello\nVini/)
  assert.match(sent[0].body.text as string, /Phone: \(732\) 555-0100/)
})

test('telefone é opcional e tem tamanho limitado', async () => {
  assert.equal((await post({ ...valid, phone: '' })).status, 200)
  assert.match(sent[0].body.text as string, /Phone: -/)
  assert.equal((await post({ ...valid, phone: '1'.repeat(41) })).status, 400)
  assert.equal((await post({ ...valid, phone: 5 })).status, 400)
})

test('aceita todos os assuntos do formulário', async () => {
  const html = readFileSync('index.html', 'utf8')
  const topics = [...html.matchAll(/name="topic" value="(\w+)"/g)].map((match) => match[1])
  assert.equal(topics.length, 7)
  for (const [i, topic] of topics.entries()) {
    assert.equal((await post({ ...valid, topic }, { 'x-real-ip': `10.1.0.${i}` })).status, 200, topic)
  }
})

test('recusa outra origem, outro tipo e robôs', async () => {
  assert.equal((await post(valid, { origin: 'https://evil.test' })).status, 403)
  assert.equal((await post(valid, { origin: 'null' })).status, 403)
  assert.equal((await post(valid, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post({ ...valid, contactRef: 'bot' })).status, 400)
  assert.equal(sent.length, 0)
})

test('recusa dados inválidos', async () => {
  for (const bad of ['{', '[]', { ...valid, name: ' ' }, { ...valid, email: 'a@b' }]) {
    assert.equal((await post(bad)).status, 400)
  }
  ip = 100
  for (const bad of [{ ...valid, email: 'a@b.com,c@d.com' }, { ...valid, topic: 'toString' }, { ...valid, message: 1 }, { ...valid, message: 'x'.repeat(5001) }]) {
    assert.equal((await post(bad)).status, 400)
  }
  assert.equal(sent.length, 0)
})

test('recusa corpo grande demais', async () => {
  assert.equal((await post({ ...valid, message: 'x'.repeat(20_000) })).status, 413)
})

test('quebras de linha no nome não forjam linhas do e-mail', async () => {
  await post({ ...valid, name: 'Maria\r\nBcc: x@y.com' })
  assert.equal(sent[0].body.subject, 'Website: Full website - Maria Bcc: x@y.com')
})

test('sem chave configurada responde 503 e não envia', async () => {
  delete process.env.RESEND_API_KEY
  assert.equal((await post(valid)).status, 503)
  assert.equal(sent.length, 0)
})

test('repete falha temporária com a mesma chave e não repete recusa', async () => {
  mockResend(500, 200)
  assert.equal((await post(valid)).status, 200)
  assert.equal(sent.length, 2)
  assert.equal(sent[0].headers['Idempotency-Key'], sent[1].headers['Idempotency-Key'])
  mockResend(403)
  assert.equal((await post(valid)).status, 502)
  assert.equal(sent.length, 1)
})

test('limita envios por IP', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await post(valid)).status, 200)
  assert.equal((await post(valid)).status, 429)
  assert.equal(sent.length, 5)
})
