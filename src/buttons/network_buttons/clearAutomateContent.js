import {
   SpinalContextApp,
   spinalContextMenuService
} from "spinal-env-viewer-context-menu-service";
import { SpinalGraphService, SPINAL_RELATION_PTR_LST_TYPE } from "spinal-env-viewer-graph-service";

import { spinalPanelManagerService } from "spinal-env-viewer-panel-manager-service";

// import spinalNetworkTreeService from "../../services";
import { CONSTANTS } from "spinal-env-viewer-plugin-network-tree-service";
import { SIDEBAR } from "../../js/constants";



class ClearAutomateContent extends SpinalContextApp {
   constructor() {
      super("Remove Items linked",
         "Remove Items linked", {
         icon: "leak_remove",
         icon_type: "in",
         backgroundColor: "#FF0000",
         fontColor: "#FFFFFF"
      })
   }

   isShown(option) {
      const contextType = option.context.type.get();
      const type = option.selectedNode.type.get();

      // if (contextType === spinalNetworkTreeService.constants.CONTEXT_TYPE) return Promise.resolve(true);
      if (contextType === CONSTANTS.CONTEXT_TYPE) return Promise.resolve(true);
      return Promise.resolve(-1);
   }

   async action(option) {

      // spinalPanelManagerService.openPanel("networkTree_generateAutomateContextPanel", {
      //    context: option.context.get(),
      //    selectedNode: option.selectedNode.get()
      // });
      const contextId = option.context.id.get();
      const nodeId = option.selectedNode.id.get();



      const node = SpinalGraphService.getRealNode(nodeId);
      const context = SpinalGraphService.getRealNode(contextId);

      const found = [node];

      while (found.length > 0) {
         const currentNode = found.shift();
         const children = await currentNode.getChildrenInContext(context);
         await removeRelation(currentNode, children);
         // const children = await currentNode.getChildrenInContext(context);
         found.push(...children);
      }


      console.log("network tree content cleared");

   }

}


function removeRelation(parent, children) {
   if (children.length === 0) return;
   if (!Array.isArray(children)) children = [children];

   const promises = children.map(child => {
      const relation = [CONSTANTS.NETWORK_BIMOJECT_RELATION, CONSTANTS.NETWORK_RELATION].find(el => parent.hasRelation(el, SPINAL_RELATION_PTR_LST_TYPE));
      if (relation) {
         return parent.removeChild(child, relation, SPINAL_RELATION_PTR_LST_TYPE);
      }
   })

   return Promise.all(promises);
}


// const removeRelation = async (contextId, nodeId) => {
//    const realNode = SpinalGraphService.getRealNode(nodeId);
//    const relation = [CONSTANTS.NETWORK_BIMOJECT_RELATION, CONSTANTS.NETWORK_RELATION].find(el => realNode.hasRelation(el, SPINAL_RELATION_PTR_LST_TYPE));

//    if (relation) {
//       const children = await SpinalGraphService.getChildrenInContext(nodeId, contextId);
//       await realNode.removeRelation(relation, SPINAL_RELATION_PTR_LST_TYPE);
//       return children.map(el => { return removeRelation(contextId, el.id.get()) })
//    }

// }

const clearAutomateContent = new ClearAutomateContent();

spinalContextMenuService.registerApp(SIDEBAR, clearAutomateContent, [3]);

export default clearAutomateContent;