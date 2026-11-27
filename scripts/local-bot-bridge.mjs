import fs from 'node:fs'
import path from 'node:path'

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    const val = line.slice(eqIndex + 1).trim()
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

loadEnvLocal()

const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3050').replace(/\/$/, '')
const webhookUrl = `${baseUrl}/api/telegram/webhook`
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim()

if (!token) {
  console.error('Missing TELEGRAM_BOT_TOKEN in .env.local')
  process.exit(1)
}

async function startBridge() {
  const delRes = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`)
  const delJson = await delRes.json()
  console.log('Cleared remote webhook for local polling:', delJson.ok)
  console.log(`Forwarding Telegram updates -> ${webhookUrl}`)

  let offset = 0
  while (true) {
    try {
      const pollUrl = `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}`
      const res = await fetch(pollUrl)
      const data = await res.json()

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = update.update_id + 1
          const headers = { 'Content-Type': 'application/json' }
          if (secret) headers['x-telegram-bot-api-secret-token'] = secret

          const forward = await fetch(webhookUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(update),
          })
          console.log(`Forwarded update_id=${update.update_id} -> HTTP ${forward.status}`)
        }
      }
    } catch (err) {
      console.error('Polling error:', err instanceof Error ? err.message : err)
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}

startBridge()
