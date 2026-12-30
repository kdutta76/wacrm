import { describe, expect, it } from 'vitest'
import {
  getSetupStatus,
  hasSupabasePublicEnv,
  isConfiguredValue,
  upsertEnvContent,
  validateSetupPayload,
} from './config-status'

describe('setup config-status', () => {
  it('treats empty and .env.example placeholder values as unconfigured', () => {
    expect(isConfiguredValue('NEXT_PUBLIC_SUPABASE_URL', undefined)).toBe(false)
    expect(
      isConfiguredValue('NEXT_PUBLIC_SUPABASE_URL', 'https://your-project.supabase.co')
    ).toBe(false)
    expect(isConfiguredValue('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'your-anon-key')).toBe(false)
    expect(isConfiguredValue('SUPABASE_SERVICE_ROLE_KEY', 'your-service-role-key')).toBe(false)
    expect(isConfiguredValue('META_APP_SECRET', 'your-meta-app-secret')).toBe(false)
  })

  it('reports missing keys until all 4 required parameters are set', () => {
    const partial = getSetupStatus({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'real-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'your-service-role-key',
      META_APP_SECRET: '',
    })
    expect(partial.isConfigured).toBe(false)
    expect(partial.missingKeys).toEqual(['SUPABASE_SERVICE_ROLE_KEY', 'META_APP_SECRET'])
    expect(
      hasSupabasePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'real-anon-key',
      })
    ).toBe(true)

    const full = getSetupStatus({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'real-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'real-service-key',
      META_APP_SECRET: 'real-meta-secret',
    })
    expect(full.isConfigured).toBe(true)
    expect(full.missingKeys).toEqual([])
  })

  it('validates setup payload URLs and required fields', () => {
    const bad = validateSetupPayload({
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'your-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
      META_APP_SECRET: 'meta-secret',
    })
    expect(bad.valid).toBe(false)
    expect(bad.errors.NEXT_PUBLIC_SUPABASE_URL).toBeTruthy()
    expect(bad.errors.NEXT_PUBLIC_SUPABASE_ANON_KEY).toBeTruthy()

    const good = validateSetupPayload({
      NEXT_PUBLIC_SUPABASE_URL: 'https://myproj.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-123',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-456',
      META_APP_SECRET: 'meta-789',
    })
    expect(good.valid).toBe(true)
    expect(good.errors).toEqual({})
  })

  it('upserts keys in-place while preserving comments and appending new keys', () => {
    const base = [
      '# Header comment',
      'NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key',
      'OTHER_VAR=keep-me',
    ].join('\n')

    const updated = upsertEnvContent(base, {
      NEXT_PUBLIC_SUPABASE_URL: 'https://real.supabase.co',
      META_APP_SECRET: 'secret-123',
    })

    expect(updated).toContain('# Header comment')
    expect(updated).toContain('NEXT_PUBLIC_SUPABASE_URL=https://real.supabase.co')
    expect(updated).toContain('NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key')
    expect(updated).toContain('OTHER_VAR=keep-me')
    expect(updated).toContain('META_APP_SECRET=secret-123')
  })
})
