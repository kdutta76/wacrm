import { describe, expect, it } from 'vitest'
import { createParser } from '@openuidev/react-lang'
import { openuiChatLibrary } from '@openuidev/react-ui'
import {
  buildCrmAssistantProgram,
  DEMO_HOT_LEADS_SNAPSHOT,
} from './hot-leads-program'

describe('OpenUI CRM assistant program', () => {
  const parser = createParser(openuiChatLibrary.toJSONSchema(), 'Card')

  it('produces a valid OpenUI Lang program with cards, chart, and table for hot leads', () => {
    const program = buildCrmAssistantProgram(
      "Show today's hot leads",
      DEMO_HOT_LEADS_SNAPSHOT
    )
    const parsed = parser.parse(program)

    expect(parsed.root).not.toBeNull()
    expect(parsed.meta.incomplete).toBe(false)
    expect(parsed.meta.errors).toEqual([])
    expect(parsed.meta.unresolved).toEqual([])
    expect(parsed.meta.orphaned).toEqual([])
    expect(program).toContain('SnippetCardBlock')
    expect(program).toContain('BarChart')
    expect(program).toContain('Table')
  })

  it('sorts leads by highest deal value when asked for high-value leads', () => {
    const program = buildCrmAssistantProgram(
      'Show highest-value hot leads today',
      DEMO_HOT_LEADS_SNAPSHOT
    )
    const parsed = parser.parse(program)

    expect(parsed.root).not.toBeNull()
    expect(parsed.meta.errors).toEqual([])
    expect(program).toContain('Highest-Value Hot Leads Today')
    // Marcus Chen ($8,400) should appear before Priya Sharma ($6,200)
    expect(program.indexOf('Marcus Chen')).toBeLessThan(program.indexOf('Priya Sharma'))
  })
})
