import type { GearItem } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { IconGearCategory, ICON_MD } from '../icons'
import { ClosetTableRow } from './ClosetTableRow'
import { SortableHeader } from './SortableHeader'
import { TABLE_COLUMNS, TABLE_COLUMN_META, type TableColumn, type TableSort } from './closetTable.helpers'
import { GEAR_CATEGORY_LABELS } from './gear.constants'
import type { CategoryGroup } from './closet.helpers'

interface Props {
  groups: CategoryGroup[]
  sort: TableSort
  onSort: (column: TableColumn) => void
  loadoutCounts: Map<string, number>
  onOpen: (item: GearItem) => void
}

// One table, a section per category, so the columns line up all the way down.
export function ClosetTable({ groups, sort, onSort, loadoutCounts, onOpen }: Props) {
  const sys = useUnitSystem()

  return (
    <div className="overflow-x-auto border border-surface-2 rounded-xl bg-surface/50">
      <table className="w-full min-w-xl table-fixed border-collapse text-left text-body-sm">
        <thead>
          <tr>
            {TABLE_COLUMNS.map((column) => <SortableHeader key={column} column={column} meta={TABLE_COLUMN_META[column]} sort={sort} onSort={onSort} />)}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.category}>
            <tr className="border-t border-border bg-surface">
              <th scope="rowgroup" colSpan={TABLE_COLUMNS.length} className="px-3 py-2 font-normal">
                <span className="flex items-center gap-2">
                  <span className="text-amber"><IconGearCategory category={group.category} size={ICON_MD} /></span>
                  <span className="font-heading text-body font-bold">{GEAR_CATEGORY_LABELS[group.category]}</span>
                  <span className="ml-auto font-mono text-label text-text-mid">
                    {group.items.length} · {fmtItemWeight(group.totalGrams, sys)}
                  </span>
                </span>
              </th>
            </tr>
            {group.items.map((item) => (
              <ClosetTableRow key={item._id} item={item} loadoutCount={loadoutCounts.get(item._id) ?? 0} onOpen={onOpen} />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
