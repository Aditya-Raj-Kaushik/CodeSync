import { io } from "socket.io-client"
import * as Y from "yjs"

export class SocketIOProvider {
    constructor(url, roomId, ydoc) {
        this.ydoc = ydoc
        this.roomId = roomId

        this.socket = io(url, {
            autoConnect: false
        })

        this.handleLocalUpdate = (update, origin) => {
            if (origin !== this && this.socket.connected) {
                this.socket.emit("document-update", {
                    roomId: this.roomId,
                    update
                })
            }
        }

        this.socket.on("connect", () => {
            this.socket.emit("join-room", this.roomId)
        })

        this.socket.on("sync-document", (update) => {
            Y.applyUpdate(
                this.ydoc,
                new Uint8Array(update),
                this
            )

            this.socket.emit("document-update", {
                roomId: this.roomId,
                update: Y.encodeStateAsUpdate(this.ydoc)
            })
        })

        this.socket.on("document-update", (update) => {
            Y.applyUpdate(
                this.ydoc,
                new Uint8Array(update),
                this
            )
        })

        this.ydoc.on("update", this.handleLocalUpdate)

        this.socket.connect()
    }

    destroy() {
        this.ydoc.off("update", this.handleLocalUpdate)
        this.socket.removeAllListeners()
        this.socket.disconnect()
    }
}