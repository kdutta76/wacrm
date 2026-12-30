export interface HotLeadRecord {
  name: string
  phone: string
  stage: string
  value: number
  score: number
  lastActivity: string
}

export interface StageBucket {
  stage: string
  leads: number
  valueK: number
}

export interface CrmAssistantSnapshot {
  source: 'live' | 'sample'
  dateLabel: string
  hotLeadsCount: number
  totalPipelineValue: number
  unreadConversations: number
  avgLeadScore: number
  stageBreakdown: StageBucket[]
  topLeads: HotLeadRecord[]
}

export const DEMO_HOT_LEADS_SNAPSHOT: CrmAssistantSnapshot = {
  source: 'sample',
  dateLabel: 'Today (Sample CRM Data)',
  hotLeadsCount: 14,
  totalPipelineValue: 48600,
  unreadConversations: 6,
  avgLeadScore: 87,
  stageBreakdown: [
    { stage: 'New Inquiry', leads: 5, valueK: 9.2 },
    { stage: 'Qualified', leads: 4, valueK: 14.8 },
    { stage: 'Proposal', leads: 3, valueK: 15.6 },
    { stage: 'Negotiation', leads: 2, valueK: 9.0 },
  ],
  topLeads: [
    {
      name: 'Priya Sharma',
      phone: '+91 98201 44120',
      stage: 'Negotiation',
      value: 6200,
      score: 96,
      lastActivity: 'Asked for final invoice 8m ago',
    },
    {
      name: 'Marcus Chen',
      phone: '+1 415 555 0194',
      stage: 'Proposal',
      value: 8400,
      score: 92,
      lastActivity: 'Requested 25-seat quote 22m ago',
    },
    {
      name: 'Sofia Mendes',
      phone: '+55 11 98765 4321',
      stage: 'Proposal',
      value: 4900,
      score: 88,
      lastActivity: 'Confirmed demo slot for 3 PM',
    },
    {
      name: 'Liam O’Connor',
      phone: '+44 7700 900412',
      stage: 'Qualified',
      value: 5300,
      score: 84,
      lastActivity: 'Shared order requirements via WhatsApp',
    },
  ],
}

function q(value: string): string {
  return JSON.stringify(value.replace(/[\r\n]+/g, ' ').trim())
}

function formatCurrency(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`
}

export function buildCrmAssistantProgram(
  prompt: string,
  snapshot: CrmAssistantSnapshot
): string {
  const normalized = prompt.toLowerCase()
  const isInboxQuery =
    normalized.includes('inbox') ||
    normalized.includes('waiting') ||
    normalized.includes('unread') ||
    normalized.includes('conversation')
  const isHighValueQuery =
    normalized.includes('high-value') ||
    normalized.includes('high value') ||
    normalized.includes('highest-value') ||
    normalized.includes('highest value') ||
    normalized.includes('top value')

  const leads = isHighValueQuery
    ? [...snapshot.topLeads].sort((a, b) => b.value - a.value)
    : snapshot.topLeads

  const title = isInboxQuery
    ? 'Waiting WhatsApp Conversations'
    : isHighValueQuery
      ? 'Highest-Value Hot Leads Today'
      : "Today's Hot Leads"

  const subtitle =
    snapshot.source === 'sample'
      ? `${snapshot.dateLabel} · Connect Supabase & add deals for live numbers`
      : `${snapshot.dateLabel} · Live WhatsApp CRM snapshot`

  const stageLabels =
    snapshot.stageBreakdown.length > 0
      ? snapshot.stageBreakdown.map((s) => s.stage)
      : ['New Inquiry', 'Qualified', 'Proposal']

  const stageLeadCounts =
    snapshot.stageBreakdown.length > 0
      ? snapshot.stageBreakdown.map((s) => s.leads)
      : [0, 0, 0]

  const stageValuesK =
    snapshot.stageBreakdown.length > 0
      ? snapshot.stageBreakdown.map((s) => Number(s.valueK.toFixed(1)))
      : [0, 0, 0]

  const leadNames = leads.length > 0 ? leads.map((l) => l.name) : ['No active leads yet']
  const leadStages = leads.length > 0 ? leads.map((l) => l.stage) : ['—']
  const leadValues = leads.length > 0 ? leads.map((l) => l.value) : [0]
  const leadScores = leads.length > 0 ? leads.map((l) => l.score) : [0]
  const leadNotes = leads.length > 0 ? leads.map((l) => l.lastActivity) : ['Waiting for inbound WhatsApp messages']

  const lines = [
    'root = Card([header, kpiBlock, chartHeader, stageChart, tableHeader, leadsTable, actionButtons])',
    `header = CardHeader(${q(title)}, ${q(subtitle)})`,
    'kpiBlock = SnippetCardBlock([kpiHot, kpiValue, kpiUnread, kpiScore], "grid", true)',
    'kpiHot = SnippetCardItem("hot-leads", kpiHotLhs, kpiHotRhs)',
    'kpiHotLhs = IconText(kpiHotIcon, "neutral", "m", "Hot Leads Today", "Active high-intent contacts", false, "horizontal")',
    'kpiHotIcon = Icon("flame", "general")',
    `kpiHotRhs = BoldText("number", ${q(String(snapshot.hotLeadsCount))}, "today", "metric")`,
    'kpiValue = SnippetCardItem("pipeline-value", kpiValueLhs, kpiValueRhs)',
    'kpiValueLhs = IconText(kpiValueIcon, "neutral", "m", "Pipeline Value", "Open hot lead deals", false, "horizontal")',
    'kpiValueIcon = Icon("circle-dollar-sign", "finance")',
    `kpiValueRhs = BoldText("number", ${q(formatCurrency(snapshot.totalPipelineValue))}, "active", "metric")`,
    'kpiUnread = SnippetCardItem("unread-chats", kpiUnreadLhs, kpiUnreadRhs)',
    'kpiUnreadLhs = IconText(kpiUnreadIcon, "neutral", "m", "Needs Reply", "Open WhatsApp threads", false, "horizontal")',
    'kpiUnreadIcon = Icon("message-circle", "communication")',
    `kpiUnreadRhs = BoldText("number", ${q(String(snapshot.unreadConversations))}, "open", "metric")`,
    'kpiScore = SnippetCardItem("avg-score", kpiScoreLhs, kpiScoreRhs)',
    'kpiScoreLhs = IconText(kpiScoreIcon, "neutral", "m", "Avg. Lead Score", "Engagement intent", false, "horizontal")',
    'kpiScoreIcon = Icon("trending-up", "charts")',
    `kpiScoreRhs = BoldText("number", ${q(`${snapshot.avgLeadScore}/100`)}, "hot", "metric")`,
    'chartHeader = InlineHeader("Hot Leads by Pipeline Stage", "Lead count and deal value ($k) across stages")',
    'stageChart = BarChart(stageLabels, [leadCountSeries, stageValueSeries], "grouped", "Stage", "Count / $k")',
    `stageLabels = ${JSON.stringify(stageLabels)}`,
    `leadCountSeries = Series("Hot Leads", ${JSON.stringify(stageLeadCounts)})`,
    `stageValueSeries = Series("Value ($k)", ${JSON.stringify(stageValuesK)})`,
    'tableHeader = InlineHeader("Priority Follow-Ups", "Ranked by intent score and recent WhatsApp activity")',
    'leadsTable = Table([colLead, colStage, colValue, colScore, colActivity])',
    `colLead = Col("Lead", ${JSON.stringify(leadNames)}, "string")`,
    `colStage = Col("Stage", ${JSON.stringify(leadStages)}, "string")`,
    `colValue = Col("Value ($)", ${JSON.stringify(leadValues)}, "number")`,
    `colScore = Col("Score", ${JSON.stringify(leadScores)}, "number")`,
    `colActivity = Col("Latest WhatsApp Signal", ${JSON.stringify(leadNotes)}, "string")`,
    'actionButtons = Buttons([btnHighValue, btnInbox, btnRefresh], "row")',
    'btnHighValue = Button("Sort by Highest Value", @ToAssistant("Show highest-value hot leads today"), "primary")',
    'btnInbox = Button("Waiting Inbox Queue", @ToAssistant("Show waiting WhatsApp conversations"), "secondary")',
    'btnRefresh = Button("Refresh Hot Leads", @ToAssistant("Show today\'s hot leads"), "secondary")',
  ]

  return lines.join('\n')
}
