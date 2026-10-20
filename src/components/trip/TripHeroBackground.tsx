export function TripHeroBackground() {
  return (
    <>
      {/* Gradient background */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(160deg, var(--scene-sky-top) 0%, var(--scene-sky-horizon) 30%, var(--scene-mid) 58%, var(--scene-far) 100%)' }}
      />

      {/* Mountain silhouette */}
      <div className="absolute bottom-0 left-0 right-0 pointer-events-none">
        <svg
          viewBox="0 0 1200 200"
          preserveAspectRatio="xMidYMax slice"
          style={{ display: 'block', width: '100%', height: 200 }}
        >
          <polygon
            points="0,200 130,200 230,68 340,140 470,28 590,108 710,44 840,125 970,62 1100,138 1200,90 1200,200"
            fill="var(--color-bg)"
            opacity="0.97"
          />
          <polygon
            points="0,200 80,200 170,105 280,160 400,55 510,122 630,50 760,130 890,68 1020,148 1130,88 1200,120 1200,200"
            fill="var(--color-surface)"
            opacity="0.52"
          />
        </svg>
      </div>

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to top, var(--color-bg) 0%, color-mix(in srgb, var(--color-bg) 55%, transparent) 32%, color-mix(in srgb, var(--color-bg) 10%, transparent) 65%, transparent 100%)' }}
      />
    </>
  )
}
