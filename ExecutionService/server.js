import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import helmet from "helmet"
import { rateLimit } from "express-rate-limit"

import executionRoutes from "./routes/execution.routes.js"

dotenv.config()

const app = express()

const PORT = Number(process.env.PORT || 3001)

const HOST =
    process.env.HOST || "127.0.0.1"

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173"

app.disable("x-powered-by")

app.use(helmet())

app.use(cors({
    origin: CLIENT_URL,
    methods: ["GET", "POST", "OPTIONS"]
}))

app.use(express.json({
    limit: "1mb"
}))

const executionLimiter = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many execution requests"
    }
})

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        service: "CodeSync Execution Service",
        status: "healthy",
        message: "CodeSync Execution Service is running",
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    })
})

app.use(
    "/api/execution",
    executionLimiter,
    executionRoutes
)

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    })
})

app.use((error, req, res, next) => {
    console.error(error.message)

    if (res.headersSent) return next(error)

    res.status(error.status || 500).json({
        success: false,
        message: error.status === 413
            ? "Request payload too large"
            : "Internal execution service error"
    })
})

app.listen(PORT, HOST, () => {
    console.log(
        `Execution Service running on ${HOST}:${PORT}`
    )
})