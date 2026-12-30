export type SetupParamKey =
  | 'NEXT_PUBLIC_SUPABASE_URL'
  | 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
  | 'SUPABASE_SERVICE_ROLE_KEY'
  | 'META_APP_SECRET'

export interface SetupParamDefinition {
  key: SetupParamKey
  label: string
  description: string
  placeholder: string
  secret: boolean
}

export const REQUIRED_SETUP_PARAMS: readonly SetupParamDefinition[] = [
  {
    key: 'NEXT_PUBLIC_SUPABASE_URL',
    label: 'Supabase Project URL',
    description: 'Found in Supabase → Project Settings → API → Project URL.',
    placeholder: 'https://your-project.supabase.co',
    secret: false,
  },
  {
    key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    label: 'Supabase Anon Key',
    description: 'Public anon key from Supabase → Project Settings → API.',
    placeholder: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    secret: true,
  },
  {
    key: 'SUPABASE_SERVICE_ROLE_KEY',
    label: 'Supabase Service Role Key',
    description: 'Server-only key used by webhooks, automations, and API key auth.',
    placeholder: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    secret: true,
  },
  {
    key: 'META_APP_SECRET',
    label: 'Meta App Secret',
    description: 'From Meta for Developers → App Settings → Basic (verifies WhatsApp webhooks).',
    placeholder: '32-char Meta App Secret (or comma-separated list)',
    secret: true,
  },
] as const

const PLACEHOLDER_VALUES: Record<string, Set<string>> = {
  NEXT_PUBLIC_SUPABASE_URL: new Set([
    'https://your-project.supabase.co',
    'your-supabase-url',
  ]),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: new Set(['your-anon-key']),
  SUPABASE_SERVICE_ROLE_KEY: new Set(['your-service-role-key']),
  META_APP_SECRET: new Set(['your-meta-app-secret']),
  ENCRYPTION_KEY: new Set(['your-64-char-hex-key-here']),
}

export function isConfiguredValue(key: string, value: string | undefined): boolean {
  if (!value) return false
  const trimmed = value.trim()
  if (!trimmed) return false
  const placeholders = PLACEHOLDER_VALUES[key]
  if (placeholders && placeholders.has(trimmed)) return false
  return true
}

export function hasSupabasePublicEnv(
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    isConfiguredValue('NEXT_PUBLIC_SUPABASE_URL', env.NEXT_PUBLIC_SUPABASE_URL) &&
    isConfiguredValue('NEXT_PUBLIC_SUPABASE_ANON_KEY', env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  )
}

export function getSetupStatus(
  env: Record<string, string | undefined> = process.env
) {
  const params = REQUIRED_SETUP_PARAMS.map((param) => ({
    ...param,
    configured: isConfiguredValue(param.key, env[param.key]),
  }))
  const missingKeys = params.filter((p) => !p.configured).map((p) => p.key)

  return {
    isConfigured: missingKeys.length === 0,
    missingKeys,
    params,
  }
}

export function validateSetupPayload(input: Record<string, unknown>): {
  valid: boolean
  errors: Partial<Record<SetupParamKey, string>>
  values: Record<SetupParamKey, string>
} {
  const errors: Partial<Record<SetupParamKey, string>> = {}
  const values = {} as Record<SetupParamKey, string>

  for (const param of REQUIRED_SETUP_PARAMS) {
    const candidate = input[param.key]
    const raw = typeof candidate === 'string' ? candidate.trim() : ''
    values[param.key] = raw

    if (!isConfiguredValue(param.key, raw)) {
      errors[param.key] = `${param.label} is required.`
      continue
    }

    if (param.key === 'NEXT_PUBLIC_SUPABASE_URL') {
      try {
        const parsed = new URL(raw)
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          errors[param.key] = 'Must start with https:// or http://'
        }
      } catch {
        errors[param.key] = 'Must be a valid URL (e.g. https://xxxx.supabase.co).'
      }
    }

    if (/[\r\n]/.test(raw)) {
      errors[param.key] = 'Value must not contain line breaks.'
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values,
  }
}

export function upsertEnvContent(
  baseContent: string,
  updates: Record<string, string>
): string {
  const lines = baseContent ? baseContent.split(/\r?\n/) : []
  const remaining = new Map(Object.entries(updates))

  const nextLines = lines.map((line) => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=/)
    if (!match) return line
    const key = match[1]
    if (!remaining.has(key)) return line
    const value = remaining.get(key)!
    remaining.delete(key)
    return `${key}=${value}`
  })

  if (remaining.size > 0) {
    if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== '') {
      nextLines.push('')
    }
    for (const [key, value] of remaining.entries()) {
      nextLines.push(`${key}=${value}`)
    }
  }

  return nextLines.join('\n').replace(/\n*$/, '\n')
}
