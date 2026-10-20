# spinal-env-viewer-plugin-network-tree

## Reorganize Hardware Context

Open **Reorganize Hardware Context** from the hardware context menu. In the
Destination tree, expand floors and automates to access their children, then drag
an item onto its new parent:

- Equipment can only be dropped onto an automate.
- If the context contains floors, automates can only be dropped onto a floor.
  Without floors, automates can only be dropped onto the context.
- Floors can only be dropped onto the context.

Floors and automates move one at a time. To move multiple equipment items, click
their names or check their boxes, then drag any selected item onto an automate.
Clicking an equipment name again deselects it. Equipment can be selected
from different parents. Dragging an unchecked item clears the selection and moves
only that item. A drop is rejected in full if any item cannot move to the target.
Successful drops clear the selection; every item retains its own review entry,
cancellation action and save status.

Automates are identified by `isAutomate: true` (network groups or BIM objects).
Other network groups represent floors; other BIM objects represent equipment.
Floor detection uses the context's direct children, including collapsed floors.
These rules are checked both during drag-and-drop and against the graph before
each move is saved.

Drops update the preview only. Click **Review changes** to see each item's
original and new parent. Repeated moves of the same item are combined into one
change; returning it to its original parent removes that change. **Cancel change**
restores that item to its original parent in the preview without modifying the
graph or cancelling other changes. Use **Back** to continue editing.

Click **Confirm and save** in the review step to apply the remaining moves to the
Spinal graph, or **Close** to discard unsaved changes. The dialog stays open after
confirmation, displaying each change as `pending`, `saving`, `success` or `error`,
with error details when applicable. Successful changes remain visible and cannot
be cancelled or saved again. Failed changes can be cancelled or retried using
**Confirm and save**.

Saving applies moves in order and continues after individual errors. If a
rollback fails, further writes are blocked and unattempted changes are marked as
errors; close and reopen the dialog to check the graph. Previously saved moves
are not undone by Close or cancellation.

Drag-and-drop uses desktop HTML5 drag events on node labels.
