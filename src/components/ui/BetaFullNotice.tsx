import { Link } from '@tanstack/react-router'

export function BetaFullNotice() {
  return (
    <div className="bg-surface border border-border rounded-lg p-6 flex flex-col gap-4">
      <h1 className="font-heading text-lg font-bold tracking-wide text-text">The beta is full</h1>
      <p className="text-body-sm text-text-mid">
        LarchBound is in a small closed beta and every spot is taken for this round. Check back
        soon — more spots open with the next round.
      </p>
      <p className="text-center text-xs text-text-mid">
        Already have an account?{' '}
        <Link to="/login" className="text-amber hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
