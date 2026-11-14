import type { UnverifiedProduct } from '../../../lib/gearReview'
import { relativeTime } from '../../../lib/dates'
import { isSafeExternalUrl } from '../../../lib/utils'
import { useEditCatalogProduct } from '../../../hooks/useGearReview'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { IconGearCategory, ICON_LG } from '../../icons'
import { SaveErrorAlert } from '../SaveErrorAlert'
import { useSaveError } from '../useSaveError'
import { GEAR_CATEGORY_LABELS } from '../gear.constants'
import { productWeightText } from './review.helpers'
import { REVIEW_META_CLS } from './review.constants'

// A product nobody has checked yet: its facts at a glance, then edit or verify.
export function UnverifiedProductRow({ product, onEdit }: { product: UnverifiedProduct; onEdit: () => void }) {
  const sys = useUnitSystem()
  const verify = useEditCatalogProduct()
  const { error, run } = useSaveError()
  const label = `${product.brand} ${product.name}`

  return (
    <li aria-label={label} className="flex flex-col gap-2 px-4 py-3 border-t border-border first:border-0">
      <div className="flex items-start gap-3">
        <span className="text-text-dim mt-0.5"><IconGearCategory category={product.category} size={ICON_LG} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-body"><span className="text-text-mid">{product.brand}</span> <span className="font-semibold">{product.name}</span></p>
          <p className="text-fine text-text-mid">
            {GEAR_CATEGORY_LABELS[product.category]} · <span className="font-mono">{productWeightText(product, sys)}</span>
            {product.volumeL != null && <> · {product.volumeL} L</>}
            {product.sidedness && <> · {product.sidedness}-sided</>}
          </p>
          <p className={REVIEW_META_CLS}>
            Added {relativeTime(product.createdAt)}{product.source === 'ai' && ' · AI pre-filled'}
            {product.link && isSafeExternalUrl(product.link) && (
              <> · <a href={product.link} target="_blank" rel="noopener noreferrer" className="text-amber hover:text-amber-hover">Maker's page ↗</a></>
            )}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button type="button" className="btn btn-ghost btn-sm" disabled={verify.isPending} onClick={onEdit}>Edit</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={verify.isPending} onClick={() => run(() => verify.mutateAsync({ id: product._id, verify: true }))}>
            {verify.isPending ? 'Verifying…' : 'Verify'}
          </button>
        </div>
      </div>
      <SaveErrorAlert error={error} />
    </li>
  )
}
