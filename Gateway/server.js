import express from "express"
import cors from "cors"
import helmet from "helmet"
import morgan from "morgan"
import "dotenv/config"

import { createServer } from "node:http"
import { rateLimit } from "express-rate-limit"
import { createProxyMiddleware } from "http-proxy-middleware"

import { requestId } from "./middleware/requestId.js"

import healthRoutes, {
    collaborationUrls,
    getNextCollaborationTarget,
    startHealthChecks,
    stopHealthChecks
} from "./routes/health.routes.js"

const app = express()
const server = createServer(app)

const PORT = Number(process.env.PORT || 4000)

const HOST =
    process.env.HOST || "127.0.0.1"

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173"

const EXECUTION_URL =
    process.env.EXECUTION_URL ||
    "http://127.0.0.1:3001"

const PROXY_TIMEOUT =
    Number(process.env.PROXY_TIMEOUT || 60000)

const activeSockets = new Set()

let shuttingDown = false

app.disable("x-powered-by")

app.use(helmet())

app.use(cors({
    origin: CLIENT_URL,
    methods: ["GET", "POST", "OPTIONS"],
    exposedHeaders: ["X-Request-ID"]
}))

app.use(requestId)

morgan.token(
    "request-id",
    req => req.requestId
)

app.use(
    morgan(
        ":request-id :method :url :status :response-time ms"
    )
)

const apiLimiter = rateLimit({
    windowMs: 60000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests"
    }
})

const executionLimiter = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Execution rate limit exceeded"
    }
})

const handleProxyError = (error, req, res) => {
    console.error(
        "Proxy error:",
        error.message
    )

    if (typeof res.writeHead === "function") {
        if (res.headersSent) {
            res.destroy()

            return
        }

        res.writeHead(502, {
            "Content-Type": "application/json"
        })

        res.end(JSON.stringify({
            success: false,
            message: "Upstream service unavailable",
            requestId: req.requestId
        }))
    } else {
        res.destroy()
    }
}

const collaborationProxies = new Map(
    collaborationUrls.map(url => [
        url,
        createProxyMiddleware({
            target: url,
            changeOrigin: true,
            pathFilter: "/socket.io",
            proxyTimeout: PROXY_TIMEOUT,
            on: {
                error: handleProxyError
            }
        })
    ])
)

const executionProxy = createProxyMiddleware({
    target: EXECUTION_URL,
    pathFilter: "/api/execution",
    changeOrigin: true,
    proxyTimeout: PROXY_TIMEOUT,
    timeout: PROXY_TIMEOUT,
    on: {
        error: handleProxyError
    }
})

app.use("/health", apiLimiter, healthRoutes)

app.use((req, res, next) => {
    if (shuttingDown) {
        return res.status(503).json({
            success: false,
            message: "Gateway is shutting down"
        })
    }

    next()
})

app.use((req, res, next) => {
    if (
        req.path === "/api/execution" ||
        req.path.startsWith("/api/execution/")
    ) {
        return executionLimiter(req, res, next)
    }

    next()
})

app.use(executionProxy)

server.on("upgrade", (req, socket, head) => {
    if (shuttingDown) {
        socket.destroy()

        return
    }

    const pathname = new URL(
        req.url,
        "http://localhost"
    ).pathname

    if (
        pathname !== "/socket.io" &&
        !pathname.startsWith("/socket.io/")
    ) {
        socket.destroy()

        return
    }

    if (req.headers.origin !== CLIENT_URL) {
        socket.destroy()

        return
    }

    const target = getNextCollaborationTarget()

    if (!target) {
        socket.end(
            "HTTP/1.1 503 Service Unavailable\r\n" +
            "Connection: close\r\n\r\n"
        )

        return
    }

    const proxy = collaborationProxies.get(target)

    activeSockets.add(socket)

    socket.once("close", () => {
        activeSockets.delete(socket)
    })

    console.log(
        `WebSocket connection routed to ${target}`
    )

    proxy.upgrade(req, socket, head)
})

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Gateway route not found",
        requestId: req.requestId
    })
})

app.use((error, req, res, next) => {
    console.error(error.message)

    if (res.headersSent) return next(error)

    res.status(500).json({
        success: false,
        message: "Internal gateway error",
        requestId: req.requestId
    })
})

const shutdown = signal => {
    if (shuttingDown) return

    shuttingDown = true

    console.log(`${signal} received`)

    stopHealthChecks()

    for (const socket of activeSockets) {
        socket.destroy()
    }

    const timer = setTimeout(() => {
        process.exit(1)
    }, 10000)

    timer.unref()

    server.close(() => {
        clearTimeout(timer)

        process.exit(0)
    })
}

process.once("SIGINT", () => shutdown("SIGINT"))
process.once("SIGTERM", () => shutdown("SIGTERM"))

const startServer = async () => {
    try {
        await startHealthChecks()

        server.listen(PORT, HOST, () => {
            console.log(
                `API Gateway running on ${HOST}:${PORT}`
            )

            console.log(
                "Round-robin load balancing enabled"
            )

            collaborationUrls.forEach(url => {
                console.log(
                    `Collaboration instance: ${url}`
                )
            })

            console.log(
                `Execution Service: ${EXECUTION_URL}`
            )
        })
    } catch (error) {
        console.error(error.message)

        process.exit(1)
    }
}

startServer()