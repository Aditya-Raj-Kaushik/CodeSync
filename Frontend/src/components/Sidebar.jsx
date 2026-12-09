import { useState } from "react"
import {
    Code2,
    Users,
    Copy,
    Link2,
    LogOut,
    Check
} from "lucide-react"

function Sidebar({
    roomId,
    participants,
    localClientId,
    onLeave
}) {
    const [copied, setCopied] = useState("")

    const copyText = async (value, type) => {
        try {
            await navigator.clipboard.writeText(value)

            setCopied(type)

            setTimeout(() => {
                setCopied("")
            }, 2000)
        } catch {
            setCopied("failed")
        }
    }

    const inviteLink = new URL(window.location.href)

    inviteLink.searchParams.set("room", roomId)

    return (
        <aside className="w-72 shrink-0 bg-gray-900 border border-gray-800 rounded-xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-gray-800">
                <div className="flex items-center gap-3">
                    <Code2 className="text-indigo-400" size={28} />

                    <h1 className="text-xl font-bold text-white">
                        CodeSync
                    </h1>
                </div>

                <p className="text-xs text-gray-500 mt-2">
                    Collaborative Workspace
                </p>
            </div>

            <div className="p-4 border-b border-gray-800 space-y-3">
                <p className="text-xs uppercase tracking-wider text-gray-500">
                    Workspace ID
                </p>

                <div className="flex items-center gap-2 bg-gray-950 rounded-lg p-3">
                    <span className="text-sm text-gray-300 truncate flex-1">
                        {roomId}
                    </span>

                    <button
                        onClick={() => copyText(roomId, "room")}
                        className="text-gray-400 hover:text-white"
                    >
                        {copied === "room"
                            ? <Check size={16} />
                            : <Copy size={16} />}
                    </button>
                </div>

                <button
                    onClick={() => copyText(
                        inviteLink.toString(),
                        "link"
                    )}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg p-2 text-sm"
                >
                    {copied === "link"
                        ? <Check size={16} />
                        : <Link2 size={16} />}

                    {copied === "link"
                        ? "Link Copied"
                        : "Invite Friends"}
                </button>

                {copied === "failed" && (
                    <p className="text-xs text-red-400">
                        Clipboard access failed
                    </p>
                )}
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-gray-300">
                        <Users size={17} />
                        <span className="text-sm font-medium">
                            Participants
                        </span>
                    </div>

                    <span className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded-full">
                        {participants.length}
                    </span>
                </div>

                <div className="space-y-3">
                    {participants.map(({ id, user, typing }) => (
                        <div
                            key={id}
                            className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-800"
                        >
                            <div
                                style={{ backgroundColor: user.color }}
                                className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-gray-950 font-bold"
                            >
                                {user.name[0].toUpperCase()}
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm text-white truncate">
                                    {user.name}

                                    {id === localClientId && (
                                        <span className="text-gray-500 ml-1">
                                            (You)
                                        </span>
                                    )}
                                </p>

                                <p className="text-xs text-gray-500">
                                    {typing ? "Typing..." : "Online"}
                                </p>
                            </div>

                            <div className="w-2 h-2 rounded-full bg-green-500" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="p-4 border-t border-gray-800">
                <button
                    onClick={onLeave}
                    className="w-full flex items-center justify-center gap-2 text-red-400 hover:bg-red-500/10 rounded-lg p-3 text-sm"
                >
                    <LogOut size={18} />
                    Leave Workspace
                </button>
            </div>
        </aside>
    )
}

export default Sidebar