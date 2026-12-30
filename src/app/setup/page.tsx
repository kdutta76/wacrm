import { getSetupStatus } from '@/lib/setup/config-status'
import { SetupWizard } from '@/components/setup/setup-wizard'

export const dynamic = 'force-dynamic'

export default function SetupPage() {
  const status = getSetupStatus()

  return (
    <main className="min-h-screen bg-background px-4 py-12">
      <SetupWizard initialConfigured={status.isConfigured} params={status.params} />
    </main>
  )
}
