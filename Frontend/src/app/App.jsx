import { Editor, loader } from "@monaco-editor/react"
import * as monaco from "monaco-editor"
import { MonacoBinding } from "y-monaco"
import { useState, useEffect } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "../providers/SocketIOProvider"

loader.config({ monaco })

function App() {
    const [editor, setEditor] = useState(null)

    useEffect(() => {
        if (!editor) return

        const ydoc = new Y.Doc()
        const yText = ydoc.getText("monaco")

        const provider = new SocketIOProvider(
            "http://localhost:3000",
            "monaco",
            ydoc
        )

        const binding = new MonacoBinding(
            yText,
            editor.getModel(),
            new Set([editor])
        )

        return () => {
            binding.destroy()
            provider.destroy()
            ydoc.destroy()
        }
    }, [editor])

    return (
        <main className="h-screen w-full bg-gray-950 flex gap-4 p-4">
            <aside className="h-full w-1/4 bg-neutral-900 rounded-lg overflow-hidden">
            </aside>

            <section className="h-full w-3/4 bg-neutral-800 rounded-lg overflow-hidden">
                <Editor
                    height="100%"
                    defaultLanguage="javascript"
                    theme="vs-dark"
                    onMount={setEditor}
                    options={{
                        automaticLayout: true,
                        fontSize: 15,
                        minimap: {
                            enabled: false
                        },
                        tabSize: 4
                    }}
                />
            </section>
        </main>
    )
}

export default App