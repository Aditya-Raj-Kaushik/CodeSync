import { io } from "socket.io-client"
import * as Y from "yjs"
import {
    Awareness,
    applyAwarenessUpdate,
    encodeAwarenessUpdate,
    removeAwarenessStates
} from "y-protocols/awareness"

export class SocketIOProvider {
    constructor(url, roomId, ydoc) {
        this.ydoc = ydoc
        this.roomId = roomId
        this.awareness = new Awareness(ydoc)
        this.synced = false

        this.socket = io(url, {
            autoConnect: false
        })

        this.handleLocalUpdate = (update, origin) => {
            if (origin === this || !this.synced) return

            this.socket.emit("document-update", {
                roomId: this.roomId,
                update
            })
        }

        this.handleAwarenessUpdate = (
            { added, updated, removed },
            origin
        ) => {
            if (origin === this || !this.synced) return

            const clients = [...added, ...updated, ...removed]
                .filter(id => id === this.awareness.clientID)

            if (!clients.length) return

            this.socket.emit("awareness-update", {
                roomId: this.roomId,
                update: encodeAwarenessUpdate(
                    this.awareness,
                    clients
                )
            })
        }

        this.socket.on("connect", () => {
            this.synced = false

            this.socket.emit("join-room", {
                roomId: this.roomId,
                awarenessClientId: this.awareness.clientID
            })
        })

        this.socket.on("sync-document", (update) => {
            Y.applyUpdate(
                this.ydoc,
                new Uint8Array(update),
                this
            )

            this.synced = true

            this.socket.emit("document-update", {
                roomId: this.roomId,
                update: Y.encodeStateAsUpdate(this.ydoc)
            })

            this.socket.emit("awareness-update", {
                roomId: this.roomId,
                update: encodeAwarenessUpdate(
                    this.awareness,
                    [this.awareness.clientID]
                )
            })
        })

        this.socket.on("document-update", (update) => {
            Y.applyUpdate(
                this.ydoc,
                new Uint8Array(update),
                this
            )
        })

        this.socket.on("awareness-update", (update) => {
            applyAwarenessUpdate(
                this.awareness,
                new Uint8Array(update),
                this
            )
        })

        this.socket.on("disconnect", () => {
            this.synced = false

            removeAwarenessStates(
                this.awareness,
                Array.from(this.awareness.getStates().keys())
                    .filter(id => id !== this.awareness.clientID),
                this
            )
        })

        this.ydoc.on("update", this.handleLocalUpdate)

        this.awareness.on(
            "update",
            this.handleAwarenessUpdate
        )

        this.socket.connect()
    }

    destroy() {
        this.awareness.setLocalState(null)

        this.socket.emit("leave-room")

        this.ydoc.off(
            "update",
            this.handleLocalUpdate
        )

        this.awareness.off(
            "update",
            this.handleAwarenessUpdate
        )

        this.socket.removeAllListeners()
        this.socket.disconnect()
        this.awareness.destroy()
    }
}