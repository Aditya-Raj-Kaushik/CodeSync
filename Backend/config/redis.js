import "dotenv/config"
import { createClient } from "redis"
import { createAdapter } from "@socket.io/redis-adapter"

const REDIS_URL =
    process.env.REDIS_URL || "redis://127.0.0.1:6379"

const options = {
    url: REDIS_URL,
    disableOfflineQueue: true,
    socket: {
        connectTimeout: 5000,
        reconnectStrategy: retries =>
            Math.min(retries * 200, 3000)
    }
}

export const redisClient = createClient(options)

export const transactionClient = redisClient.duplicate()
export const publisher = redisClient.duplicate()
export const subscriber = redisClient.duplicate()

const clients = [
    redisClient,
    transactionClient,
    publisher,
    subscriber
]

clients.forEach((client, index) => {
    client.on("error", error => {
        console.error(
            `Redis connection ${index}:`,
            error.message
        )
    })
})

export const connectRedis = async () => {
    await Promise.all(
        clients.map(client =>
            client.isOpen
                ? Promise.resolve()
                : client.connect()
        )
    )

    console.log("All Redis connections established")
}

export const initializeRedisAdapter = io => {
    io.adapter(
        createAdapter(publisher, subscriber, {
            requestsTimeout: 5000,
            publishOnSpecificResponseChannel: true
        })
    )

    console.log("Socket.IO Redis adapter initialized")
}

export const disconnectRedis = async () => {
    await Promise.allSettled(
        clients.map(client =>
            client.isOpen
                ? client.close()
                : Promise.resolve()
        )
    )
}

export const isRedisHealthy = () =>
    clients.every(client => client.isReady)