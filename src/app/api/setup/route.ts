import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import {
  getSetupStatus,
  isConfiguredValue,
  upsertEnvContent,
  validateSetupPayload,
} from '@/lib/setup/config-status'

export const runtime = 'nodejs'

export async function GET() {
  return NextResponse.json(getSetupStatus())
}

export async function POST(request: Request) {
  const currentStatus = getSetupStatus()
  if (currentStatus.isConfigured) {
    return NextResponse.json(
      {
        error:
          'This instance is already configured. Update .env.local directly or run `npm run setup` locally.',
      },
      { status: 403 }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const validation = validateSetupPayload(body)
  if (!validation.valid) {
    return NextResponse.json(
      { error: 'Please fix the highlighted fields.', errors: validation.errors },
      { status: 400 }
    )
  }

  const rootDir = process.cwd()
  const envLocalPath = join(rootDir, '.env.local')
  const envExamplePath = join(rootDir, '.env.example')

  const baseContent = existsSync(envLocalPath)
    ? readFileSync(envLocalPath, 'utf8')
    : existsSync(envExamplePath)
      ? readFileSync(envExamplePath, 'utf8')
      : ''

  const updates: Record<string, string> = { ...validation.values }

  const existingEncKeyMatch = baseContent.match(/^\s*ENCRYPTION_KEY\s*=\s*(.+)\s*$/m)
  const existingEncKey = existingEncKeyMatch?.[1]?.trim() || process.env.ENCRYPTION_KEY
  if (!isConfiguredValue('ENCRYPTION_KEY', existingEncKey)) {
    updates.ENCRYPTION_KEY = randomBytes(32).toString('hex')
  }

  try {
    const nextContent = upsertEnvContent(baseContent, updates)
    writeFileSync(envLocalPath, nextContent, { encoding: 'utf8', mode: 0o600 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to write .env.local'
    return NextResponse.json(
      {
        error: `Failed to write .env.local (${message}). If running in a read-only container, set these environment variables in your host or docker-compose.yml.`,
      },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    restartRequired: true,
    message:
      'Saved setup parameters to .env.local. Restart the server (`npm run dev` or container restart) to apply them.',
  })
}
