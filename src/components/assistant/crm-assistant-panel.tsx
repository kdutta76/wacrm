'use client'

import { useCallback, useEffect, useState } from 'react'
import { Sparkles, Send, X } from 'lucide-react'
import {
  BuiltinActionType,
  parseMessage,
  Renderer,
  type ActionEvent,
} from '@openuidev/react-lang'
import { ThemeProvider } from '@openuidev/react-ui'
import { library } from '@/lib/openui'

interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  source?: 'live' | 'sample'
}

const QUICK_PROMPTS = [
  "Show today's hot leads",
  'Show highest-value hot leads today',
  'Show waiting WhatsApp conversations',
]

function OpenUIReply({
  text,
  onAction,
}: {
  text: string
  onAction: (event: ActionEvent) => void
}) {
  const [hasUI, setHasUI] = useState(true)

  return (
    <>
      <Renderer
        response={text}
        library={library}
        isStreaming={false}
        onAction={onAction}
        onParseResult={(result) => setHasUI(Boolean(result?.root))}
      />
      {!hasUI && (
        <p className="text-sm text-foreground whitespace-pre-wrap">
          {parseMessage(text).content}
        </p>
      )}
    </>
  )
}

interface CrmAssistantPanelProps {
  open: boolean
  onClose: () => void
}

export function CrmAssistantPanel({ open, onClose }: CrmAssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const syncMode = () => {
      setIsDark(document.documentElement.getAttribute('data-mode') === 'dark')
    }
    syncMode()
    const observer = new MutationObserver(syncMode)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    })
    return () => observer.disconnect()
  }, [])

  const runPrompt = useCallback(async (promptText: string) => {
    const trimmed = promptText.trim()
    if (!trimmed) return

    setError(null)
    setLoading(true)
    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])

    try {
      const res = await fetch('/api/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not generate dashboard.')
        return
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.program,
          source: data.source,
        },
      ])
    } catch {
      setError('Network error while contacting CRM Assistant.')
    } finally {
      setLoading(false)
    }
  }, [])

  const handleAction = useCallback(
    (event: ActionEvent) => {
      if (event.type === BuiltinActionType.ContinueConversation) {
        void runPrompt(event.humanFriendlyMessage || "Show today's hot leads")
      } else if (event.type === BuiltinActionType.OpenUrl && event.params?.url) {
        window.open(String(event.params.url), '_blank', 'noopener,noreferrer')
      }
    },
    [runPrompt]
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    const next = input
    setInput('')
    void runPrompt(next)
  }

  if (!open) return null

  return (
    <aside
      aria-label="CRM Generative UI Assistant"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-border bg-background shadow-2xl"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">CRM Assistant</h2>
            <p className="text-xs text-muted-foreground">Powered by OpenUI Generative Dashboards</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close CRM Assistant"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-primary" />
            <h3 className="mt-3 text-base font-semibold text-foreground">
              Turn CRM questions into live dashboards
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Ask about today&apos;s hot leads, pipeline health, or waiting WhatsApp replies to
              render interactive cards and charts.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void runPrompt(q)}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ThemeProvider mode={isDark ? 'dark' : 'light'}>
            <div className="space-y-4">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-1.5">
                    <OpenUIReply text={msg.content} onAction={handleAction} />
                  </div>
                )
              )}
            </div>
          </ThemeProvider>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            Building live OpenUI dashboard…
          </div>
        )}

        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-border bg-background p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. Show today's hot leads..."
          className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          Ask
        </button>
      </form>
    </aside>
  )
}
