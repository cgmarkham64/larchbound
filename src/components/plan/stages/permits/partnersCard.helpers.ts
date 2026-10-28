import type { PartnerEntry, PartnerRole, PartnersCardTrip } from './partnersCard.types'

type Partner = { sub: string; name: string; role: PartnerRole }

export function confirmedPartners(trip: PartnersCardTrip): Partner[] {
  return [
    ...(trip?.ownerSub ? [{ sub: trip.ownerSub, name: trip.ownerName ?? 'Owner', role: 'owner' as const }] : []),
    ...(trip?.sharedWith?.map((c) => ({ sub: c.sub, name: c.name, role: c.role ?? 'edit' })) ?? []),
  ]
}

export function pendingPartners(trip: PartnersCardTrip): Partner[] {
  return trip?.pendingInvites?.map((p) => ({ sub: p.sub, name: p.name, role: p.role ?? 'edit' })) ?? []
}

export function combinePartners(partners: Partner[], pendingInvites: Partner[]): PartnerEntry[] {
  return [
    ...partners.map((p) => ({ ...p, pending: false })),
    ...pendingInvites.map((p) => ({ ...p, pending: true })),
  ]
}
