import { useState } from "react"
import Lobby from "../components/Lobby"
import CodeEditor from "../components/CodeEditor"

function App() {
    const [session, setSession] = useState(null)

    const handleJoin = (data) => {
        const url = new URL(window.location.href)

        url.searchParams.set("room", data.roomId)

        window.history.replaceState({}, "", url)

        setSession(data)
    }

    const handleLeave = () => {
        const url = new URL(window.location.href)

        url.searchParams.delete("room")

        window.history.replaceState({}, "", url)

        setSession(null)
    }

    return session ? (
        <CodeEditor
            key={session.roomId}
            session={session}
            onLeave={handleLeave}
        />
    ) : (
        <Lobby onJoin={handleJoin} />
    )
}

export default App