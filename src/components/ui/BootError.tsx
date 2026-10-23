/** Shown in place of the boot splash when auth initialisation fails before the router can mount. */
export function BootError() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <img src="/larchbound-mark.svg" alt="" className="h-14 w-14 opacity-60" />
      <p className="text-body text-text-mid">
        LarchBound couldn't start — the sign-in service may be unavailable.
      </p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        Try again
      </button>
    </div>
  )
}
