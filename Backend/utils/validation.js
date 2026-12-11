import * as decoding from "lib0/decoding"

export const isValidRoomId = (roomId) => {
    return (
        typeof roomId === "string" &&
        /^[a-zA-Z0-9-]{1,64}$/.test(roomId)
    )
}

export const isValidClientId = (clientId) => {
    return (
        Number.isSafeInteger(clientId) &&
        clientId >= 0 &&
        clientId <= 4294967295
    )
}

export const isValidUpdate = (update, maxSize) => {
    return (
        update instanceof Uint8Array &&
        update.byteLength > 0 &&
        update.byteLength <= maxSize
    )
}

export const validateAwarenessUpdate = (
    update,
    expectedClientId
) => {
    try {
        const decoder = decoding.createDecoder(update)

        const count = decoding.readVarUint(decoder)

        if (count !== 1) return false

        const clientId = decoding.readVarUint(decoder)
        const clock = decoding.readVarUint(decoder)

        if (
            clientId !== expectedClientId ||
            !Number.isSafeInteger(clock)
        ) {
            return false
        }

        const state = JSON.parse(
            decoding.readVarString(decoder)
        )

        if (decoding.hasContent(decoder)) {
            return false
        }

        if (state === null) return true

        if (
            typeof state !== "object" ||
            Array.isArray(state)
        ) {
            return false
        }

        if (state.user !== undefined) {
            if (
                typeof state.user?.name !== "string" ||
                !state.user.name.trim() ||
                state.user.name.length > 40
            ) {
                return false
            }
        }

        if (
            state.typing !== undefined &&
            typeof state.typing !== "boolean"
        ) {
            return false
        }

        if (
            state.activeFile !== undefined &&
            state.activeFile !== null &&
            (
                typeof state.activeFile !== "string" ||
                state.activeFile.length > 64
            )
        ) {
            return false
        }

        return true
    } catch {
        return false
    }
}