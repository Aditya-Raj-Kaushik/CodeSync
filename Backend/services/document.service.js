import { limits } from "../config/limits.js"

import {
    loadRedisDocument,
    initializeRedisDocument,
    mergeRedisDocument,
    refreshRedisDocument,
    flushRedisTransactions
} from "./redisDocument.service.js"

const documents = new Map()

let cleanupTimer = null
let cleanupRunning = false

export const getDocument = roomId =>
    documents.get(roomId) || null

export const createDocument = roomId => {
    const existing = getDocument(roomId)

    if (existing) return existing

    if (documents.size >= limits.maxRooms) {
        throw new Error("Maximum local workspace limit reached")
    }

    const now = Date.now()

    const room = {
        roomId,
        participants: new Map(),
        createdAt: now,
        lastActivity: now,
        emptySince: now,
        documentSize: 0
    }

    documents.set(roomId, room)

    return room
}

export const restoreDocument = async roomId => {
    let update = await loadRedisDocument(roomId)

    if (!update) {
        update = await initializeRedisDocument(roomId)
    }

    if (update.byteLength > limits.maxDocumentSize) {
        throw new Error("Stored document exceeds size limit")
    }

    return update
}

export const joinDocument = (
    roomId,
    socketId,
    clientId
) => {
    const room = createDocument(roomId)

    if (
        room.participants.size >= limits.maxParticipants &&
        !room.participants.has(socketId)
    ) {
        throw new Error("Local participant limit reached")
    }

    room.participants.set(socketId, clientId)

    room.lastActivity = Date.now()
    room.emptySince = null

    return room
}

export const leaveDocument = (roomId, socketId) => {
    const room = getDocument(roomId)

    if (!room) return

    room.participants.delete(socketId)
    room.lastActivity = Date.now()

    if (room.participants.size === 0) {
        room.emptySince = Date.now()

        refreshRedisDocument(roomId)
            .catch(error => {
                console.error(error.message)
            })
    }
}

export const touchDocument = roomId => {
    const room = getDocument(roomId)

    if (room) {
        room.lastActivity = Date.now()
    }
}

export const applyDocumentUpdate = async (roomId, update) => {
    const room = getDocument(roomId)

    if (!room) {
        throw new Error("Workspace does not exist")
    }

    const merged = await mergeRedisDocument(
        roomId,
        update
    )

    room.documentSize = merged.byteLength
    room.lastActivity = Date.now()

    return merged
}

export const destroyDocument = roomId => {
    const room = getDocument(roomId)

    if (!room || room.participants.size > 0) {
        return false
    }

    documents.delete(roomId)

    return true
}

export const cleanupDocuments = async () => {
    if (cleanupRunning) return

    cleanupRunning = true

    try {
        const now = Date.now()

        for (const [roomId, room] of documents) {
            if (room.participants.size > 0) {
                await refreshRedisDocument(roomId)

                continue
            }

            if (
                room.emptySince !== null &&
                now - room.emptySince >= limits.roomTTL
            ) {
                destroyDocument(roomId)
            }
        }
    } catch (error) {
        console.error(
            "Workspace cleanup failed:",
            error.message
        )
    } finally {
        cleanupRunning = false
    }
}

export const startDocumentCleanup = () => {
    if (cleanupTimer) return

    cleanupTimer = setInterval(
        cleanupDocuments,
        limits.cleanupInterval
    )

    cleanupTimer.unref()
}

export const stopDocumentCleanup = () => {
    if (!cleanupTimer) return

    clearInterval(cleanupTimer)

    cleanupTimer = null
}

export const getDocuments = () => documents

export const getDocumentStats = () => {
    let activeRooms = 0
    let inactiveRooms = 0
    let participants = 0
    let documentBytes = 0

    for (const room of documents.values()) {
        if (room.participants.size > 0) {
            activeRooms++
        } else {
            inactiveRooms++
        }

        participants += room.participants.size
        documentBytes += room.documentSize
    }

    return {
        totalRooms: documents.size,
        activeRooms,
        inactiveRooms,
        participants,
        documentBytes
    }
}

export const flushDocumentWrites = async () => {
    await flushRedisTransactions()
}

export const destroyAllDocuments = () => {
    documents.clear()
}