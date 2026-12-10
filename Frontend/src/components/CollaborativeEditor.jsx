import { Editor, loader } from "@monaco-editor/react"
import * as monaco from "monaco-editor"
import { MonacoBinding } from "y-monaco"
import { useEffect, useState } from "react"
import { getLanguage } from "../utils/languages"

loader.config({ monaco })

function CollaborativeEditor({
    file,
    fileSystem,
    awareness,
    participants
}) {
    const [editor, setEditor] = useState(null)

    useEffect(() => {
        if (!editor) return

        const model = editor.getModel()

        if (model) {
            monaco.editor.setModelLanguage(
                model,
                getLanguage(file.name)
            )
        }
    }, [editor, file.name])

    useEffect(() => {
        if (!editor || !fileSystem || !awareness) return

        const yText = fileSystem.getContent(file.id)
        const model = editor.getModel()

        awareness.setLocalStateField("selection", null)
        awareness.setLocalStateField("activeFile", file.id)

        const filteredAwareness = {
            clientID: awareness.clientID,

            getLocalState: () => awareness.getLocalState(),

            getStates: () => new Map(
                Array.from(awareness.getStates().entries())
                    .filter(([, state]) =>
                        state.activeFile === file.id
                    )
            ),

            setLocalStateField: (key, value) => {
                awareness.setLocalStateField(key, value)
            },

            on: (event, handler) => {
                awareness.on(event, handler)
            },

            off: (event, handler) => {
                awareness.off(event, handler)
            }
        }

        const binding = new MonacoBinding(
            yText,
            model,
            new Set([editor]),
            filteredAwareness
        )

        let typingTimer

        const handleTyping = (event, transaction) => {
            if (transaction.origin !== binding) return

            awareness.setLocalStateField("typing", true)

            clearTimeout(typingTimer)

            typingTimer = setTimeout(() => {
                awareness.setLocalStateField("typing", false)
            }, 1200)
        }

        yText.observe(handleTyping)

        return () => {
            clearTimeout(typingTimer)

            yText.unobserve(handleTyping)

            binding.destroy()

            if (
                awareness.getLocalState()?.activeFile === file.id
            ) {
                awareness.setLocalStateField("selection", null)
                awareness.setLocalStateField("activeFile", null)
                awareness.setLocalStateField("typing", false)
            }
        }
    }, [editor, file.id, fileSystem, awareness])

    const cursorStyles = participants
        .filter(user =>
            user.id !== awareness.clientID &&
            user.activeFile === file.id
        )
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
                border-radius: 3px;
                z-index: 100;
            }
        `).join("\n")

    return (
        <div className="h-full w-full">
            <style>{cursorStyles}</style>

            <Editor
                height="100%"
                path={`codesync://${file.id}/${file.name}`}
                defaultLanguage={getLanguage(file.name)}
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
    )
}

export default CollaborativeEditor