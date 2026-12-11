import { useState, useEffect, useRef } from "react"
import * as Y from "yjs"
import { IndexeddbPersistence } from "y-indexeddb"
import {
    Wifi,
    WifiOff,
    FileCode2,
    ShieldCheck,
    LoaderCircle,
    Play,
    LogOut,
    Terminal as TerminalIcon
} from "lucide-react"
import { SocketIOProvider } from "../providers/SocketIOProvider"
import { FileSystem } from "../services/fileSystem.service"
import {
    executeCode,
    canExecute
} from "../services/execution.service"
import { getLanguage } from "../utils/languages"
import Sidebar from "./Sidebar"
import EditorTabs from "./EditorTabs"
import CollaborativeEditor from "./CollaborativeEditor"
import Terminal from "./Terminal"
import ConfirmModal from "./modals/ConfirmModal"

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

    const [terminalOpen, setTerminalOpen] = useState(false)
    const [running, setRunning] = useState(false)
    const [executionResult, setExecutionResult] = useState(null)
    const [executionError, setExecutionError] = useState("")
    const [stdin, setStdin] = useState("")

    const [leaveModalOpen, setLeaveModalOpen] = useState(false)

    const executionLock = useRef(false)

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
            const nextFile = openFiles.find(id =>
                entries.some(entry =>
                    entry.id === id &&
                    entry.type === "file"
                )
            )

            setActiveFile(nextFile || null)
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
        if (!entries.length && !running) {
            onLeave()
            return
        }

        setLeaveModalOpen(true)
    }

    const handleRun = async () => {
        if (
            !workspace ||
            !activeFile ||
            executionLock.current
        ) return

        const file = workspace.fileSystem.getEntry(activeFile)

        if (
            !file ||
            file.type !== "file" ||
            !canExecute(file.name)
        ) return

        executionLock.current = true

        setTerminalOpen(true)
        setRunning(true)
        setExecutionResult(null)
        setExecutionError("")

        try {
            const result = await executeCode(
                workspace.fileSystem,
                activeFile,
                stdin
            )

            setExecutionResult(result)
        } catch (error) {
            setExecutionError(
                error.message || "Code execution failed"
            )
        } finally {
            executionLock.current = false
            setRunning(false)
        }
    }

    const clearTerminal = () => {
        if (running) return

        setExecutionResult(null)
        setExecutionError("")
    }

    const currentFile = entries.find(
        entry =>
            entry.id === activeFile &&
            entry.type === "file"
    )

    const runnable = currentFile
        ? canExecute(currentFile.name)
        : false

    const tabs = openFiles
        .map(id =>
            entries.find(entry =>
                entry.id === id &&
                entry.type === "file"
            )
        )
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
                <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between gap-4">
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

                    <div className="flex items-center gap-4 shrink-0">
                        <button
                            onClick={handleRun}
                            disabled={!runnable || running}
                            title={
                                runnable
                                    ? "Run current file"
                                    : "Select a supported source file"
                            }
                            className="flex items-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg px-3 py-2 text-xs font-medium transition-colors"
                        >
                            {running ? (
                                <LoaderCircle
                                    size={15}
                                    className="animate-spin"
                                />
                            ) : (
                                <Play size={15} />
                            )}

                            {running
                                ? "Running..."
                                : "Run Code"}
                        </button>

                        <button
                            onClick={() =>
                                setTerminalOpen(previous => !previous)
                            }
                            title="Toggle terminal"
                            className={`transition-colors ${
                                terminalOpen
                                    ? "text-indigo-400"
                                    : "text-gray-400 hover:text-white"
                            }`}
                        >
                            <TerminalIcon size={19} />
                        </button>

                        <div className="w-px h-5 bg-gray-700" />

                        <button
                            onClick={() =>
                                setRecoveryEnabled(previous => !previous)
                            }
                            title="Enable or disable local browser recovery"
                            className={`flex items-center gap-2 text-xs transition-colors ${
                                recoveryEnabled
                                    ? "text-green-400"
                                    : "text-gray-500 hover:text-gray-300"
                            }`}
                        >
                            <ShieldCheck size={16} />

                            Local Recovery: {
                                recoveryEnabled ? "On" : "Off"
                            }
                        </button>

                        <div className="w-px h-5 bg-gray-700" />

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

                <div className="flex-1 min-h-0 overflow-hidden">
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

                            <div className="flex flex-wrap justify-center gap-2 mt-2">
                                {[
                                    "C",
                                    "C++",
                                    "Java",
                                    "Python",
                                    "JavaScript"
                                ].map(language => (
                                    <span
                                        key={language}
                                        className="px-3 py-1.5 bg-gray-800 border border-gray-700 rounded-md text-xs text-gray-400"
                                    >
                                        {language}
                                    </span>
                                ))}
                            </div>

                            <p className="text-xs text-gray-600">
                                Supported execution languages
                            </p>
                        </div>
                    )}
                </div>

                {terminalOpen && (
                    <Terminal
                        result={executionResult}
                        running={running}
                        error={executionError}
                        stdin={stdin}
                        setStdin={setStdin}
                        onRun={handleRun}
                        onClear={clearTerminal}
                        onClose={() => setTerminalOpen(false)}
                        canRun={runnable}
                    />
                )}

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

                        <span>
                            {entries.filter(
                                entry => entry.type === "folder"
                            ).length} folder(s)
                        </span>

                        {running && (
                            <span className="flex items-center gap-2 text-yellow-400">
                                <LoaderCircle
                                    size={12}
                                    className="animate-spin"
                                />

                                Executing
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={() =>
                                setTerminalOpen(previous => !previous)
                            }
                            className={`flex items-center gap-1.5 ${
                                terminalOpen
                                    ? "text-indigo-400"
                                    : "hover:text-white"
                            }`}
                        >
                            <TerminalIcon size={13} />
                            Terminal
                        </button>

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

            <ConfirmModal
                open={leaveModalOpen}
                title="Leave Workspace?"
                description={
                    running
                        ? "A program is currently running. Make sure you have downloaded your project before leaving."
                        : "Make sure you have downloaded your project before leaving. Workspace data is not permanently stored on the server."
                }
                icon={LogOut}
                confirmText="Leave Workspace"
                cancelText="Stay Here"
                variant="warning"
                onConfirm={onLeave}
                onClose={() => setLeaveModalOpen(false)}
            />
        </main>
    )
}

export default CodeEditor