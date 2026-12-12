import "dotenv/config"
import { createClient } from "redis"

const REDIS_URL =
    process.env.REDIS_URL || "redis://127.0.0.1:6379"

export const redisClient = createClient({
    url: REDIS_URL,
    disableOfflineQueue: true,
    socket: {
        connectTimeout: 5000,
        reconnectStrategy: retries =>
            Math.min(retries * 200, 3000)
    }
})

redisClient.on("error", error => {
    console.error("Redis error:", error.message)
})

redisClient.on("connect", () => {
    console.log("Connecting to Redis...")
})

redisClient.on("ready", () => {
    console.log("Redis connected successfully")
})

redisClient.on("reconnecting", () => {
    console.log("Reconnecting to Redis...")
})

export const connectRedis = async () => {
    if (!redisClient.isOpen) {
        await redisClient.connect()
    }
}

export const disconnectRedis = async () => {
    if (redisClient.isOpen) {
        await redisClient.close()
    }
}

export const isRedisHealthy = () => {
    return redisClient.isReady
}