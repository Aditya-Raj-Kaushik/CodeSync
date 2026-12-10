import { useState, useEffect } from "react"
import * as Y from "yjs"
import { IndexeddbPersistence } from "y-indexeddb"
import {
    Wifi,
    WifiOff,
    FileCode2,
    ShieldCheck,
    LoaderCircle
} from "lucide-react"
import { SocketIOProvider } from "../providers/SocketIOProvider"
import { FileSystem } from "../services/fileSystem.service"
import { getLanguage } from "../utils/languages"
import Sidebar from "./Sidebar"
import EditorTabs from "./EditorTabs"
import CollaborativeEditor from "./CollaborativeEditor"

const getUserColor = (id) => {
    const hue = (id * 137.508) % 360

    return `hsl(${hue.toFixed(2)}, 75%, 65%)`
}

function CodeEditor({ session, onLeave }) {
    const [workspace, setWorkspace] = useState(null)
    const [entries, setEntries] = useState([])
    const [participants, setParticipants] = useState([])
    const [activeFile, setActiveFile] = useState(null)
    const [openFiles, setOpenFiles] = useState([])
    const [connected, setConnected] = useState(false)
    const [recoveryEnabled, setRecoveryEnabled] = useState(false)

    useEffect(() => {
        const ydoc = new Y.Doc()
        const fileSystem = new FileSystem(ydoc)

        const provider = new SocketIOProvider(
            import.meta.env.VITE_SERVER_URL ||
                "http://localhost:3000",
            session.roomId,
            ydoc
        )

        const awareness = provider.awareness

        awareness.setLocalStateField("user", {
            name: session.name,
            color: getUserColor(awareness.clientID)
        })

        awareness.setLocalStateField("typing", false)
        awareness.setLocalStateField("activeFile", null)

        const updateParticipants = () => {
            const users = Array.from(
                awareness.getStates().entries()
            )
                .filter(([, state]) =>
                    typeof state.user?.name === "string" &&
                    state.user.name.trim().length > 0
                )
                .map(([id, state]) => ({
                    id,
                    user: {
                        name: state.user.name.slice(0, 40),
                        color: getUserColor(id)
                    },
                    typing: state.typing === true,
                    activeFile: state.activeFile || null
                }))

            setParticipants(users)
        }

        const handleConnect = () => {
            setConnected(true)
        }

        const handleDisconnect = () => {
            setConnected(false)
        }

        const unsubscribe = fileSystem.subscribe(setEntries)

        awareness.on("change", updateParticipants)

        provider.socket.on("connect", handleConnect)
        provider.socket.on("disconnect", handleDisconnect)

        setConnected(provider.socket.connected)

        setWorkspace({
            ydoc,
            fileSystem,
            provider,
            awareness
        })

        updateParticipants()

        return () => {
            unsubscribe()

            awareness.off("change", updateParticipants)

            provider.socket.off("connect", handleConnect)
            provider.socket.off("disconnect", handleDisconnect)

            provider.destroy()
            ydoc.destroy()
        }
    }, [session.roomId, session.name])

    useEffect(() => {
        if (!workspace || !recoveryEnabled) return

        const persistence = new IndexeddbPersistence(
            `codesync:${session.roomId}`,
            workspace.ydoc
        )

        return () => {
            persistence.destroy()
        }
    }, [workspace, recoveryEnabled, session.roomId])

    useEffect(() => {
        const validIds = new Set(
            entries
                .filter(entry => entry.type === "file")
                .map(entry => entry.id)
        )

        setOpenFiles(previous => {
            const validFiles = previous.filter(
                id => validIds.has(id)
            )

            return validFiles.length === previous.length
                ? previous
                : validFiles
        })
    }, [entries])

    useEffect(() => {
        if (
            activeFile &&
            !entries.some(entry =>
                entry.id === activeFile &&
                entry.type === "file"
            )
        ) {
            setActiveFile(openFiles[0] || null)
        }
    }, [entries, activeFile, openFiles])

    const openFile = (id) => {
        const file = workspace?.fileSystem.getEntry(id)

        if (!file || file.type !== "file") return

        setOpenFiles(previous =>
            previous.includes(id)
                ? previous
                : [...previous, id]
        )

        setActiveFile(id)
    }

    const closeFile = (id) => {
        const index = openFiles.indexOf(id)

        const remaining = openFiles.filter(
            fileId => fileId !== id
        )

        setOpenFiles(remaining)

        if (activeFile === id) {
            setActiveFile(
                remaining[Math.max(0, index - 1)] || null
            )
        }
    }

    const handleLeave = () => {
        if (
            entries.length &&
            !window.confirm(
                "Leave workspace? Download your project first if you want to keep a copy."
            )
        ) return

        onLeave()
    }

    const currentFile = entries.find(
        entry =>
            entry.id === activeFile &&
            entry.type === "file"
    )

    const tabs = openFiles
        .map(id => entries.find(entry => entry.id === id))
        .filter(Boolean)

    if (!workspace) {
        return (
            <main className="h-screen bg-gray-950 text-white flex items-center justify-center">
                <div className="flex items-center gap-3">
                    <LoaderCircle className="animate-spin" />
                    Initializing workspace...
                </div>
            </main>
        )
    }

    return (
        <main className="h-screen w-full bg-gray-950 flex gap-3 p-3 text-white">
            <Sidebar
                roomId={session.roomId}
                participants={participants}
                localClientId={workspace.awareness.clientID}
                fileSystem={workspace.fileSystem}
                entries={entries}
                activeFile={activeFile}
                onOpen={openFile}
                onLeave={handleLeave}
            />

            <section className="flex-1 min-w-0 bg-[#1e1e1e] rounded-xl border border-gray-800 flex flex-col overflow-hidden">
                <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        <FileCode2
                            size={18}
                            className="text-indigo-400 shrink-0"
                        />

                        <span className="text-sm text-gray-300 truncate">
                            {currentFile
                                ? currentFile.name
                                : "Workspace"}
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={() =>
                                setRecoveryEnabled(previous => !previous)
                            }
                            title="Enable or disable local browser recovery"
                            className={`flex items-center gap-2 text-xs ${
                                recoveryEnabled
                                    ? "text-green-400"
                                    : "text-gray-500"
                            }`}
                        >
                            <ShieldCheck size={16} />

                            Local Recovery: {
                                recoveryEnabled ? "On" : "Off"
                            }
                        </button>

                        <div className="flex items-center gap-2 text-xs">
                            {connected ? (
                                <>
                                    <Wifi
                                        size={16}
                                        className="text-green-400"
                                    />

                                    <span className="text-green-400">
                                        Connected
                                    </span>
                                </>
                            ) : (
                                <>
                                    <WifiOff
                                        size={16}
                                        className="text-red-400"
                                    />

                                    <span className="text-red-400">
                                        Disconnected
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                <EditorTabs
                    files={tabs}
                    activeFile={activeFile}
                    onOpen={openFile}
                    onClose={closeFile}
                />

                <div className="flex-1 min-h-0">
                    {currentFile ? (
                        <CollaborativeEditor
                            key={`${currentFile.id}:${currentFile.name}`}
                            file={currentFile}
                            fileSystem={workspace.fileSystem}
                            awareness={workspace.awareness}
                            participants={participants}
                        />
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-gray-500 gap-4">
                            <FileCode2
                                size={80}
                                strokeWidth={1}
                            />

                            <h2 className="text-xl font-medium">
                                Welcome to CodeSync
                            </h2>

                            <p className="text-sm">
                                Create, open or import a file to start coding.
                            </p>
                        </div>
                    )}
                </div>

                <footer className="bg-gray-900 border-t border-gray-800 px-4 py-2 flex items-center justify-between text-xs text-gray-400">
                    <div className="flex items-center gap-4">
                        <span>
                            {participants.length} participant(s)
                        </span>

                        <span>
                            {entries.filter(
                                entry => entry.type === "file"
                            ).length} file(s)
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
                        <span>UTF-8</span>

                        <span>Spaces: 4</span>

                        <span className="capitalize">
                            {currentFile
                                ? getLanguage(currentFile.name)
                                : "No file selected"}
                        </span>
                    </div>
                </footer>
            </section>
        </main>
    )
}

export default CodeEditor