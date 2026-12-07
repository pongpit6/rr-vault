import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { useAutoSplitEmail } from '../lib/autoSplit'

/** invisible: splits K PLUS incomes by the Waterfall once they sync in (lib/autoSplit.js) */
export default function EmailSplitter() {
  const v = useVault()
  const put = useStore((s) => s.put)
  useAutoSplitEmail({ accounts: v.accounts, txns: v.txns, settings: v.settings, catById: v.catById, portfolioValue: v.portfolio.value, put })
  return null
}
