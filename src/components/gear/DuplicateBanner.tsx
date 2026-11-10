import type { GearProduct } from '../../lib/gear'
import { IconInfo } from '../icons'

interface Props {
  duplicates: GearProduct[]
  /** The catalog has exactly this brand + name, which can't be added twice. */
  exact: boolean
  onUse: (product: GearProduct) => void
}

// Products already in the catalog that look like (or are) the one being added.
export function DuplicateBanner({ duplicates, exact, onUse }: Props) {
  return (
    <div role="status" className="flex flex-col gap-2 px-3.5 py-3 rounded-md border border-sky-border bg-sky-dim">
      <div className="flex items-center gap-2 text-body-sm">
        <span className="text-sky"><IconInfo /></span>
        {exact ? (
          <span>
            <span className="font-semibold">It's already in the catalog.</span>
            <span className="text-text-mid"> Use it, or change the name if yours is a different product.</span>
          </span>
        ) : (
          <span>
            <span className="font-semibold">Is it one of these?</span>
            <span className="text-text-mid"> Using an existing entry keeps one per product. If yours is different, save again.</span>
          </span>
        )}
      </div>
      <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
        {duplicates.map((product) => (
          <li key={product._id} className="flex items-center gap-3">
            <span className="flex-1 text-body-sm">{product.brand} {product.name}</span>
            <button type="button" className="btn btn-sky btn-sm" onClick={() => onUse(product)}>Use this one</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
