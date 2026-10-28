import type { StageBodyProps } from '../../types'

export type PartnersCardTrip = StageBodyProps['trip']

export type PartnerRole = 'owner' | 'read' | 'edit'

export interface PartnerEntry {
  sub: string
  name: string
  role: PartnerRole
  pending: boolean
}
