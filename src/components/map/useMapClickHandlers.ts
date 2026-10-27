import type { Waypoint } from '../../types'
import type { useAddWaypointForm } from './useAddWaypointForm'
import type { useEditWaypointForm } from './useEditWaypointForm'
import type { useMapInteraction } from './useMapInteraction'

type AddForm = ReturnType<typeof useAddWaypointForm>
type EditForm = ReturnType<typeof useEditWaypointForm>
type Interaction = ReturnType<typeof useMapInteraction>

// Viewers can pan and select markers, but every add/edit/delete entry point is a no-op.
function readOnlyHandlers(addForm: AddForm, interaction: Interaction) {
  return {
    handleMapClick: () => interaction.dismissMenus(),
    handleContextMenu: () => {},
    handleMarkerContextMenu: () => {},
    handleMarkerClick: (wp: Waypoint) => { interaction.dismissMenus(); addForm.setFocusId(wp.id) },
  }
}

export function useMapClickHandlers(addForm: AddForm, editForm: EditForm, interaction: Interaction, canEdit: boolean) {
  if (!canEdit) return readOnlyHandlers(addForm, interaction)

  function handleMapClick(lat: number, lon: number) {
    interaction.dismissMenus()
    editForm.cancelEdit()
    addForm.beginAddAt(lat, lon)
  }
  function handleContextMenu(lat: number, lon: number, x: number, y: number) {
    addForm.cancelAdd()
    editForm.cancelEdit()
    interaction.openContextMenu(lat, lon, x, y)
  }
  function handleMarkerContextMenu(wp: Waypoint, x: number, y: number) {
    addForm.cancelAdd()
    interaction.openWaypointContextMenu(wp, x, y)
  }
  function handleMarkerClick(wp: Waypoint) {
    interaction.dismissMenus()
    if (editForm.editingId === wp.id) editForm.cancelEdit()
    else { addForm.cancelAdd(); editForm.startEdit(wp) }
  }

  return { handleMapClick, handleContextMenu, handleMarkerContextMenu, handleMarkerClick }
}
