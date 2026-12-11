import express from "express"
import cors from "cors"
import helmet from "helmet"
import "dotenv/config"

import { rateLimit } from "express-rate-limit"
import { createServer } from "node:http"
import { Server } from "socket.io"

import {
    initializeCollaboration
} from "./sockets/collaboration.socket.js"

import {
    startDocumentCleanup,
    stopDocumentCleanup,
    destroyAllDocuments,
    getDocumentStats
} from "./services/document.service.js"

import { limits } from "./config/limits.js"

const app = express()

const PORT = Number(process.env.PORT || 3000)

const CLIENT_URL =
    process.env.CLIENT_URL ||
    "http://localhost:5173"

const server = createServer(app)

let shuttingDown = false

app.disable("x-powered-by")

app.use(helmet())

app.use(cors({
    origin: CLIENT_URL,
    methods: ["GET", "POST"]
}))

app.use(express.json({
    limit: "32kb"
}))

app.use(rateLimit({
    windowMs: 60000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests"
    }
}))

const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    },

    allowRequest: (req, callback) => {
        const origin = req.headers.origin

        callback(
            null,
            !shuttingDown &&
            origin === CLIENT_URL
        )
    },

    maxHttpBufferSize:
        limits.maxUpdateSize + 65536,

    pingInterval: 25000,
    pingTimeout: 20000,

    perMessageDeflate: false,

    httpCompression: false
})

initializeCollaboration(io)

startDocumentCleanup()

app.get("/health", (req, res) => {
    res.status(shuttingDown ? 503 : 200).json({
        success: !shuttingDown,
        service: "CodeSync Collaboration Service",
        status: shuttingDown
            ? "shutting-down"
            : "healthy",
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

        rooms: getDocumentStats(),

        connections: {
            active: io.engine.clientsCount,
            maximum: limits.maxConnections
        },

        memory: {
            rssMB: toMB(memory.rss),
            heapUsedMB: toMB(memory.heapUsed),
            heapTotalMB: toMB(memory.heapTotal),
            externalMB: toMB(memory.external)
        },

        uptime: Math.floor(process.uptime())
    })
})

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    })
})

const shutdown = (signal) => {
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

    io.close(() => {
        destroyAllDocuments()

        clearTimeout(forceShutdown)

        console.log(
            "Collaboration Service stopped"
        )

        process.exit(0)
    })
}

process.on("SIGINT", () => shutdown("SIGINT"))

process.on("SIGTERM", () => shutdown("SIGTERM"))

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
        `Maximum connections: ${limits.maxConnections}`
    )
})