import { useState } from "react"
import {
    FilePlus,
    FolderPlus,
    FolderTree
} from "lucide-react"
import FileTree from "./FileTree"

function FileExplorer({
    fileSystem,
    entries,
    activeFile,
    onOpen
}) {
    const [error, setError] = useState("")

    const createEntry = (type, parentId = null) => {
        const name = window.prompt(
            type === "file"
                ? "Enter file name"
                : "Enter folder name"
        )

        if (!name) return

        try {
            setError("")

            if (type === "file") {
                const id = fileSystem.createFile(name, parentId)
                onOpen(id)
            } else {
                fileSystem.createFolder(name, parentId)
            }
        } catch (error) {
            setError(error.message)
        }
    }

    const renameEntry = (id) => {
        const entry = fileSystem.getEntry(id)

        if (!entry) return

        const name = window.prompt(
            "Enter new name",
            entry.name
        )

        if (!name) return

        try {
            setError("")
            fileSystem.rename(id, name)
        } catch (error) {
            setError(error.message)
        }
    }

    const deleteEntry = (id) => {
        const entry = fileSystem.getEntry(id)

        if (!entry) return

        const confirmed = window.confirm(
            `Delete ${entry.name}${
                entry.type === "folder"
                    ? " and all its contents"
                    : ""
            }?`
        )

        if (!confirmed) return

        try {
            setError("")
            fileSystem.remove(id)
        } catch (error) {
            setError(error.message)
        }
    }

    return (
        <section className="flex flex-col min-h-0">
            <div className="flex items-center justify-between px-3 py-3">
                <div className="flex items-center gap-2">
                    <FolderTree size={16} />

                    <span className="text-xs font-semibold uppercase tracking-wider">
                        Explorer
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        title="New file"
                        onClick={() => createEntry("file")}
                        className="text-gray-400 hover:text-white"
                    >
                        <FilePlus size={17} />
                    </button>

                    <button
                        title="New folder"
                        onClick={() => createEntry("folder")}
                        className="text-gray-400 hover:text-white"
                    >
                        <FolderPlus size={17} />
                    </button>
                </div>
            </div>

            {error && (
                <p className="px-3 pb-2 text-xs text-red-400">
                    {error}
                </p>
            )}

            <div className="overflow-y-auto px-1">
                {entries.length === 0 ? (
                    <div className="p-4 text-center text-gray-500 text-xs">
                        Create a file or folder to get started.
                    </div>
                ) : (
                    <FileTree
                        entries={entries}
                        activeFile={activeFile}
                        onOpen={onOpen}
                        onCreate={createEntry}
                        onRename={renameEntry}
                        onDelete={deleteEntry}
                    />
                )}
            </div>
        </section>
    )
}

export default FileExplorer