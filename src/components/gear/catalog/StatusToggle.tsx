import type { MouseEvent } from 'react'
import type { CatalogProduct } from '../../../lib/gearReview'
import { useEditCatalogProduct } from '../../../hooks/useGearReview'

/** Verifies a product, or sends a verified one back to Needs review. */
export function StatusToggle({ product, onError, small = true }: { product: CatalogProduct; onError: (message: string) => void; small?: boolean }) {
  const edit = useEditCatalogProduct()
  const verified = product.status === 'verified'
  const toggle = (e: MouseEvent) => {
    e.stopPropagation()
    edit.mutate(
      { id: product._id, status: verified ? 'unverified' : 'verified' },
      { onError: () => onError(`Couldn't ${verified ? 'unverify' : 'verify'} ${product.brand} ${product.name} — try again.`) },
    )
  }
  return (
    <button type="button" disabled={edit.isPending} onClick={toggle} className={`btn ${small ? 'btn-sm' : ''} ${verified ? 'btn-ghost' : 'btn-primary'}`}>
      {edit.isPending ? '…' : verified ? 'Unverify' : 'Verify'}
    </button>
  )
}
