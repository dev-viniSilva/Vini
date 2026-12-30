import { defineConfig, loadEnv, type Plugin } from 'vite'

// No "npm run dev" não existe Vercel, então este plugin roda api/contact.ts localmente.
function contactApi(): Plugin {
  return {
    name: 'contact-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const name of ['RESEND_API_KEY', 'CONTACT_TO', 'CONTACT_FROM']) {
        if (env[name]) process.env[name] = env[name]
      }
      server.middlewares.use('/api/contact', async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405, { Allow: 'POST' }).end()
          return
        }
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const { POST } = (await server.ssrLoadModule('/api/contact.ts')) as typeof import('./api/contact')
        const response = await POST(
          new Request(`http://${req.headers.host}/api/contact`, {
            method: 'POST',
            headers: Object.entries(req.headers).flatMap(([key, value]): [string, string][] => (typeof value === 'string' ? [[key, value]] : [])),
            body: Buffer.concat(chunks),
          }),
        )
        res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text())
      })
    },
  }
}

export default defineConfig({ plugins: [contactApi()] })
