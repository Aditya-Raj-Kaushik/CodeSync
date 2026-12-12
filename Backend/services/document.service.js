import * as Y from "yjs"
import { Awareness } from "y-protocols/awareness"
import { limits } from "../config/limits.js"
import {
    saveRedisDocument,
    loadRedisDocument,
    refreshRedisDocument,
    deleteRedisDocument
} from "./redisDocument.service.js"

const documents = new Map()
const loadingRooms = new Map()
const pendingWrites = new Map()

let cleanupTimer = null

const queueWrite = (roomId, operation) => {
    const previous =
        pendingWrites.get(roomId) || Promise.resolve()

    const current = previous
        .catch(() => {})
        .then(operation)

    pendingWrites.set(roomId, current)

    current
        .catch(error => {
            console.error(
                `Redis operation failed for ${roomId}:`,
                error.message
            )
        })
        .finally(() => {
            if (pendingWrites.get(roomId) === current) {
                pendingWrites.delete(roomId)
            }
        })

    return current
}

const persistDocument = room => {
    return queueWrite(room.roomId, () => {
        return saveRedisDocument(room.roomId, room.doc)
    })
}

export const getDocument = roomId => {
    return documents.get(roomId) || null
}

export const createDocument = roomId => {
    const existing = getDocument(roomId)

    if (existing) return existing

    if (documents.size >= limits.maxRooms) {
        throw new Error("Maximum workspace limit reached")
    }

    const doc = new Y.Doc()
    const awareness = new Awareness(doc)

    awareness.setLocalState(null)

    const now = Date.now()

    const room = {
        roomId,
        doc,
        awareness,
        participants: new Map(),
        createdAt: now,
        lastActivity: now,
        emptySince: now,
        documentSize: Y.encodeStateAsUpdate(doc).byteLength
    }

    documents.set(roomId, room)

    console.log(`Workspace created: ${roomId}`)

    return room
}

export const restoreDocument = async roomId => {
    const existing = getDocument(roomId)

    if (existing) return existing

    if (loadingRooms.has(roomId)) {
        return loadingRooms.get(roomId)
    }

    const loading = (async () => {
        const pending = pendingWrites.get(roomId)

        if (pending) {
            await pending.catch(() => {})
        }

        const update = await loadRedisDocument(roomId)

        const room = createDocument(roomId)

        if (update) {
            try {
                Y.applyUpdate(room.doc, update)

                room.documentSize =
                    Y.encodeStateAsUpdate(room.doc).byteLength

                if (room.documentSize > limits.maxDocumentSize) {
                    throw new Error("Stored document exceeds size limit")
                }

                console.log(
                    `Workspace restored from Redis: ${roomId}`
                )
            } catch (error) {
                room.awareness.destroy()
                room.doc.destroy()
                documents.delete(roomId)

                throw error
            }
        }

        return room
    })()

    loadingRooms.set(roomId, loading)

    try {
        return await loading
    } finally {
        loadingRooms.delete(roomId)
    }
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
        throw new Error("Workspace participant limit reached")
    }

    for (const [id, existingClientId] of room.participants) {
        if (id !== socketId && existingClientId === clientId) {
            throw new Error("Duplicate awareness client ID")
        }
    }

    room.participants.set(socketId, clientId)

    room.lastActivity = Date.now()
    room.emptySince = null

    persistDocument(room).catch(() => {})

    return room
}

export const leaveDocument = (roomId, socketId) => {
    const room = getDocument(roomId)

    if (!room) return

    room.participants.delete(socketId)
    room.lastActivity = Date.now()

    if (room.participants.size === 0) {
        room.emptySince = Date.now()

        persistDocument(room).catch(() => {})
    }
}

export const touchDocument = roomId => {
    const room = getDocument(roomId)

    if (room) {
        room.lastActivity = Date.now()
    }
}

export const applyDocumentUpdate = (roomId, update) => {
    const room = getDocument(roomId)

    if (!room) {
        throw new Error("Workspace does not exist")
    }

    const candidate = new Y.Doc()

    try {
        Y.applyUpdate(
            candidate,
            Y.encodeStateAsUpdate(room.doc)
        )

        Y.applyUpdate(candidate, update)

        const size =
            Y.encodeStateAsUpdate(candidate).byteLength

        if (size > limits.maxDocumentSize) {
            throw new Error(
                "Workspace document size limit exceeded"
            )
        }

        Y.applyUpdate(room.doc, update)

        room.documentSize = size
        room.lastActivity = Date.now()

        persistDocument(room).catch(() => {})

        return room
    } finally {
        candidate.destroy()
    }
}

export const destroyDocument = roomId => {
    const room = getDocument(roomId)

    if (!room) return false

    if (room.participants.size > 0) {
        return false
    }

    documents.delete(roomId)

    queueWrite(roomId, async () => {
        try {
            await deleteRedisDocument(roomId)
        } finally {
            room.awareness.destroy()
            room.doc.destroy()
            room.participants.clear()
        }
    }).catch(() => {})

    console.log(`Workspace destroyed: ${roomId}`)

    return true
}

export const cleanupDocuments = () => {
    const now = Date.now()

    let removed = 0

    for (const [roomId, room] of documents) {
        if (room.participants.size > 0) {
            if (!pendingWrites.has(roomId)) {
                persistDocument(room).catch(() => {})
            }

            continue
        }

        if (
            room.emptySince !== null &&
            now - room.emptySince >= limits.roomTTL
        ) {
            if (destroyDocument(roomId)) {
                removed++
            }
        }
    }

    if (removed > 0) {
        console.log(
            `Workspace cleanup: ${removed} expired room(s) removed`
        )
    }

    return removed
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

export const getDocuments = () => {
    return documents
}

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
    await Promise.allSettled(
        Array.from(pendingWrites.values())
    )
}

export const destroyAllDocuments = () => {
    for (const room of documents.values()) {
        room.awareness.destroy()
        room.doc.destroy()
        room.participants.clear()
    }

    documents.clear()
}