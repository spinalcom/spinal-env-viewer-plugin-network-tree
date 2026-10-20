import { SpinalContextApp, spinalContextMenuService } from "spinal-env-viewer-context-menu-service";
import { spinalPanelManagerService } from "spinal-env-viewer-panel-manager-service";
import { SIDEBAR, MOVE_ITEM_INTO_HARDWARE_DIALOG } from "../../js/constants";
import { CONSTANTS } from "spinal-env-viewer-plugin-network-tree-service";


class MoveItemIntoHardware extends SpinalContextApp {
    constructor() {
        super("Reorganize Hardware Context", "Reorganize an item into hardware", {
            icon: "move_to_inbox",
            icon_type: "in"
        });
    }


    isShown(option) {
        const contextType = option.context.type.get();
        if (contextType === CONSTANTS.CONTEXT_TYPE) return Promise.resolve(true);
        return Promise.resolve(-1);
    }

    action(option) {
        spinalPanelManagerService.openPanel(MOVE_ITEM_INTO_HARDWARE_DIALOG, {
            context: option.context.get(),
            selectedNode: option.selectedNode.get()
        });
    }

}


const moveItemIntoHardwareBtn = new MoveItemIntoHardware();

spinalContextMenuService.registerApp(SIDEBAR, moveItemIntoHardwareBtn, [3]);

export default moveItemIntoHardwareBtn;