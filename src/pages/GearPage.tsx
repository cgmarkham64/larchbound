import { ComingSoon } from '../components/ui/ComingSoon'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function GearPage() {
  useDocumentTitle('Gear')
  return <ComingSoon label="Gear" />
}