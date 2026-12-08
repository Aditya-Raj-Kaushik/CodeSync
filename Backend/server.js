import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import cors from "cors"
import dotenv from "dotenv"
import * as Y from "yjs"

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173"

app.use(cors({ origin: CLIENT_URL }))
app.use(express.json())

const httpServer = createServer(app)

const io = new Server(httpServer, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    }
})

const documents = new Map()

const getDocument = (roomId) => {
    if (!documents.has(roomId)) {
        documents.set(roomId, new Y.Doc())
    }

    return documents.get(roomId)
}

io.on("connection", (socket) => {
    console.log(`Client connected: ${socket.id}`)

    socket.on("join-room", async (roomId) => {
        await socket.join(roomId)

        const doc = getDocument(roomId)

        socket.emit("sync-document", Y.encodeStateAsUpdate(doc))

        console.log(`${socket.id} joined ${roomId}`)
    })

    socket.on("document-update", ({ roomId, update }) => {
        if (!socket.rooms.has(roomId)) return

        const doc = getDocument(roomId)

        Y.applyUpdate(doc, new Uint8Array(update))

        socket.to(roomId).emit("document-update", update)
    })

    socket.on("disconnect", () => {
        console.log(`Client disconnected: ${socket.id}`)
    })
})

app.get("/health", (req, res) => {
    res.status(200).json({
        message: "ok",
        success: true
    })
})

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})