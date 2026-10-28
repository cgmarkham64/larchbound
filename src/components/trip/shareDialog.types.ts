export interface Collaborator {
  sub: string
  name: string
  role?: 'read' | 'edit'
  /** Invited but hasn't accepted yet. */
  pending?: boolean
}
