import * as Y from "yjs"
import {
    applyAwarenessUpdate,
    encodeAwarenessUpdate,
    removeAwarenessStates
} from "y-protocols/awareness"

import {
    getDocument,
    joinDocument,
    leaveDocument,
    touchDocument,
    applyDocumentUpdate
} from "../services/document.service.js"

import {
    isValidRoomId,
    isValidClientId,
    isValidUpdate,
    validateAwarenessUpdate
} from "../utils/validation.js"

import {
    SocketRateLimiter
} from "../middleware/socketRateLimit.js"

import { limits } from "../config/limits.js"

export const initializeCollaboration = (io) => {
    io.use((socket, next) => {
        if (
            io.engine.clientsCount > limits.maxConnections
        ) {
            return next(
                new Error("Server connection capacity reached")
            )
        }

        next()
    })

    io.on("connection", (socket) => {
        let currentRoom = null
        let clientId = null
        let joining = false

        const limiter = new SocketRateLimiter()

        console.log(`Connected: ${socket.id}`)

        const emitError = (message, fatal = false) => {
            socket.emit("collaboration-error", {
                message,
                fatal
            })
        }

        const leaveRoom = () => {
            if (!currentRoom) return

            const roomId = currentRoom
            const room = getDocument(roomId)

            if (room && clientId !== null) {
                if (room.awareness.getStates().has(clientId)) {
                    removeAwarenessStates(
                        room.awareness,
                        [clientId],
                        socket.id
                    )

                    socket.to(roomId).emit(
                        "awareness-update",
                        encodeAwarenessUpdate(
                            room.awareness,
                            [clientId]
                        )
                    )
                }

                leaveDocument(roomId, socket.id)
            }

            socket.leave(roomId)

            currentRoom = null
            clientId = null

            console.log(
                `${socket.id} left ${roomId}`
            )
        }

        socket.use(([event], next) => {
            if (
                !limiter.allow(
                    "events",
                    limits.maxEventsPerSecond,
                    1000
                )
            ) {
                emitError(
                    "Event rate limit exceeded",
                    true
                )

                socket.disconnect(true)

                return
            }

            next()
        })

        socket.on("join-room", async (data) => {
            if (joining) return

            if (
                !limiter.allow(
                    "join-room",
                    limits.maxJoinEventsPerMinute,
                    60000
                )
            ) {
                return emitError(
                    "Too many workspace join requests",
                    true
                )
            }

            const {
                roomId,
                awarenessClientId
            } = data || {}

            if (
                !isValidRoomId(roomId) ||
                !isValidClientId(awarenessClientId)
            ) {
                return emitError(
                    "Invalid workspace or client ID",
                    true
                )
            }

            joining = true

            try {
                leaveRoom()

                const room = joinDocument(
                    roomId,
                    socket.id,
                    awarenessClientId
                )

                currentRoom = roomId
                clientId = awarenessClientId

                await socket.join(roomId)

                if (!socket.connected) {
                    leaveRoom()
                    return
                }

                socket.emit(
                    "sync-document",
                    Y.encodeStateAsUpdate(room.doc)
                )

                const awarenessClients = Array.from(
                    room.awareness.getStates().keys()
                )

                if (awarenessClients.length) {
                    socket.emit(
                        "awareness-update",
                        encodeAwarenessUpdate(
                            room.awareness,
                            awarenessClients
                        )
                    )
                }

                console.log(
                    `${socket.id} joined ${roomId}`
                )
            } catch (error) {
                leaveRoom()

                emitError(
                    error.message || "Unable to join workspace",
                    true
                )
            } finally {
                joining = false
            }
        })

        socket.on("document-update", (data) => {
            const { roomId, update } = data || {}

            if (
                joining ||
                !currentRoom ||
                currentRoom !== roomId
            ) {
                return emitError(
                    "Invalid workspace access",
                    true
                )
            }

            if (
                !isValidUpdate(
                    update,
                    limits.maxUpdateSize
                )
            ) {
                return emitError(
                    "Invalid or oversized document update",
                    true
                )
            }

            try {
                applyDocumentUpdate(
                    roomId,
                    update
                )

                socket.to(roomId).emit(
                    "document-update",
                    update
                )
            } catch (error) {
                console.error(
                    "Document update failed:",
                    error.message
                )

                emitError(
                    error.message || "Document update failed",
                    true
                )
            }
        })

        socket.on("awareness-update", (data) => {
            const { roomId, update } = data || {}

            if (
                joining ||
                !currentRoom ||
                currentRoom !== roomId
            ) {
                return
            }

            if (
                !isValidUpdate(
                    update,
                    limits.maxAwarenessSize
                )
            ) {
                return emitError(
                    "Invalid awareness update"
                )
            }

            if (
                !validateAwarenessUpdate(
                    update,
                    clientId
                )
            ) {
                return emitError(
                    "Invalid awareness identity"
                )
            }

            try {
                const room = getDocument(roomId)

                if (!room) return

                applyAwarenessUpdate(
                    room.awareness,
                    update,
                    socket.id
                )

                touchDocument(roomId)

                socket.to(roomId).emit(
                    "awareness-update",
                    update
                )
            } catch (error) {
                console.error(
                    "Awareness update failed:",
                    error.message
                )
            }
        })

        socket.on("leave-room", leaveRoom)

        socket.on("disconnecting", leaveRoom)

        socket.on("disconnect", (reason) => {
            limiter.clear()

            console.log(
                `Disconnected: ${socket.id} (${reason})`
            )
        })

        socket.on("error", error => {
            console.error(
                `Socket error: ${socket.id}`,
                error.message
            )
        })
    })
}