import { NextResponse, type NextRequest } from 'next/server'
import { webhookCallback } from 'grammy'
import { createDeKlinicBot, getAppBaseUrl, getBotUsername } from '@/lib/telegram-concierge'

export const dynamic = 'force-dynamic'

export async function GET() {
  const configured = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim())
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim())
  const webhookUrl = `${getAppBaseUrl()}/api/telegram/webhook`

  return NextResponse.json({
    ok: true,
    service: 'De Klinic Telegram + Gemini 4 Hydrogen Concierge Webhook',
    botUsername: getBotUsername(),
    telegramTokenConfigured: configured,
    geminiKeyConfigured: geminiConfigured,
    expectedWebhookUrl: webhookUrl,
    registerCommandHint: `curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" -d "url=${webhookUrl}"`,
  })
}

export async function POST(req: NextRequest) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  if (!token) {
    return NextResponse.json(
      { ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured yet.' },
      { status: 503 }
    )
  }

  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
  if (expectedSecret) {
    const headerSecret = req.headers.get('x-telegram-bot-api-secret-token')
    if (headerSecret !== expectedSecret) {
      return NextResponse.json({ ok: false, error: 'Invalid webhook secret.' }, { status: 401 })
    }
  }

  const bot = createDeKlinicBot(token)
  const handleUpdate = webhookCallback(bot, 'std/http')
  return handleUpdate(req)
}
