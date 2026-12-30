import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  buildCrmAssistantProgram,
  DEMO_HOT_LEADS_SNAPSHOT,
  type CrmAssistantSnapshot,
  type HotLeadRecord,
} from '@/lib/assistant/hot-leads-program'

interface DealRow {
  id: string
  title: string | null
  value: number | null
  updated_at: string | null
  stage: { name: string } | { name: string }[] | null
  contact: { name: string | null; phone: string } | { name: string | null; phone: string }[] | null
}

function firstOf<T>(v: T | T[] | null | undefined): T | null {
  if (!v) return null
  return Array.isArray(v) ? (v[0] ?? null) : v
}

export async function POST(request: Request) {
  let prompt = "Show today's hot leads"
  try {
    const body = (await request.json()) as { prompt?: unknown }
    if (typeof body.prompt === 'string' && body.prompt.trim()) {
      prompt = body.prompt.trim().slice(0, 500)
    }
  } catch {
    // Use default prompt when body is empty
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let snapshot: CrmAssistantSnapshot = DEMO_HOT_LEADS_SNAPSHOT

  try {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)

    const [dealsRes, openConvsRes] = await Promise.all([
      supabase
        .from('deals')
        .select('id, title, value, updated_at, stage:pipeline_stages(name), contact:contacts(name, phone)')
        .order('value', { ascending: false, nullsFirst: false })
        .limit(25),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open'),
    ])

    const deals = (dealsRes.data ?? []) as unknown as DealRow[]
    if (deals.length > 0) {
      const stageMap = new Map<string, { leads: number; value: number }>()
      const topLeads: HotLeadRecord[] = []
      let totalValue = 0

      for (const deal of deals) {
        const stageName = firstOf(deal.stage)?.name || 'Unstaged'
        const contact = firstOf(deal.contact)
        const value = Number(deal.value ?? 0)
        totalValue += value

        const bucket = stageMap.get(stageName) ?? { leads: 0, value: 0 }
        bucket.leads += 1
        bucket.value += value
        stageMap.set(stageName, bucket)

        if (topLeads.length < 6) {
          const isToday = deal.updated_at ? new Date(deal.updated_at) >= startOfToday : false
          topLeads.push({
            name: contact?.name || deal.title || contact?.phone || 'Unnamed lead',
            phone: contact?.phone || '—',
            stage: stageName,
            value,
            score: Math.min(99, Math.max(65, Math.round(70 + (value > 0 ? Math.min(25, value / 400) : 5) + (isToday ? 4 : 0)))),
            lastActivity: isToday ? 'Active today' : 'Recent pipeline update',
          })
        }
      }

      const avgScore =
        topLeads.length > 0
          ? Math.round(topLeads.reduce((sum, l) => sum + l.score, 0) / topLeads.length)
          : 0

      snapshot = {
        source: 'live',
        dateLabel: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        hotLeadsCount: deals.length,
        totalPipelineValue: totalValue,
        unreadConversations: openConvsRes.count ?? 0,
        avgLeadScore: avgScore,
        stageBreakdown: [...stageMap.entries()].map(([stage, stats]) => ({
          stage,
          leads: stats.leads,
          valueK: Number((stats.value / 1000).toFixed(1)),
        })),
        topLeads,
      }
    }
  } catch {
    // Fall back gracefully to sample snapshot when tables are not yet seeded
  }

  const program = buildCrmAssistantProgram(prompt, snapshot)

  return NextResponse.json({
    program,
    source: snapshot.source,
    generatedAt: new Date().toISOString(),
  })
}
