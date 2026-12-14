import "dotenv/config"
import * as Y from "yjs"

import {
    redisClient,
    transactionClient
} from "../config/redis.js"

import { limits } from "../config/limits.js"

const PREFIX =
    process.env.REDIS_KEY_PREFIX || "codesync"

const TTL =
    Number(process.env.REDIS_DOCUMENT_TTL || 1800)

const MAX_RETRIES = 10

let transactionQueue = Promise.resolve()

const getKey = roomId =>
    `${PREFIX}:document:${roomId}`

const encode = update =>
    Buffer.from(update).toString("base64")

const decode = value =>
    new Uint8Array(Buffer.from(value, "base64"))

const enqueueTransaction = operation => {
    const result = transactionQueue.then(operation)

    transactionQueue = result.catch(() => {})

    return result
}

export const loadRedisDocument = async roomId => {
    const value = await redisClient.get(
        getKey(roomId)
    )

    return value ? decode(value) : null
}

export const mergeRedisDocument = (roomId, update) => {
    return enqueueTransaction(async () => {
        const key = getKey(roomId)

        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            const doc = new Y.Doc()

            try {
                await transactionClient.watch(key)

                const existing =
                    await transactionClient.get(key)

                if (existing) {
                    Y.applyUpdate(doc, decode(existing))
                }

                Y.applyUpdate(doc, update)

                const merged = Y.encodeStateAsUpdate(doc)

                if (merged.byteLength > limits.maxDocumentSize) {
                    throw new Error(
                        "Workspace document size limit exceeded"
                    )
                }

                const result = await transactionClient
                    .multi()
                    .set(key, encode(merged), {
                        EX: TTL
                    })
                    .exec()

                if (result !== null) {
                    return merged
                }
            } catch (error) {
                if (error.name !== "WatchError") {
                    throw error
                }
            } finally {
                doc.destroy()

                if (transactionClient.isReady) {
                    await transactionClient
                        .unwatch()
                        .catch(() => {})
                }
            }

            await new Promise(resolve =>
                setTimeout(
                    resolve,
                    10 + Math.floor(Math.random() * 30)
                )
            )
        }

        throw new Error(
            "Workspace synchronization busy. Please retry."
        )
    })
}

export const initializeRedisDocument = async roomId => {
    const doc = new Y.Doc()

    try {
        return await mergeRedisDocument(
            roomId,
            Y.encodeStateAsUpdate(doc)
        )
    } finally {
        doc.destroy()
    }
}

export const refreshRedisDocument = async roomId => {
    return redisClient.expire(
        getKey(roomId),
        TTL
    )
}

export const flushRedisTransactions = async () => {
    await transactionQueue
}