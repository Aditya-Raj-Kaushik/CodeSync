import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import helmet from "helmet"
import { rateLimit } from "express-rate-limit"
import executionRoutes from "./routes/execution.routes.js"

dotenv.config()

const app = express()

const PORT = process.env.PORT || 3001

app.use(helmet())

app.use(cors({
    origin: process.env.CLIENT_URL ||
        "http://localhost:5173"
}))

app.use(express.json({
    limit: "1mb"
}))

app.use("/api/execution", rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many execution requests"
    }
}))

app.use("/api/execution", executionRoutes)

app.get("/health", (req, res) => {
    res.json({
        success: true,
        message: "CodeSync Execution Service is running"
    })
})

app.use((error, req, res, next) => {
    res.status(error.status || 500).json({
        success: false,
        message: error.status === 413
            ? "Request is too large"
            : "Invalid request or server error"
    })
})

app.listen(PORT, "127.0.0.1", () => {
    console.log(
        `Execution Service running on port ${PORT}`
    )
})