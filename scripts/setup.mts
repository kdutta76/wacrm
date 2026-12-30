import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import {
  REQUIRED_SETUP_PARAMS,
  isConfiguredValue,
  upsertEnvContent,
  validateSetupPayload,
  type SetupParamKey,
} from '../src/lib/setup/config-status.ts'

function parseEnvFile(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (match) {
      result[match[1]] = match[2]
    }
  }
  return result
}

async function main() {
  const rootDir = process.cwd()
  const envLocalPath = join(rootDir, '.env.local')
  const envExamplePath = join(rootDir, '.env.example')

  const baseContent = existsSync(envLocalPath)
    ? readFileSync(envLocalPath, 'utf8')
    : existsSync(envExamplePath)
      ? readFileSync(envExamplePath, 'utf8')
      : ''

  const existing = parseEnvFile(baseContent)

  console.log('\nWhatsApp CRM — First-Run Setup')
  console.log('Enter the required parameters for this deployment (saved to .env.local).\n')

  const rl = createInterface({ input, output })
  const collected: Record<SetupParamKey, string> = {
    NEXT_PUBLIC_SUPABASE_URL: '',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    META_APP_SECRET: '',
  }

  try {
    for (const param of REQUIRED_SETUP_PARAMS) {
      const current = existing[param.key]
      const hasExisting = isConfiguredValue(param.key, current)
      const hint = hasExisting
        ? param.secret
          ? ' [press Enter to keep current value]'
          : ` [current: ${current}]`
        : ''

      while (true) {
        console.log(`${param.label} (${param.key})`)
        console.log(`  ${param.description}`)
        const answer = (await rl.question(`  Value${hint}: `)).trim()
        const finalVal = answer || (hasExisting ? current : '')

        const check = validateSetupPayload({ ...collected, [param.key]: finalVal })
        if (!check.errors[param.key]) {
          collected[param.key] = finalVal
          console.log('')
          break
        }
        console.log(`  Error: ${check.errors[param.key]}\n`)
      }
    }
  } finally {
    rl.close()
  }

  const updates: Record<string, string> = { ...collected }
  if (!isConfiguredValue('ENCRYPTION_KEY', existing.ENCRYPTION_KEY)) {
    updates.ENCRYPTION_KEY = randomBytes(32).toString('hex')
    console.log('Generated a new 64-character hex ENCRYPTION_KEY.')
  }

  const nextContent = upsertEnvContent(baseContent, updates)
  writeFileSync(envLocalPath, nextContent, { encoding: 'utf8', mode: 0o600 })

  console.log('\nSaved setup parameters to .env.local.')
  console.log('Next step: run `npm run dev` (or restart your running server).\n')
}

main().catch((err) => {
  console.error('Setup failed:', err)
  process.exit(1)
})
