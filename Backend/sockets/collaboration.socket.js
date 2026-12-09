import * as Y from "yjs"
import {
    applyAwarenessUpdate,
    encodeAwarenessUpdate,
    removeAwarenessStates
} from "y-protocols/awareness"
import { getDocument } from "../services/document.service.js"

export const initializeCollaboration = (io) => {
    io.on("connection", (socket) => {
        let currentRoom = null
        let clientId = null

        console.log(`Connected: ${socket.id}`)

        const leaveRoom = () => {
            if (!currentRoom) return

            const { awareness } = getDocument(currentRoom)

            if (clientId !== null) {
                removeAwarenessStates(
                    awareness,
                    [clientId],
                    socket.id
                )

                socket.to(currentRoom).emit(
                    "awareness-update",
                    encodeAwarenessUpdate(awareness, [clientId])
                )
            }

            socket.leave(currentRoom)

            currentRoom = null
            clientId = null
        }

        socket.on("join-room", async (data) => {
            const { roomId, awarenessClientId } = data || {}

            if (
                typeof roomId !== "string" ||
                !/^[a-zA-Z0-9-]{1,64}$/.test(roomId) ||
                !Number.isSafeInteger(awarenessClientId)
            ) return

            leaveRoom()

            currentRoom = roomId
            clientId = awarenessClientId

            await socket.join(roomId)

            const { doc, awareness } = getDocument(roomId)

            socket.emit(
                "sync-document",
                Y.encodeStateAsUpdate(doc)
            )

            socket.emit(
                "awareness-update",
                encodeAwarenessUpdate(
                    awareness,
                    Array.from(awareness.getStates().keys())
                )
            )

            console.log(`${socket.id} joined ${roomId}`)
        })

        socket.on("document-update", ({ roomId, update } = {}) => {
            if (!currentRoom || currentRoom !== roomId) return

            try {
                const { doc } = getDocument(roomId)

                Y.applyUpdate(doc, new Uint8Array(update))

                socket.to(roomId).emit(
                    "document-update",
                    update
                )
            } catch (error) {
                console.error("Document update failed:", error.message)
            }
        })

        socket.on("awareness-update", ({ roomId, update } = {}) => {
            if (!currentRoom || currentRoom !== roomId) return

            try {
                const { awareness } = getDocument(roomId)

                applyAwarenessUpdate(
                    awareness,
                    new Uint8Array(update),
                    socket.id
                )

                socket.to(roomId).emit(
                    "awareness-update",
                    update
                )
            } catch (error) {
                console.error("Awareness update failed:", error.message)
            }
        })

        socket.on("leave-room", leaveRoom)

        socket.on("disconnecting", leaveRoom)

        socket.on("disconnect", () => {
            console.log(`Disconnected: ${socket.id}`)
        })
    })
}