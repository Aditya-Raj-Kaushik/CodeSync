import "dotenv/config"

const getLimit = (key, fallback) => {
    const value = Number(process.env[key])

    return Number.isSafeInteger(value) && value > 0
        ? value
        : fallback
}

export const limits = Object.freeze({
    roomTTL: getLimit("ROOM_TTL", 1800000),

    cleanupInterval: getLimit(
        "ROOM_CLEANUP_INTERVAL",
        60000
    ),

    maxRooms: getLimit("MAX_ROOMS", 100),

    maxParticipants: getLimit(
        "MAX_PARTICIPANTS_PER_ROOM",
        20
    ),

    maxConnections: getLimit(
        "MAX_CONNECTIONS",
        200
    ),

    maxDocumentSize: getLimit(
        "MAX_DOCUMENT_SIZE",
        10485760
    ),

    maxUpdateSize: getLimit(
        "MAX_UPDATE_SIZE",
        1048576
    ),

    maxAwarenessSize: getLimit(
        "MAX_AWARENESS_SIZE",
        16384
    ),

    maxEventsPerSecond: getLimit(
        "MAX_EVENTS_PER_SECOND",
        100
    ),

    maxJoinEventsPerMinute: getLimit(
        "MAX_JOIN_EVENTS_PER_MINUTE",
        10
    )
})