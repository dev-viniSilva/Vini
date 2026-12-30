# Portfólio do Vini

Vite + TypeScript, GSAP e Lenis. O formulário usa `api/contact.ts` (Vercel Function) e o [Resend](https://resend.com).

```bash
npm run dev     # site e /api/contact em http://localhost:5173
npm test        # testes do envio de e-mail (não envia nada de verdade)
npm run build
```

Os textos em inglês e português ficam em `src/i18n.ts`.

## E-mail do formulário

Configure em Vercel > Settings > Environment Variables (Production) e faça um novo deploy:

| Variável | Valor |
|---|---|
| `RESEND_API_KEY` | Chave do Resend com permissão **Sending access**. Marque como Sensitive. |
| `CONTACT_TO` | E-mail que recebe as mensagens. |
| `CONTACT_FROM` | Opcional. Só depois de verificar um domínio no Resend. |

Sem domínio verificado, o Resend só entrega no e-mail da própria conta, então `CONTACT_TO` precisa ser esse e-mail.

A chave nunca vai para o git nem para uma variável `VITE_`, que é pública.

O limite de envios no código vale por instância da função. Para um limite global, crie uma regra em
Vercel > Firewall: caminho `/api/contact`, Rate Limit, 5 pedidos por 10 minutos por IP.
