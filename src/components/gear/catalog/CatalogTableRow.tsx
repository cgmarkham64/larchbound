import type { CatalogProduct } from '../../../lib/gearReview'
import { relativeTime } from '../../../lib/dates'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { IconGearCategory, ICON_MD } from '../../icons'
import { GEAR_CATEGORY_LABELS } from '../gear.constants'
import { CATALOG_COLUMN_META as COL, STATUS_TONES, catalogWeightText } from './catalogTable.helpers'
import { StatusToggle } from './StatusToggle'

const CELL_CLS = 'px-3 py-2.5 truncate'

interface Props {
  product: CatalogProduct
  /** Pending suggestions for it — flagged in the Status column. */
  suggestionCount: number
  onOpen: (product: CatalogProduct) => void
  onError: (message: string) => void
}

// The whole row opens the edit dialog; the name is a button so keyboard users can reach it.
export function CatalogTableRow({ product, suggestionCount, onOpen, onError }: Props) {
  const sys = useUnitSystem()
  return (
    <tr onClick={() => onOpen(product)} className="border-t border-surface-2 cursor-pointer hover:bg-surface-2/60 transition-colors">
      <td className={`${CELL_CLS} ${COL.name.cls}`}>
        <button type="button" title={product.name} className="max-w-full truncate text-left font-semibold text-text cursor-pointer hover:text-amber">{product.name}</button>
        {product.source === 'ai' && <span className="ml-2 font-mono text-label tracking-[0.08em] uppercase text-text-dim">AI</span>}
      </td>
      <td title={product.brand} className={`${CELL_CLS} ${COL.brand.cls} text-text-mid`}>{product.brand}</td>
      <td className={`${CELL_CLS} ${COL.category.cls} text-text-mid`}>
        <span className="inline-flex items-center gap-1.5"><IconGearCategory category={product.category} size={ICON_MD} />{GEAR_CATEGORY_LABELS[product.category]}</span>
      </td>
      <td title={product.variants.map((v) => v.label).join(' · ')} className={`${CELL_CLS} ${COL.weight.cls} font-mono text-fine`}>{catalogWeightText(product, sys)}</td>
      <td className={`${CELL_CLS} ${COL.status.cls} font-mono text-label tracking-[0.08em] uppercase`}>
        <span className={STATUS_TONES[product.status]}>{product.status}</span>
        {suggestionCount > 0 && <span className="block text-amber normal-case tracking-normal">{suggestionCount === 1 ? '1 suggestion' : `${suggestionCount} suggestions`}</span>}
      </td>
      <td className={`${CELL_CLS} ${COL.owners.cls} font-mono text-fine text-text-mid`}>{product.owners || ''}</td>
      <td className={`${CELL_CLS} ${COL.addedBy.cls} text-text-mid`}>{product.addedBy}</td>
      <td className={`${CELL_CLS} ${COL.added.cls} font-mono text-label text-text-dim`}>{product.createdAt && relativeTime(product.createdAt)}</td>
      <td className={`${CELL_CLS} w-28 text-right`}><StatusToggle product={product} onError={onError} /></td>
    </tr>
  )
}
