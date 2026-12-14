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
        this.lastError = null

        this.socket = io(url, {
            transports: ["websocket"],
            autoConnect: false,
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            timeout: 10000
        })

        this.handleLocalUpdate = (update, origin) => {
            if (
                origin === this ||
                !this.synced ||
                !this.socket.connected
            ) {
                return
            }

            this.socket.emit("document-update", {
                roomId: this.roomId,
                update
            })
        }

        this.handleAwarenessUpdate = (
            { added, updated, removed },
            origin
        ) => {
            if (
                origin === this ||
                !this.synced ||
                !this.socket.connected
            ) {
                return
            }

            const clients = [
                ...added,
                ...updated,
                ...removed
            ].filter(
                id => id === this.awareness.clientID
            )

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
            this.lastError = null

            this.socket.emit("join-room", {
                roomId: this.roomId,
                awarenessClientId: this.awareness.clientID
            })
        })

        this.socket.on("sync-document", update => {
            const serverDoc = new Y.Doc()

            try {
                Y.applyUpdate(
                    serverDoc,
                    new Uint8Array(update)
                )

                const stateVector =
                    Y.encodeStateVector(serverDoc)

                Y.applyUpdate(
                    this.ydoc,
                    new Uint8Array(update),
                    this
                )

                const missingUpdate =
                    Y.encodeStateAsUpdate(
                        this.ydoc,
                        stateVector
                    )

                this.synced = true

                this.socket.emit("document-update", {
                    roomId: this.roomId,
                    update: missingUpdate
                })

                const localState =
                    this.awareness.getLocalState()

                if (localState) {
                    this.awareness.setLocalState({
                        ...localState
                    })
                }
            } finally {
                serverDoc.destroy()
            }
        })

        this.socket.on("document-update", update => {
            Y.applyUpdate(
                this.ydoc,
                new Uint8Array(update),
                this
            )
        })

        this.socket.on("awareness-update", update => {
            applyAwarenessUpdate(
                this.awareness,
                new Uint8Array(update),
                this
            )
        })

        this.socket.on(
            "collaboration-error",
            ({ message, fatal }) => {
                this.lastError = message

                console.error(
                    "Collaboration error:",
                    message
                )

                if (fatal) {
                    this.synced = false

                    this.socket.disconnect()
                }
            }
        )

        this.socket.on("connect_error", error => {
            this.lastError = error.message

            console.error(
                "Connection failed:",
                error.message
            )
        })

        this.socket.on("disconnect", () => {
            this.synced = false

            removeAwarenessStates(
                this.awareness,
                Array.from(
                    this.awareness.getStates().keys()
                ).filter(
                    id => id !== this.awareness.clientID
                ),
                this
            )
        })

        this.ydoc.on(
            "update",
            this.handleLocalUpdate
        )

        this.awareness.on(
            "update",
            this.handleAwarenessUpdate
        )

        this.socket.connect()
    }

    destroy() {
        this.awareness.setLocalState(null)

        if (this.socket.connected) {
            this.socket.emit("leave-room")
        }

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