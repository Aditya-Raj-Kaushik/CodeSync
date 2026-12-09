import { Editor, loader } from "@monaco-editor/react"
import * as monaco from "monaco-editor"
import { MonacoBinding } from "y-monaco"
import { useState, useEffect } from "react"
import * as Y from "yjs"
import { Wifi, WifiOff } from "lucide-react"
import { SocketIOProvider } from "../providers/SocketIOProvider"
import Sidebar from "./Sidebar"

loader.config({ monaco })

const languages = [
    { id: "javascript", name: "JavaScript", file: "main.js" },
    { id: "typescript", name: "TypeScript", file: "main.ts" },
    { id: "python", name: "Python", file: "main.py" },
    { id: "java", name: "Java", file: "Main.java" },
    { id: "cpp", name: "C++", file: "main.cpp" },
    { id: "c", name: "C", file: "main.c" },
    { id: "csharp", name: "C#", file: "Program.cs" },
    { id: "go", name: "Go", file: "main.go" },
    { id: "rust", name: "Rust", file: "main.rs" },
    { id: "html", name: "HTML", file: "index.html" },
    { id: "css", name: "CSS", file: "style.css" },
    { id: "sql", name: "SQL", file: "query.sql" },
    { id: "json", name: "JSON", file: "data.json" },
    { id: "plaintext", name: "Plain Text", file: "main.txt" }
]

const getUserColor = (id) => {
    const hue = (id * 137.508) % 360

    return `hsl(${hue.toFixed(2)}, 75%, 65%)`
}

function CodeEditor({ session, onLeave }) {
    const [editor, setEditor] = useState(null)
    const [settings, setSettings] = useState(null)
    const [language, setLanguage] = useState("javascript")
    const [participants, setParticipants] = useState([])
    const [localClientId, setLocalClientId] = useState(null)
    const [connected, setConnected] = useState(false)

    useEffect(() => {
        if (!editor) return

        const ydoc = new Y.Doc()
        const yText = ydoc.getText("monaco")
        const ySettings = ydoc.getMap("settings")

        const provider = new SocketIOProvider(
            import.meta.env.VITE_SERVER_URL || "http://localhost:3000",
            session.roomId,
            ydoc
        )

        const awareness = provider.awareness
        const clientId = awareness.clientID

        setLocalClientId(clientId)
        setSettings(ySettings)

        awareness.setLocalStateField("user", {
            name: session.name,
            color: getUserColor(clientId)
        })

        awareness.setLocalStateField("typing", false)

        const binding = new MonacoBinding(
            yText,
            editor.getModel(),
            new Set([editor]),
            awareness
        )

        const updateParticipants = () => {
            const users = Array.from(
                awareness.getStates().entries()
            )
                .filter(([, state]) => (
                    typeof state.user?.name === "string" &&
                    state.user.name.trim().length > 0
                ))
                .map(([id, state]) => ({
                    id,
                    user: {
                        name: state.user.name.slice(0, 40),
                        color: getUserColor(id)
                    },
                    typing: state.typing === true
                }))

            setParticipants(users)
        }

        const updateLanguage = () => {
            const value = ySettings.get("language")

            const nextLanguage = languages.some(
                item => item.id === value
            ) ? value : "javascript"

            setLanguage(nextLanguage)

            monaco.editor.setModelLanguage(
                editor.getModel(),
                nextLanguage
            )
        }

        const handleConnect = () => {
            setConnected(true)
        }

        const handleDisconnect = () => {
            setConnected(false)
        }

        let typingTimer

        const handleTyping = (update, origin) => {
            if (origin !== binding) return

            awareness.setLocalStateField("typing", true)

            clearTimeout(typingTimer)

            typingTimer = setTimeout(() => {
                awareness.setLocalStateField("typing", false)
            }, 1200)
        }

        awareness.on("change", updateParticipants)

        ySettings.observe(updateLanguage)

        ydoc.on("update", handleTyping)

        provider.socket.on("connect", handleConnect)

        provider.socket.on("disconnect", handleDisconnect)

        setConnected(provider.socket.connected)

        updateParticipants()
        updateLanguage()

        return () => {
            clearTimeout(typingTimer)

            awareness.off("change", updateParticipants)

            ySettings.unobserve(updateLanguage)

            ydoc.off("update", handleTyping)

            binding.destroy()
            provider.destroy()
            ydoc.destroy()
        }
    }, [editor, session.roomId, session.name])

    const changeLanguage = (value) => {
        settings?.set("language", value)
    }

    const cursorStyles = participants
        .filter(user => user.id !== localClientId)
        .map(({ id, user }) => `
            .yRemoteSelection-${id} {
                background-color: ${user.color};
                opacity: 0.25;
            }

            .yRemoteSelectionHead-${id} {
                border-left: 2px solid ${user.color};
                position: relative;
                box-sizing: border-box;
            }

            .yRemoteSelectionHead-${id}::after {
                content: ${JSON.stringify(
                    user.name.replace(/[^\p{L}\p{N} _.-]/gu, "")
                )};
                position: absolute;
                top: -19px;
                left: -2px;
                padding: 2px 6px;
                background-color: ${user.color};
                color: #111827;
                font-size: 11px;
                font-weight: 600;
                white-space: nowrap;
                border-radius: 3px 3px 3px 0;
                z-index: 100;
            }
        `).join("\n")

    const activeFile = languages.find(
        item => item.id === language
    )?.file

    return (
        <main className="h-screen w-full bg-gray-950 flex gap-3 p-3 text-white">
            <style>{cursorStyles}</style>

            <Sidebar
                roomId={session.roomId}
                participants={participants}
                localClientId={localClientId}
                onLeave={onLeave}
            />

            <section className="flex-1 min-w-0 bg-[#1e1e1e] rounded-xl border border-gray-800 flex flex-col overflow-hidden">
                <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-300">
                            {activeFile}
                        </span>

                        <span className="text-xs text-gray-500">
                            Collaborative Editor
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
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

                        <select
                            value={language}
                            disabled={!settings}
                            onChange={e => changeLanguage(e.target.value)}
                            className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm outline-none"
                        >
                            {languages.map(item => (
                                <option
                                    key={item.id}
                                    value={item.id}
                                >
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </header>

                <div className="flex-1 min-h-0">
                    <Editor
                        height="100%"
                        defaultLanguage="javascript"
                        theme="vs-dark"
                        onMount={setEditor}
                        options={{
                            automaticLayout: true,
                            fontSize: 15,
                            fontFamily: "Consolas, monospace",
                            minimap: {
                                enabled: false
                            },
                            tabSize: 4,
                            wordWrap: "on",
                            smoothScrolling: true,
                            cursorBlinking: "smooth",
                            padding: {
                                top: 20
                            }
                        }}
                    />
                </div>

                <footer className="bg-gray-900 border-t border-gray-800 px-4 py-2 flex items-center justify-between text-xs text-gray-400">
                    <span>
                        {participants.length} participant(s)
                    </span>

                    <div className="flex items-center gap-4">
                        <span>UTF-8</span>
                        <span>Spaces: 4</span>
                        <span>
                            {languages.find(
                                item => item.id === language
                            )?.name}
                        </span>
                    </div>
                </footer>
            </section>
        </main>
    )
}

export default CodeEditor