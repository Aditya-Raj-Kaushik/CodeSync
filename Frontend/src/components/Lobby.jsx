import { useState } from "react"
import { Code2, Users, Plus, ArrowRight } from "lucide-react"

function Lobby({ onJoin }) {
    const [name, setName] = useState("")

    const [roomId, setRoomId] = useState(
        new URLSearchParams(window.location.search).get("room") || ""
    )

    const validRoom = /^[a-zA-Z0-9-]{1,64}$/.test(roomId.trim())

    const createRoom = () => {
        if (!name.trim()) return

        onJoin({
            name: name.trim(),
            roomId: crypto.randomUUID()
        })
    }

    const joinRoom = () => {
        if (!name.trim() || !validRoom) return

        onJoin({
            name: name.trim(),
            roomId: roomId.trim()
        })
    }

    return (
        <main className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-6">
            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-8">
                    <div className="bg-indigo-600 p-4 rounded-2xl mb-4">
                        <Code2 size={36} />
                    </div>

                    <h1 className="text-4xl font-bold">
                        CodeSync
                    </h1>

                    <p className="text-gray-400 mt-2 text-center">
                        Code together. Build together.
                    </p>
                </div>

                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-5">
                    <div>
                        <label className="text-sm text-gray-400">
                            Display name
                        </label>

                        <input
                            value={name}
                            maxLength={40}
                            onChange={e => setName(e.target.value)}
                            placeholder="Enter your name"
                            className="w-full mt-2 bg-gray-950 border border-gray-700 rounded-lg p-3 outline-none focus:border-indigo-500"
                        />
                    </div>

                    <button
                        disabled={!name.trim()}
                        onClick={createRoom}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-lg p-3 flex items-center justify-center gap-2"
                    >
                        <Plus size={20} />
                        Create Workspace
                    </button>

                    <div className="flex items-center gap-3 text-gray-500 text-sm">
                        <div className="h-px bg-gray-800 flex-1" />
                        OR
                        <div className="h-px bg-gray-800 flex-1" />
                    </div>

                    <div>
                        <label className="text-sm text-gray-400">
                            Workspace ID
                        </label>

                        <input
                            value={roomId}
                            onChange={e => setRoomId(e.target.value)}
                            placeholder="Enter friend's room ID"
                            className="w-full mt-2 bg-gray-950 border border-gray-700 rounded-lg p-3 outline-none focus:border-indigo-500"
                        />
                    </div>

                    <button
                        disabled={!name.trim() || !validRoom}
                        onClick={joinRoom}
                        className="w-full bg-gray-800 hover:bg-gray-700 disabled:opacity-40 rounded-lg p-3 flex items-center justify-center gap-2"
                    >
                        <Users size={18} />
                        Join Workspace
                        <ArrowRight size={18} />
                    </button>
                </div>
            </div>
        </main>
    )
}

export default Lobby