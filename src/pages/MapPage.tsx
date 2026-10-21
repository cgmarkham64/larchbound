import { ComingSoon } from '../components/ui/ComingSoon'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function MapPage() {
  useDocumentTitle('Map')
  return <ComingSoon label="Map" />
}