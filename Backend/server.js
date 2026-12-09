import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import cors from "cors"
import dotenv from "dotenv"
import { initializeCollaboration } from "./sockets/collaboration.socket.js"

dotenv.config()

const app = express()

const PORT = process.env.PORT || 3000
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173"

app.use(cors({
    origin: CLIENT_URL
}))

app.use(express.json())

const httpServer = createServer(app)

const io = new Server(httpServer, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    }
})

initializeCollaboration(io)

app.get("/health", (req, res) => {
    res.status(200).json({
        message: "CodeSync backend is running",
        success: true
    })
})

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})