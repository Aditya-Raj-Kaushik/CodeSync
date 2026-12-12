import "dotenv/config"
import * as Y from "yjs"
import { redisClient } from "../config/redis.js"

const PREFIX =
    process.env.REDIS_KEY_PREFIX || "codesync"

const TTL =
    Number(process.env.REDIS_DOCUMENT_TTL || 1800)

const getKey = roomId =>
    `${PREFIX}:document:${roomId}`

export const saveRedisDocument = async (roomId, doc) => {
    const update = Y.encodeStateAsUpdate(doc)

    const encoded = Buffer
        .from(update)
        .toString("base64")

    await redisClient.set(getKey(roomId), encoded, {
        EX: TTL
    })
}

export const loadRedisDocument = async roomId => {
    const encoded = await redisClient.get(
        getKey(roomId)
    )

    if (!encoded) return null

    return new Uint8Array(
        Buffer.from(encoded, "base64")
    )
}

export const refreshRedisDocument = async roomId => {
    await redisClient.expire(getKey(roomId), TTL)
}

export const deleteRedisDocument = async roomId => {
    await redisClient.del(getKey(roomId))
}