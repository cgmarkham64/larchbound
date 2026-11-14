import { useState } from 'react'
import type { CatalogProduct, GearSuggestion } from '../../../lib/gearReview'
import { relativeTime } from '../../../lib/dates'
import { isSafeExternalUrl } from '../../../lib/utils'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../lib/units'
import { Modal } from '../../ui/Modal'
import { IconGearCategory, IconX, ICON_LG } from '../../icons'
import { ProductEditDialog } from '../ProductEditDialog'
import { SaveErrorAlert } from '../SaveErrorAlert'
import { GEAR_CATEGORY_LABELS } from '../gear.constants'
import { STATUS_TONES } from './catalogTable.helpers'
import { StatusToggle } from './StatusToggle'
import { SuggestionCard } from './SuggestionCard'
import { AiCheckPanel } from './AiCheckPanel'

const META_CLS = 'font-mono text-label tracking-[0.08em] text-text-dim'

/** What the catalog says about it: sizes and weights, volume, type, and where it came from. */
function ProductFacts({ product }: { product: CatalogProduct }) {
  const sys = useUnitSystem()
  const sizes = product.variants.length
    ? product.variants.map((v) => `${v.label} ${fmtItemWeight(v.weightGrams, sys)}`).join(' · ')
    : fmtItemWeight(product.weightGrams, sys)
  return (
    <div className="flex flex-col gap-1.5 text-body-sm">
      <p><span className="text-text-mid">{product.variants.length ? 'Sizes' : 'Weight'}</span> <span className="font-mono">{sizes}</span></p>
      {(product.volumeL != null || product.sidedness) && (
        <p className="text-text-mid">{[product.volumeL != null && `${product.volumeL} L`, product.sidedness && `${product.sidedness}-sided`].filter(Boolean).join(' · ')}</p>
      )}
      <p className={META_CLS}>
        Added by {product.addedBy ?? 'someone'}{product.createdAt && ` · ${relativeTime(product.createdAt)}`}
        {product.source === 'ai' && ' · AI pre-filled'} · {product.owners === 1 ? '1 owner' : `${product.owners} owners`}
        {product.link && isSafeExternalUrl(product.link) && (
          <> · <a href={product.link} target="_blank" rel="noopener noreferrer" className="text-amber hover:text-amber-hover">Maker's page ↗</a></>
        )}
      </p>
    </div>
  )
}

// One catalog product for an admin: its facts, any suggested corrections to approve or reject, and edit / verify.
export function CatalogProductDialog({ product, suggestions, onClose }: { product: CatalogProduct; suggestions: GearSuggestion[]; onClose: () => void }) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = `${product.brand} ${product.name}`

  return (
    <>
      <Modal label={label} onClose={onClose} backdropClassName="p-6 bg-(--color-scrim)" panelClassName="bg-surface border border-border-mid rounded-xl w-full max-w-150 shadow-2xl flex flex-col max-h-full">
        <div className="flex items-start gap-3 px-5.5 py-4 border-b border-border">
          <span className="text-amber mt-1"><IconGearCategory category={product.category} size={ICON_LG} /></span>
          <div className="flex-1 min-w-0">
            <div className={`${META_CLS} uppercase`}>
              {product.brand} · {GEAR_CATEGORY_LABELS[product.category]} · <span className={STATUS_TONES[product.status]}>{product.status}</span>
            </div>
            <h2 className="font-heading text-h2 font-extrabold">{product.name}</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="btn btn-ghost btn-sm"><IconX /></button>
        </div>

        <div className="overflow-y-auto px-5.5 py-5 flex flex-col gap-4">
          <ProductFacts product={product} />
          <SaveErrorAlert error={error} />
          <AiCheckPanel product={product} />
          {suggestions.length > 0 && (
            <section aria-label="Suggested corrections" className="flex flex-col gap-3">
              <h3 className="font-heading text-sub font-bold">Suggested {suggestions.length === 1 ? 'correction' : `corrections (${suggestions.length})`}</h3>
              <p className="text-fine text-text-mid">Approving applies it to the catalog for everyone. People's own weight overrides stay as they are.</p>
              {suggestions.map((s) => <SuggestionCard key={s._id} suggestion={s} />)}
            </section>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5.5 py-3.5 border-t border-border">
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>Edit</button>
          <StatusToggle product={product} onError={setError} small={false} />
        </div>
      </Modal>

      {editing && <ProductEditDialog product={product} mode="admin" onClose={() => setEditing(false)} />}
    </>
  )
}
