import {
    applyAwarenessUpdate,
    encodeAwarenessUpdate,
    removeAwarenessStates
} from "y-protocols/awareness"

import * as Y from "yjs"

import { limits } from "../config/limits.js"

import {
    getDocument,
    joinDocument,
    leaveDocument,
    touchDocument,
    applyDocumentUpdate,
    restoreDocument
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

export const initializeCollaboration = io => {
    io.use((socket, next) => {
        if (io.engine.clientsCount > limits.maxConnections) {
            return next(
                new Error("Maximum connection limit reached")
            )
        }

        next()
    })

    io.on("connection", socket => {
        let currentRoom = null
        let currentClientId = null
        let joining = false

        const limiter = new SocketRateLimiter()

        const getSocketRoom = roomId =>
            `workspace:${roomId}`

        const emitError = (message, fatal = false) => {
            socket.emit("collaboration-error", {
                message,
                fatal
            })
        }

        const leaveRoom = () => {
            if (!currentRoom) return

            const roomId = currentRoom
            const clientId = currentClientId
            const room = getDocument(roomId)

            currentRoom = null
            currentClientId = null

            if (room) {
                if (clientId !== null) {
                    removeAwarenessStates(
                        room.awareness,
                        [clientId],
                        socket.id
                    )

                    const update = encodeAwarenessUpdate(
                        room.awareness,
                        [clientId]
                    )

                    socket
                        .to(getSocketRoom(roomId))
                        .emit("awareness-update", update)
                }

                leaveDocument(roomId, socket.id)
            }

            socket.leave(getSocketRoom(roomId))

            console.log(
                `Socket ${socket.id} left workspace ${roomId}`
            )
        }

        socket.use((packet, next) => {
            if (
                !limiter.allow(
                    "events",
                    limits.maxEventsPerSecond,
                    1000
                )
            ) {
                emitError(
                    "Socket event rate limit exceeded",
                    true
                )

                socket.disconnect(true)

                return
            }

            next()
        })

        socket.on("join-room", async data => {
            if (joining) return

            joining = true

            try {
                if (
                    !limiter.allow(
                        "join",
                        limits.maxJoinEventsPerMinute,
                        60000
                    )
                ) {
                    throw new Error(
                        "Workspace join rate limit exceeded"
                    )
                }

                const {
                    roomId,
                    awarenessClientId
                } = data || {}

                if (!isValidRoomId(roomId)) {
                    throw new Error("Invalid workspace ID")
                }

                if (!isValidClientId(awarenessClientId)) {
                    throw new Error("Invalid awareness client ID")
                }

                leaveRoom()

                await restoreDocument(roomId)

                if (!socket.connected) return

                const room = joinDocument(
                    roomId,
                    socket.id,
                    awarenessClientId
                )

                currentRoom = roomId
                currentClientId = awarenessClientId

                await socket.join(getSocketRoom(roomId))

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

                if (awarenessClients.length > 0) {
                    socket.emit(
                        "awareness-update",
                        encodeAwarenessUpdate(
                            room.awareness,
                            awarenessClients
                        )
                    )
                }

                console.log(
                    `Socket ${socket.id} joined workspace ${roomId}`
                )
            } catch (error) {
                leaveRoom()

                emitError(error.message, true)
            } finally {
                joining = false
            }
        })

        socket.on("document-update", data => {
            try {
                const { roomId, update } = data || {}

                if (!currentRoom || currentRoom !== roomId) {
                    throw new Error("Invalid workspace")
                }

                if (
                    !isValidUpdate(
                        update,
                        limits.maxUpdateSize
                    )
                ) {
                    throw new Error("Invalid document update")
                }

                applyDocumentUpdate(
                    roomId,
                    new Uint8Array(update)
                )

                socket
                    .to(getSocketRoom(roomId))
                    .emit("document-update", update)
            } catch (error) {
                emitError(error.message, true)
            }
        })

        socket.on("awareness-update", data => {
            try {
                const { roomId, update } = data || {}

                if (!currentRoom || currentRoom !== roomId) {
                    throw new Error("Invalid workspace")
                }

                if (
                    !isValidUpdate(
                        update,
                        limits.maxAwarenessSize
                    )
                ) {
                    throw new Error("Invalid awareness update")
                }

                const room = getDocument(roomId)

                if (!room) {
                    throw new Error("Workspace does not exist")
                }

                const awarenessUpdate = new Uint8Array(update)

                const valid = validateAwarenessUpdate(
                    awarenessUpdate,
                    currentClientId
                )

                if (valid === false) {
                    throw new Error("Invalid awareness state")
                }

                applyAwarenessUpdate(
                    room.awareness,
                    awarenessUpdate,
                    socket.id
                )

                touchDocument(roomId)

                socket
                    .to(getSocketRoom(roomId))
                    .emit("awareness-update", awarenessUpdate)
            } catch (error) {
                emitError(error.message)
            }
        })

        socket.on("leave-room", leaveRoom)

        socket.on("disconnecting", leaveRoom)

        socket.on("disconnect", () => {
            limiter.clear()

            console.log(
                `Socket disconnected: ${socket.id}`
            )
        })

        console.log(`Socket connected: ${socket.id}`)
    })
}