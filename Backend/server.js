import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import cors from "cors"
import dotenv from "dotenv"

dotenv.config()

const app = express()

const PORT = process.env.PORT || 3000
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173"

app.use(cors({
    origin: CLIENT_URL,
    credentials: true
}))

app.use(express.json())

const httpServer = createServer(app)

const io = new Server(httpServer, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"],
        credentials: true
    }
})

io.on("connection", (socket) => {
    console.log(`Client connected: ${socket.id}`)

    socket.on("disconnect", () => {
        console.log(`Client disconnected: ${socket.id}`)
    })
})

app.get("/health", (req, res) => {
    res.status(200).json({
        message: "CodeSync backend is running",
        success: true
    })
})

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})