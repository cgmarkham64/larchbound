import type L from 'leaflet'
import type { GpxTrackEntry, Waypoint, WaypointType } from '../../types'
import { mono, PLANNED_COLOR, type TileLayerKey } from './constants'
import { MapTileToggle } from './MapTileToggle'
import { MapCanvas } from './MapCanvas'
import { MapContextMenus } from './MapContextMenus'
import { ZoomControls } from './MapHelpers'

function AddModeHint() {
  return (
    <div
      className="absolute bottom-4 z-1000 border border-amber-border rounded-sm px-3.5 py-1.5 font-mono text-caption tracking-[0.12em] uppercase text-amber pointer-events-none whitespace-nowrap"
      style={{ left: '50%', transform: 'translateX(-50%)', background: 'var(--color-overlay)' }}
    >
      Click to place waypoint · Esc to cancel
    </div>
  )
}

function TrackLegend({
  plannedLatLngs,
  tracksWithLatLngs,
}: {
  plannedLatLngs: [number, number][]
  tracksWithLatLngs: { entry: GpxTrackEntry; color: string; positions: [number, number][] }[]
}) {
  const visibleTracks = tracksWithLatLngs.filter((t) => t.positions.length > 1)
  if (plannedLatLngs.length <= 1 && visibleTracks.length === 0) return null

  return (
    <div
      className="absolute bottom-3 right-3 z-1000 border border-border rounded-md px-3 py-2 flex flex-col gap-1.25"
      style={{ background: 'var(--color-overlay)' }}
    >
      {plannedLatLngs.length > 1 && (
        <div className="flex items-center gap-1.75">
          <svg width="20" height="6">
            <line x1="0" y1="3" x2="20" y2="3" stroke={PLANNED_COLOR} strokeWidth="2.5" strokeDasharray="5 3" />
          </svg>
          <span style={mono}>Planned Route</span>
        </div>
      )}
      {visibleTracks.map(({ entry, color }) => (
        <div key={entry.id} className="flex items-center gap-1.75">
          <svg width="20" height="6">
            <line x1="0" y1="3" x2="20" y2="3" stroke={color} strokeWidth="2.5" />
          </svg>
          <span style={mono}>{entry.label}</span>
        </div>
      ))}
    </div>
  )
}

interface MapAreaProps {
  bounds: L.LatLngBounds | null
  allPoints: [number, number][]
  plannedLatLngs: [number, number][]
  tracksWithLatLngs: { entry: GpxTrackEntry; color: string; positions: [number, number][] }[]
  waypoints: Waypoint[]
  editingId: string | null
  addMode: boolean
  pendingLatLon: { lat: number; lon: number } | null
  addFormType: WaypointType
  focusId: string | null
  mapRef: React.RefObject<L.Map | null>
  startEnd: { start: [number, number]; end: [number, number] } | null
  contextMenu: { lat: number; lon: number; x: number; y: number } | null
  waypointContextMenu: { wp: Waypoint; x: number; y: number } | null
  onMapClick: (lat: number, lon: number) => void
  onMarkerClick: (wp: Waypoint) => void
  onMarkerContextMenu: (wp: Waypoint, x: number, y: number) => void
  onDeleteWaypoint: (id: string) => void
  onFocusDone: () => void
  onContextMenu: (lat: number, lon: number, x: number, y: number) => void
  onDismissContextMenu: () => void
  onDismissWaypointContextMenu: () => void
  tileLayer: TileLayerKey
  onTileToggle: () => void
}

export function MapArea(props: MapAreaProps) {
  const { addMode, allPoints, plannedLatLngs, tracksWithLatLngs, mapRef, contextMenu, waypointContextMenu, tileLayer } = props

  return (
    <div className="flex-1 min-h-0 relative bg-bg" style={{ cursor: addMode ? 'crosshair' : 'default' }}>
      <MapCanvas {...props} />

      <MapContextMenus
        contextMenu={contextMenu}
        waypointContextMenu={waypointContextMenu}
        onMapClick={props.onMapClick}
        onMarkerClick={props.onMarkerClick}
        onDeleteWaypoint={props.onDeleteWaypoint}
        onDismissContextMenu={props.onDismissContextMenu}
        onDismissWaypointContextMenu={props.onDismissWaypointContextMenu}
      />

      <ZoomControls mapRef={mapRef} allPoints={allPoints} />
      <MapTileToggle current={tileLayer} onToggle={props.onTileToggle} />
      {addMode && <AddModeHint />}
      <TrackLegend plannedLatLngs={plannedLatLngs} tracksWithLatLngs={tracksWithLatLngs} />
    </div>
  )
}
