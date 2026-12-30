'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import type { SetupParamKey } from '@/lib/setup/config-status'

interface SetupParamItem {
  key: SetupParamKey
  label: string
  description: string
  placeholder: string
  secret: boolean
  configured: boolean
}

interface SetupWizardProps {
  initialConfigured: boolean
  params: SetupParamItem[]
}

export function SetupWizard({ initialConfigured, params }: SetupWizardProps) {
  const [values, setValues] = useState<Record<SetupParamKey, string>>({
    NEXT_PUBLIC_SUPABASE_URL: '',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    META_APP_SECRET: '',
  })
  const [visible, setVisible] = useState<Partial<Record<SetupParamKey, boolean>>>({})
  const [errors, setErrors] = useState<Partial<Record<SetupParamKey, string>>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setServerError(null)
    setErrors({})
    setSubmitting(true)

    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.errors) setErrors(data.errors)
        setServerError(data.error || 'Could not save setup parameters.')
        return
      }
      setSavedMessage(data.message || 'Saved to .env.local. Please restart the server.')
    } catch {
      setServerError('Network error while saving setup parameters.')
    } finally {
      setSubmitting(false)
    }
  }

  if (initialConfigured) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border bg-card p-8 shadow-sm">
        <div className="flex items-center gap-3 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
          <h1 className="text-xl font-semibold text-foreground">Instance Already Configured</h1>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          All required Supabase and Meta WhatsApp setup parameters are configured. For security,
          existing credentials cannot be overwritten from the web UI. To change them later, edit{' '}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">.env.local</code> or run{' '}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">npm run setup</code> locally.
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    )
  }

  if (savedMessage) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border bg-card p-8 shadow-sm">
        <div className="flex items-center gap-3 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
          <h1 className="text-xl font-semibold text-foreground">Setup Parameters Saved</h1>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{savedMessage}</p>
        <div className="mt-4 rounded-lg bg-muted p-4 font-mono text-xs">
          npm run dev
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          After restarting, reload this page or go to{' '}
          <Link href="/login" className="underline">
            /login
          </Link>
          .
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl rounded-xl border bg-card p-8 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">WhatsApp CRM First-Run Setup</h1>
          <p className="text-sm text-muted-foreground">
            Enter your Supabase and Meta WhatsApp Business API credentials for this deployment.
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3.5 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Values are saved locally to gitignored <code className="font-mono">.env.local</code>, and
          a 64-character <code className="font-mono">ENCRYPTION_KEY</code> is generated
          automatically if missing. You can also configure these in the terminal with{' '}
          <code className="font-mono">npm run setup</code>.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {params.map((param) => {
          const isSecret = param.secret
          const isShown = Boolean(visible[param.key])
          return (
            <div key={param.key} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor={param.key} className="text-sm font-medium">
                  {param.label}
                </label>
                <span className="font-mono text-xs text-muted-foreground">{param.key}</span>
              </div>
              <p className="text-xs text-muted-foreground">{param.description}</p>
              <div className="relative">
                <input
                  id={param.key}
                  name={param.key}
                  type={isSecret && !isShown ? 'password' : 'text'}
                  required
                  autoComplete="off"
                  placeholder={param.placeholder}
                  value={values[param.key]}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [param.key]: e.target.value }))
                  }
                  className="w-full rounded-md border bg-background px-3 py-2 pr-10 font-mono text-sm outline-none ring-offset-background focus:ring-2 focus:ring-ring"
                />
                {isSecret && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisible((prev) => ({ ...prev, [param.key]: !prev[param.key] }))
                    }
                    aria-label={isShown ? `Hide ${param.key}` : `Show ${param.key}`}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {isShown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
              {errors[param.key] && (
                <p className="text-xs text-destructive">{errors[param.key]}</p>
              )}
            </div>
          )
        })}

        {serverError && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {serverError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? 'Saving to .env.local…' : 'Save Setup Parameters'}
        </button>
      </form>
    </div>
  )
}
