import * as Y from "yjs"
import { Awareness } from "y-protocols/awareness"
import { limits } from "../config/limits.js"

const documents = new Map()

let cleanupTimer = null

export const getDocument = (roomId) => {
    return documents.get(roomId) || null
}

export const createDocument = (roomId) => {
    if (documents.has(roomId)) {
        return documents.get(roomId)
    }

    if (documents.size >= limits.maxRooms) {
        throw new Error("Maximum workspace capacity reached")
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
        throw new Error("Workspace is full")
    }

    for (const [id, registeredClientId] of room.participants) {
        if (
            id !== socketId &&
            registeredClientId === clientId
        ) {
            throw new Error("Client ID is already connected")
        }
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
    }
}

export const touchDocument = (roomId) => {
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

        const size = Y.encodeStateAsUpdate(
            candidate
        ).byteLength

        if (size > limits.maxDocumentSize) {
            throw new Error("Workspace document size limit exceeded")
        }

        Y.applyUpdate(room.doc, update)

        room.documentSize = size
        room.lastActivity = Date.now()

        return room
    } finally {
        candidate.destroy()
    }
}

export const destroyDocument = (roomId) => {
    const room = getDocument(roomId)

    if (!room) return false

    if (room.participants.size > 0) {
        return false
    }

    room.awareness.destroy()
    room.doc.destroy()
    room.participants.clear()

    documents.delete(roomId)

    console.log(`Workspace destroyed: ${roomId}`)

    return true
}

export const cleanupDocuments = () => {
    const now = Date.now()

    let removed = 0

    for (const [roomId, room] of documents) {
        if (
            room.participants.size === 0 &&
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

export const getDocuments = () => documents

export const getDocumentStats = () => {
    let activeRooms = 0
    let inactiveRooms = 0
    let participants = 0
    let documentBytes = 0

    for (const room of documents.values()) {
        participants += room.participants.size
        documentBytes += room.documentSize

        if (room.participants.size > 0) {
            activeRooms++
        } else {
            inactiveRooms++
        }
    }

    return {
        totalRooms: documents.size,
        activeRooms,
        inactiveRooms,
        participants,
        documentBytes
    }
}

export const destroyAllDocuments = () => {
    stopDocumentCleanup()

    for (const room of documents.values()) {
        room.awareness.destroy()
        room.doc.destroy()
        room.participants.clear()
    }

    documents.clear()
}