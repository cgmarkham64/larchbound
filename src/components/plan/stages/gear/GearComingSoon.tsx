import { IconPackage } from '../../../icons'

// Stands in for GearStage until the stage is rebuilt alongside the Gear page.
// Rendering nothing that saves means a trip's stored plan.gear stays untouched.
export function GearComingSoon() {
  return (
    <div className="flex-1 overflow-y-auto p-8 pb-20">
      <div className="max-w-[560px] mx-auto mt-10 bg-surface border border-border rounded-lg p-8 text-center">
        <div className="inline-flex text-text-dim mb-3"><IconPackage /></div>
        <h2 className="font-heading text-h2 font-extrabold text-text">Coming soon</h2>
        <p className="text-body text-text-mid mt-2 leading-relaxed">
          We're rebuilding gear planning, including loadouts and bear canisters. There's nothing to do here yet, and
          this stage doesn't count toward your trip's progress. Anything you already saved here is kept.
        </p>
      </div>
    </div>
  )
}
