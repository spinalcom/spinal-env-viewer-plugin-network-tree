<template>
    <md-dialog :md-active.sync="showDialog" :md-close-on-esc="!isBusy" :md-click-outside-to-close="!isBusy"
        @md-closed="closeDialog(false)" class="moveItemsDialog">

        <md-dialog-title class="moveItemsDialogTitle">Reorganize Hardware Context</md-dialog-title>
        <md-dialog-content class="moveItemsDialogContent">
            <p v-if="!isReviewing">Drag an item onto its new parent, then click Review changes.</p>
            <p v-else>Review all changes before saving. Cancel a change to restore its original parent.</p>
            <p v-if="errorMessage" class="errorMessage" role="alert">{{ errorMessage }}</p>
            <p v-if="isLoading">Loading...</p>
            <p v-if="isSaving">Saving...</p>
            <p v-if="pendingMoves.length">{{ unsavedMoves.length }} pending move(s),
                {{ pendingMoves.length - unsavedMoves.length }} saved move(s)</p>
            <div v-show="!isReviewing" class="content">
                <div class="title">Destination</div>
                <div class="list">
                    <v-treeview dark activatable hoverable transition item-text="name" item-key="id" rounded
                        selected-color="primary" :items="destinationTree" :open.sync="openNodes"
                        :load-children="loadDestinationChildren">
                        <template #label="{ item }">
                            <div class="nodeLabel" :draggable="!isBusy && item.id !== context.id"
                                @dragstart.stop="onDragStart($event, item)" @dragend="onDragEnd"
                                @dragover.stop="onDragOver($event, item)" @dragleave="onDragLeave($event)"
                                @drop.stop.prevent="onDrop($event, item)"
                                :class="{ dropTarget: dropTargetId === item.id }">
                                {{ item.name }}
                            </div>
                        </template>
                    </v-treeview>
                </div>
            </div>
            <div v-if="isReviewing" class="reviewChanges">
                <table v-if="pendingMoves.length">
                    <thead>
                        <tr>
                            <th scope="col">Item</th>
                            <th scope="col">Original parent</th>
                            <th scope="col">New parent</th>
                            <th scope="col">Status</th>
                            <th scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="move in pendingMoves" :key="move.changeId">
                            <td>{{ move.name }} <small>{{ move.id }}</small></td>
                            <td>{{ move.fromName }} <small>{{ move.fromId }}</small></td>
                            <td>{{ move.toName }} <small>{{ move.toId }}</small></td>
                            <td aria-live="polite">
                                <span :class="{ successMessage: move.status === 'success', errorMessage: move.status === 'error' }">
                                    {{ move.status }}
                                </span>
                                <small v-if="move.errorMessage" class="errorMessage">{{ move.errorMessage }}</small>
                            </td>
                            <td>
                                <md-button v-if="move.status !== 'success'" class="md-primary" :disabled="isBusy || saveBlocked"
                                    @click="cancelMove(move)">Cancel change</md-button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <p v-else>No pending changes.</p>
            </div>
        </md-dialog-content>

        <md-dialog-actions>
            <md-button class="md-primary" :disabled="isBusy" @click="closeDialog(false)">Close</md-button>
            <md-button v-if="isReviewing" class="md-primary" :disabled="isBusy"
                @click="isReviewing = false">Back</md-button>
            <md-button v-if="!isReviewing" class="md-primary"
                :disabled="isBusy || saveBlocked || !pendingMoves.length"
                @click="reviewChanges">Review changes</md-button>
            <md-button v-else class="md-primary" :disabled="isBusy || saveBlocked || !unsavedMoves.length"
                @click="saveMoves">Confirm and save</md-button>
        </md-dialog-actions>
    </md-dialog>
</template>

<script>

import { SpinalGraphService, SPINAL_RELATION_PTR_LST_TYPE } from "spinal-env-viewer-graph-service";
import { CONSTANTS } from "spinal-env-viewer-plugin-network-tree-service";

export default {
    name: "moveItemsDialog",
    props: ["onFinised"],
    data() {
        return {
            showDialog: true,
            context: null,
            destinationTree: [],
            openNodes: [],
            pendingMoves: [],
            nextChangeId: 0,
            isReviewing: false,
            draggedItem: null,
            dropTargetId: null,
            isLoading: false,
            loadingChildren: 0,
            isUpdating: false,
            isSaving: false,
            saveBlocked: false,
            errorMessage: "",
        };
    },

    computed: {
        unsavedMoves() {
            return this.pendingMoves.filter(move => move.status !== "success");
        },
        isBusy() {
            return this.isLoading || this.loadingChildren > 0 || this.isUpdating || this.isSaving;
        },
        hasFloors() {
            const root = this.destinationTree[0];
            return !!root && (root.children || []).some(item => this.getNodeKind(item) === "floor");
        },
    },

    methods: {
        async opened(option) {
            this.context = option.context;
            this.pendingMoves = [];
            this.onDragEnd();
            this.nextChangeId = 0;
            this.isReviewing = false;
            this.errorMessage = "";
            this.saveBlocked = false;
            this.isLoading = true;
            const root = { ...this.context, children: [], childrenLoaded: false };
            this.destinationTree = [root];
            this.openNodes = [root.id];
            try {
                await this.loadDestinationChildren(root);
            } catch (error) {
                // The loader reports the error to the dialog.
            } finally {
                this.isLoading = false;
            }
        },

        removed() {
            this.showDialog = false;
        },

        reportError(error) {
            console.error("Unable to reorganize hardware context:", error);
            this.errorMessage = error instanceof Error ? error.message : String(error);
        },

        async loadDestinationChildren(item) {
            if (item.childrenLoaded) return item.children;
            this.loadingChildren++;
            try {
                const children = await SpinalGraphService.getChildrenInContext(item.id, this.context.id);
                if (!item.childrenLoaded) {
                    this.$set(item, "children", children.map(child => {
                        const info = child.get();
                        return {
                            ...info,
                            parentId: item.id,
                            childrenLoaded: false,
                            ...(this.canHaveChildren(info) && { children: [] }),
                        };
                    }));
                    item.childrenLoaded = true;
                }
                return item.children;
            } catch (error) {
                this.reportError(error);
                throw error;
            } finally {
                this.loadingChildren--;
            }
        },

        canHaveChildren(item) {
            return ["context", "floor", "automate"].includes(this.getNodeKind(item));
        },

        getNodeKind(item) {
            if (item.id === this.context.id) return "context";
            if (item.type !== CONSTANTS.NETWORK_TYPE && item.type !== "BIMObject") return null;
            if (item.isAutomate === true) return "automate";
            return item.type === CONSTANTS.NETWORK_TYPE ? "floor" : "equipment";
        },

        getMoveError(source, destination, hasFloors) {
            const sourceKind = this.getNodeKind(source);
            const destinationKind = this.getNodeKind(destination);
            if (sourceKind === "context") return "The context cannot be moved.";
            if (sourceKind === "equipment") {
                return destinationKind === "automate" ? "" : "Equipment can only be moved onto an automate.";
            }
            if (sourceKind === "automate") {
                if (hasFloors) {
                    return destinationKind === "floor" ? "" : "Automates can only be moved onto a floor when floors exist.";
                }
                return destinationKind === "context" ? "" : "Automates can only be moved onto the context when no floors exist.";
            }
            if (sourceKind === "floor") {
                return destinationKind === "context" ? "" : "Floors can only be moved onto the context.";
            }
            return "Only floors, automates and equipment can be moved.";
        },

        findItem(id, items = this.destinationTree) {
            for (const item of items) {
                if (item.id === id) return item;
                const found = this.findItem(id, item.children || []);
                if (found) return found;
            }
        },

        getDropError(source, destination) {
            if (!source) return "Drag an item from this tree.";
            if (this.isReviewing) return "Return to the tree before moving items.";
            if (this.saveBlocked) return "Close and reopen the dialog to reload the graph before moving more items.";
            const moveError = this.getMoveError(source, destination, this.hasFloors);
            if (moveError) return moveError;
            if (this.findItem(destination.id, [source])) return "An item cannot be moved into itself or one of its descendants.";
            if (source.parentId === destination.id) return "This item already belongs to that parent.";
            if (this.isBusy) return "Wait for the current operation to finish.";
            return "";
        },

        onDragStart(event, item) {
            if (this.isBusy || this.isReviewing || this.saveBlocked || item.id === this.context.id) {
                event.preventDefault();
                return;
            }
            this.errorMessage = "";
            this.draggedItem = item;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", item.id);
        },

        onDragEnd() {
            this.draggedItem = null;
            this.dropTargetId = null;
        },

        onDragOver(event, item) {
            this.dropTargetId = null;
            if (this.getDropError(this.draggedItem, item)) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            this.dropTargetId = item.id;
        },

        onDragLeave(event) {
            if (!event.currentTarget.contains(event.relatedTarget)) this.dropTargetId = null;
        },

        async onDrop(event, destination) {
            const source = this.draggedItem;
            const errorMessage = this.getDropError(source, destination);
            this.onDragEnd();
            if (errorMessage) {
                this.errorMessage = errorMessage;
                return;
            }
            this.isUpdating = true;
            this.errorMessage = "";
            try {
                await this.loadDestinationChildren(destination);
                if (destination.children.some(child => child.id === source.id)) {
                    throw new Error("This item already belongs to that parent.");
                }
                const parent = this.findItem(source.parentId);
                if (!parent || !parent.children.includes(source)) {
                    throw new Error("The original parent could not be found. Close and reopen the dialog.");
                }
                this.stageMove(source, destination);
                if (!this.openNodes.includes(destination.id)) this.openNodes.push(destination.id);
            } catch (error) {
                this.reportError(error);
            } finally {
                this.isUpdating = false;
            }
        },

        stageMove(source, destination) {
            const parent = this.findItem(source.parentId);
            const index = parent.children.indexOf(source);
            const moveIndex = this.pendingMoves.findIndex(move => move.id === source.id && move.status !== "success");
            if (moveIndex >= 0) {
                const move = this.pendingMoves[moveIndex];
                if (move.fromId === destination.id) {
                    this.pendingMoves.splice(moveIndex, 1);
                } else {
                    move.toId = destination.id;
                    move.toName = destination.name;
                    move.status = "pending";
                    move.errorMessage = "";
                }
            } else {
                this.pendingMoves.push({
                    changeId: this.nextChangeId++,
                    status: "pending",
                    errorMessage: "",
                    id: source.id,
                    name: source.name,
                    fromId: source.parentId,
                    fromName: parent.name,
                    fromIndex: index,
                    toId: destination.id,
                    toName: destination.name,
                    relationName: source.type === "BIMObject"
                        ? CONSTANTS.NETWORK_BIMOJECT_RELATION : CONSTANTS.NETWORK_RELATION,
                });
            }
            parent.children.splice(index, 1);
            source.parentId = destination.id;
            destination.children.push(source);
        },

        reviewChanges() {
            if (this.isBusy || this.saveBlocked || !this.pendingMoves.length) return;
            this.onDragEnd();
            this.isReviewing = true;
        },

        cancelMove(move) {
            if (this.isBusy || this.saveBlocked || move.status === "success") return;
            const moveIndex = this.pendingMoves.indexOf(move);
            const source = this.findItem(move.id);
            const currentParent = source && this.findItem(source.parentId);
            const originalParent = this.findItem(move.fromId);
            const sourceIndex = currentParent ? currentParent.children.indexOf(source) : -1;
            if (moveIndex < 0 || sourceIndex < 0 || !originalParent || !originalParent.childrenLoaded
                || originalParent.children.some(child => child.id === move.id)) {
                this.reportError(new Error("The original position could not be restored. Close and reopen the dialog."));
                return;
            }
            currentParent.children.splice(sourceIndex, 1);
            originalParent.children.splice(move.fromIndex, 0, source);
            source.parentId = move.fromId;
            this.pendingMoves.splice(moveIndex, 1);
            this.errorMessage = "";
        },

        async validateMove(move) {
            const [source, destination, rootChildren] = await Promise.all([
                SpinalGraphService.getNodeAsync(move.id),
                SpinalGraphService.getNodeAsync(move.toId),
                SpinalGraphService.getChildrenInContext(this.context.id, this.context.id),
            ]);
            if (!source || !destination) {
                throw new Error("The moved item or destination no longer exists. Close and reopen the dialog.");
            }
            const hasFloors = rootChildren.some(child => this.getNodeKind(child.get()) === "floor");
            const moveError = this.getMoveError(source.get(), destination.get(), hasFloors);
            if (moveError) throw new Error(moveError);
            const children = await SpinalGraphService.getChildren(move.fromId, [move.relationName]);
            if (!children.some(child => child.id.get() === move.id)) {
                throw new Error("The original relation has changed. Close and reopen the dialog.");
            }
            const destinationChildren = await SpinalGraphService.getChildren(move.toId, [move.relationName]);
            if (destinationChildren.some(child => child.id.get() === move.id)) {
                throw new Error("The destination already contains this item. Close and reopen the dialog.");
            }
            const visited = new Set();
            const ancestors = [move.toId];
            while (ancestors.length) {
                const id = ancestors.pop();
                if (id === move.id) throw new Error("This move would create a cycle in the graph.");
                if (visited.has(id)) continue;
                visited.add(id);
                const parents = await SpinalGraphService.getParents(id, [
                    CONSTANTS.NETWORK_RELATION, CONSTANTS.NETWORK_BIMOJECT_RELATION,
                ]);
                ancestors.push(...parents.map(parent => parent.id.get()));
            }
        },

        async saveMoves() {
            if (!this.isReviewing || this.isBusy || this.saveBlocked || !this.unsavedMoves.length) return;
            this.isSaving = true;
            this.errorMessage = "";
            try {
                for (const move of this.unsavedMoves) {
                    if (this.saveBlocked) {
                        move.status = "error";
                        move.errorMessage = "Not attempted because a previous rollback failed. Close and reopen the dialog to check the graph.";
                        continue;
                    }
                    move.status = "saving";
                    move.errorMessage = "";
                    try {
                        await this.validateMove(move);
                        // Add first so a failed destination write cannot detach the item.
                        await SpinalGraphService.addChildInContext(
                            move.toId, move.id, this.context.id, move.relationName, SPINAL_RELATION_PTR_LST_TYPE
                        );
                        try {
                            const removed = await SpinalGraphService.removeChild(
                                move.fromId, move.id, move.relationName, SPINAL_RELATION_PTR_LST_TYPE
                            );
                            if (!removed) throw new Error("The original relation could not be removed.");
                        } catch (error) {
                            try {
                                const rolledBack = await SpinalGraphService.removeChild(
                                    move.toId, move.id, move.relationName, SPINAL_RELATION_PTR_LST_TYPE
                                );
                                if (!rolledBack) throw new Error("The new relation could not be rolled back.");
                            } catch (rollbackError) {
                                this.saveBlocked = true;
                                console.error("Unable to roll back hardware move:", rollbackError);
                                throw new Error(`${String(error)} Rollback failed: ${String(rollbackError)}. Close and reopen the dialog to check the graph.`);
                            }
                            throw error;
                        }
                        move.status = "success";
                    } catch (error) {
                        move.status = "error";
                        move.errorMessage = error instanceof Error ? error.message : String(error);
                        this.reportError(error);
                    }
                }
            } finally {
                this.isSaving = false;
            }
        },

        closeDialog(closeResult) {
            if (this.isBusy) return;
            if (typeof this.onFinised === "function") {
                this.onFinised({ closeResult });
            }
        },
    },
};
</script>

<style scoped>
.moveItemsDialog {
    width: 100%;
    height: 800px;
}

.moveItemsDialog .moveItemsDialogTitle {
    text-align: center;
}

.moveItemsDialog .moveItemsDialogContent {
    width: 100%;
    height: 100%;
    margin: auto;
    display: flex;
    flex-direction: column;
}

.moveItemsDialog .moveItemsDialogContent .content {
    width: 100%;
    flex: 1;
    min-height: 0;
    border: 1px solid grey;
    border-radius: 5px;
}

.moveItemsDialog .moveItemsDialogContent .content .title {
    width: 100%;
    height: 40px;
    border-bottom: 1px solid grey;
    display: flex;
    align-items: center;
    justify-content: center;
    text-transform: capitalize;
}

.moveItemsDialog .moveItemsDialogContent .content .list {
    width: 100%;
    height: calc(100% - 40px);
    overflow: auto;
}

.nodeLabel {
    padding: 4px 8px;
}

.nodeLabel[draggable="true"] {
    cursor: grab;
}

.dropTarget {
    background-color: rgba(33, 150, 243, 0.3);
    outline: 1px solid #2196f3;
}

.errorMessage {
    color: #ef5350;
}

.successMessage {
    color: #4caf50;
}

.reviewChanges {
    flex: 1;
    min-height: 0;
    overflow: auto;
}

.reviewChanges table {
    width: 100%;
    border-collapse: collapse;
}

.reviewChanges th,
.reviewChanges td {
    padding: 8px;
    text-align: left;
    border-bottom: 1px solid grey;
}

.reviewChanges small {
    display: block;
    overflow-wrap: anywhere;
}

.title {
    text-align: center;
}
</style>

<style>
.moveItemsDialog .md-dialog-container {
    max-width: 100%;
    max-height: 100%;
}
</style>