import * as decoding from "lib0/decoding"
import * as encoding from "lib0/encoding"

import { limits } from "../config/limits.js"

import {
    isRedisHealthy
} from "../config/redis.js"

import {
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

const getSocketRoom = roomId =>
    `workspace:${roomId}`

const createRemovalUpdate = update => {
    const decoder = decoding.createDecoder(update)

    decoding.readVarUint(decoder)

    const clientId = decoding.readVarUint(decoder)
    const clock = decoding.readVarUint(decoder)

    const encoder = encoding.createEncoder()

    encoding.writeVarUint(encoder, 1)
    encoding.writeVarUint(encoder, clientId)
    encoding.writeVarUint(encoder, clock)
    encoding.writeVarString(encoder, "null")

    return encoding.toUint8Array(encoder)
}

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

        socket.data.instance =
            process.env.PORT || "3000"

        const emitError = (message, fatal = false) => {
            socket.emit("collaboration-error", {
                message,
                fatal
            })
        }

        const leaveRoom = () => {
            if (!currentRoom) return

            const roomId = currentRoom
            const roomName = getSocketRoom(roomId)

            currentRoom = null
            currentClientId = null

            if (socket.data.awarenessUpdate) {
                const update = new Uint8Array(
                    Buffer.from(
                        socket.data.awarenessUpdate,
                        "base64"
                    )
                )

                socket
                    .to(roomName)
                    .emit(
                        "awareness-update",
                        createRemovalUpdate(update)
                    )
            }

            delete socket.data.awarenessUpdate
            delete socket.data.awarenessClientId
            delete socket.data.roomId

            leaveDocument(roomId, socket.id)

            socket.leave(roomName)

            console.log(
                `Socket ${socket.id} left ${roomId}`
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
                if (!isRedisHealthy()) {
                    throw new Error("Redis unavailable")
                }

                if (
                    !limiter.allow(
                        "join",
                        limits.maxJoinEventsPerMinute,
                        60000
                    )
                ) {
                    throw new Error("Join rate limit exceeded")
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

                const roomName = getSocketRoom(roomId)

                const participants = await io
                    .in(roomName)
                    .fetchSockets()

                if (
                    participants.length >= limits.maxParticipants
                ) {
                    throw new Error("Workspace participant limit reached")
                }

                if (
                    participants.some(participant =>
                        participant.data.awarenessClientId ===
                        awarenessClientId
                    )
                ) {
                    throw new Error("Duplicate awareness client ID")
                }

                if (!socket.connected) return

                joinDocument(
                    roomId,
                    socket.id,
                    awarenessClientId
                )

                currentRoom = roomId
                currentClientId = awarenessClientId

                socket.data.roomId = roomId
                socket.data.awarenessClientId = awarenessClientId

                await socket.join(roomName)

                if (!socket.connected) {
                    leaveRoom()
                    return
                }

                const update = await restoreDocument(roomId)

                if (
                    !socket.connected ||
                    currentRoom !== roomId
                ) {
                    return
                }

                socket.emit("sync-document", update)

                const activeParticipants = await io
                    .in(roomName)
                    .fetchSockets()

                for (const participant of activeParticipants) {
                    if (participant.id === socket.id) continue

                    const awareness =
                        participant.data.awarenessUpdate

                    if (awareness) {
                        socket.emit(
                            "awareness-update",
                            new Uint8Array(
                                Buffer.from(
                                    awareness,
                                    "base64"
                                )
                            )
                        )
                    }
                }

                console.log(
                    `Socket ${socket.id} joined ${roomId} on instance ${socket.data.instance}`
                )
            } catch (error) {
                leaveRoom()

                emitError(error.message, true)
            } finally {
                joining = false
            }
        })

        socket.on("document-update", async data => {
            try {
                const { roomId, update } = data || {}

                if (!currentRoom || currentRoom !== roomId) {
                    throw new Error("Invalid workspace")
                }

                if (!isRedisHealthy()) {
                    throw new Error("Redis unavailable")
                }

                if (
                    !isValidUpdate(
                        update,
                        limits.maxUpdateSize
                    )
                ) {
                    throw new Error("Invalid document update")
                }

                await applyDocumentUpdate(
                    roomId,
                    new Uint8Array(update)
                )

                io.to(getSocketRoom(roomId))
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

                const awarenessUpdate =
                    new Uint8Array(update)

                const valid = validateAwarenessUpdate(
                    awarenessUpdate,
                    currentClientId
                )

                if (valid === false) {
                    throw new Error("Invalid awareness state")
                }

                socket.data.awarenessUpdate =
                    Buffer.from(awarenessUpdate)
                        .toString("base64")

                touchDocument(roomId)

                socket
                    .to(getSocketRoom(roomId))
                    .emit(
                        "awareness-update",
                        awarenessUpdate
                    )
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

        console.log(
            `Socket ${socket.id} connected to instance ${socket.data.instance}`
        )
    })
}