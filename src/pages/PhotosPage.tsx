import { ComingSoon } from '../components/ui/ComingSoon'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function PhotosPage() {
  useDocumentTitle('Photos')
  return <ComingSoon label="Photos" />
}