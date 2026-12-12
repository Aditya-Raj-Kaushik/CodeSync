import express from "express"
import cors from "cors"
import helmet from "helmet"
import "dotenv/config"

import { createServer } from "node:http"
import { Server } from "socket.io"
import { rateLimit } from "express-rate-limit"

import { limits } from "./config/limits.js"

import {
    connectRedis,
    disconnectRedis,
    isRedisHealthy
} from "./config/redis.js"

import {
    initializeCollaboration
} from "./sockets/collaboration.socket.js"

import {
    startDocumentCleanup,
    stopDocumentCleanup,
    getDocumentStats,
    destroyAllDocuments,
    flushDocumentWrites
} from "./services/document.service.js"

const app = express()
const server = createServer(app)

const PORT = Number(process.env.PORT || 3000)

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173"

let shuttingDown = false

app.disable("x-powered-by")

app.use(helmet())

app.use(
    cors({
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    })
)

app.use(express.json({ limit: "32kb" }))

app.use(
    rateLimit({
        windowMs: 60000,
        limit: 100,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message: "Too many requests"
        }
    })
)

const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    },
    allowRequest: (req, callback) => {
        const allowed =
            req.headers.origin === CLIENT_URL &&
            !shuttingDown &&
            isRedisHealthy()

        callback(null, allowed)
    },
    maxHttpBufferSize: limits.maxUpdateSize + 65536,
    pingInterval: 25000,
    pingTimeout: 20000,
    perMessageDeflate: false,
    httpCompression: false
})

initializeCollaboration(io)

app.get("/health", (req, res) => {
    const healthy =
        !shuttingDown && isRedisHealthy()

    res.status(healthy ? 200 : 503).json({
        success: healthy,
        service: "CodeSync Collaboration Service",
        status: shuttingDown
            ? "shutting-down"
            : healthy
                ? "healthy"
                : "degraded",
        redis: isRedisHealthy()
            ? "connected"
            : "disconnected",
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    })
})

app.get("/stats", (req, res) => {
    const memory = process.memoryUsage()

    const toMB = bytes =>
        Number((bytes / 1024 / 1024).toFixed(2))

    res.json({
        success: true,
        service: "CodeSync Collaboration Service",
        ...getDocumentStats(),
        connections: io.engine.clientsCount,
        redis: isRedisHealthy()
            ? "connected"
            : "disconnected",
        memory: {
            rss: toMB(memory.rss),
            heapTotal: toMB(memory.heapTotal),
            heapUsed: toMB(memory.heapUsed),
            external: toMB(memory.external)
        },
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    })
})

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    })
})

app.use((error, req, res, next) => {
    console.error(error.message)

    if (res.headersSent) {
        return next(error)
    }

    res.status(error.status || 500).json({
        success: false,
        message: "Request failed"
    })
})

const shutdown = signal => {
    if (shuttingDown) return

    shuttingDown = true

    console.log(
        `${signal} received. Shutting down...`
    )

    stopDocumentCleanup()

    const forceShutdown = setTimeout(() => {
        process.exit(1)
    }, 10000)

    forceShutdown.unref()

    io.close(async () => {
        try {
            await flushDocumentWrites()

            destroyAllDocuments()

            await disconnectRedis()

            clearTimeout(forceShutdown)

            console.log(
                "Collaboration Service stopped"
            )

            process.exit(0)
        } catch (error) {
            console.error(error.message)

            process.exit(1)
        }
    })
}

process.once("SIGINT", () => shutdown("SIGINT"))
process.once("SIGTERM", () => shutdown("SIGTERM"))

const startServer = async () => {
    try {
        await connectRedis()

        startDocumentCleanup()

        server.listen(PORT, "127.0.0.1", () => {
            console.log(
                `Collaboration Service running on port ${PORT}`
            )

            console.log(
                `Room expiration: ${limits.roomTTL / 60000} minutes`
            )

            console.log(
                `Maximum rooms: ${limits.maxRooms}`
            )

            console.log(
                `Maximum participants: ${limits.maxParticipants}`
            )

            console.log(
                `Maximum connections: ${limits.maxConnections}`
            )
        })
    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        )

        process.exit(1)
    }
}

startServer()