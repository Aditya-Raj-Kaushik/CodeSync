import { useState, useRef } from "react"
import {
    Code2,
    Users,
    Copy,
    Link2,
    LogOut,
    Check,
    Upload,
    Download,
    LoaderCircle
} from "lucide-react"
import FileExplorer from "./FileExplorer"
import {
    importProject,
    exportProject
} from "../services/archive.service"

function Sidebar({
    roomId,
    participants,
    localClientId,
    fileSystem,
    entries,
    activeFile,
    onOpen,
    onLeave
}) {
    const [copied, setCopied] = useState("")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const inputRef = useRef(null)

    const copyText = async (value, type) => {
        try {
            await navigator.clipboard.writeText(value)

            setCopied(type)

            setTimeout(() => {
                setCopied("")
            }, 2000)
        } catch {
            setError("Clipboard access failed")
        }
    }

    const inviteLink = new URL(window.location.href)

    inviteLink.searchParams.set("room", roomId)

    const handleImport = async (event) => {
        const file = event.target.files?.[0]

        if (!file || !fileSystem) return

        try {
            setBusy(true)
            setError("")

            await importProject(file, fileSystem)
        } catch (error) {
            setError(error.message)
        } finally {
            setBusy(false)
            event.target.value = ""
        }
    }

    const handleExport = async () => {
        if (!fileSystem) return

        try {
            setBusy(true)
            setError("")

            await exportProject(fileSystem)
        } catch (error) {
            setError(error.message)
        } finally {
            setBusy(false)
        }
    }

    const getActiveFileName = (id) => {
        return entries.find(entry => entry.id === id)?.name
    }

    return (
        <aside className="w-72 shrink-0 bg-gray-900 border border-gray-800 rounded-xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-800">
                <div className="flex items-center gap-3">
                    <Code2
                        className="text-indigo-400"
                        size={26}
                    />

                    <h1 className="text-xl font-bold">
                        CodeSync
                    </h1>
                </div>

                <p className="text-xs text-gray-500 mt-2">
                    Collaborative Workspace
                </p>
            </div>

            <div className="p-3 border-b border-gray-800 space-y-2">
                <p className="text-xs uppercase text-gray-500">
                    Workspace ID
                </p>

                <div className="flex items-center gap-2 bg-gray-950 rounded-lg p-2">
                    <span className="text-xs text-gray-300 truncate flex-1">
                        {roomId}
                    </span>

                    <button
                        onClick={() => copyText(roomId, "room")}
                        className="text-gray-400 hover:text-white"
                    >
                        {copied === "room"
                            ? <Check size={15} />
                            : <Copy size={15} />}
                    </button>
                </div>

                <button
                    onClick={() => copyText(
                        inviteLink.toString(),
                        "link"
                    )}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg p-2 text-sm"
                >
                    {copied === "link"
                        ? <Check size={16} />
                        : <Link2 size={16} />}

                    {copied === "link"
                        ? "Link Copied"
                        : "Invite Friends"}
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
                {fileSystem && (
                    <FileExplorer
                        fileSystem={fileSystem}
                        entries={entries}
                        activeFile={activeFile}
                        onOpen={onOpen}
                    />
                )}
            </div>

            <div className="p-3 border-t border-gray-800 max-h-52 overflow-y-auto">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-gray-400">
                        <Users size={16} />

                        <span className="text-xs font-semibold uppercase">
                            Participants
                        </span>
                    </div>

                    <span className="text-xs bg-gray-800 px-2 py-1 rounded-full">
                        {participants.length}
                    </span>
                </div>

                <div className="space-y-2">
                    {participants.map(({
                        id,
                        user,
                        typing,
                        activeFile: userFile
                    }) => (
                        <div
                            key={id}
                            className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-800"
                        >
                            <div
                                style={{
                                    backgroundColor: user.color
                                }}
                                className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-gray-950 font-bold"
                            >
                                {user.name[0].toUpperCase()}
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm truncate">
                                    {user.name}

                                    {id === localClientId && (
                                        <span className="text-gray-500 ml-1">
                                            (You)
                                        </span>
                                    )}
                                </p>

                                <p className="text-xs text-gray-500 truncate">
                                    {typing
                                        ? "Typing in "
                                        : userFile
                                            ? "Editing "
                                            : "Online"}

                                    {userFile &&
                                        getActiveFileName(userFile)}
                                </p>
                            </div>

                            <div className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="p-3 border-t border-gray-800 space-y-2">
                <input
                    ref={inputRef}
                    type="file"
                    accept=".zip"
                    onChange={handleImport}
                    className="hidden"
                />

                <button
                    disabled={busy || !fileSystem}
                    onClick={() => inputRef.current?.click()}
                    className="w-full flex items-center gap-3 p-2 text-sm text-gray-300 hover:bg-gray-800 rounded-lg disabled:opacity-40"
                >
                    <Upload size={17} />
                    Import Project
                </button>

                <button
                    disabled={busy || !fileSystem || !entries.length}
                    onClick={handleExport}
                    className="w-full flex items-center gap-3 p-2 text-sm text-gray-300 hover:bg-gray-800 rounded-lg disabled:opacity-40"
                >
                    {busy
                        ? <LoaderCircle size={17} className="animate-spin" />
                        : <Download size={17} />}

                    Download Project
                </button>

                {error && (
                    <p className="text-xs text-red-400">
                        {error}
                    </p>
                )}

                <button
                    disabled={busy}
                    onClick={onLeave}
                    className="w-full flex items-center gap-3 p-2 text-sm text-red-400 hover:bg-red-500/10 rounded-lg"
                >
                    <LogOut size={17} />
                    Leave Workspace
                </button>
            </div>
        </aside>
    )
}

export default Sidebar