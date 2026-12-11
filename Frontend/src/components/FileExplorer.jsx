import { useState } from "react"
import {
    FilePlus,
    FolderPlus,
    FolderOpen,
    FileCode2,
    Pencil,
    Trash2
} from "lucide-react"
import FileTree from "./FileTree"
import InputModal from "./modals/InputModal"
import ConfirmModal from "./modals/ConfirmModal"

function FileExplorer({
    fileSystem,
    entries,
    activeFile,
    onOpen
}) {
    const [dialog, setDialog] = useState(null)

    const closeDialog = () => {
        setDialog(null)
    }

    const handleCreate = (type, parentId = null) => {
        setDialog({
            action: "create",
            type,
            parentId
        })
    }

    const handleRename = (id) => {
        const entry = fileSystem.getEntry(id)

        if (!entry) return

        setDialog({
            action: "rename",
            type: entry.type,
            id: entry.id,
            name: entry.name
        })
    }

    const handleDelete = (id) => {
        const entry = fileSystem.getEntry(id)

        if (!entry) return

        setDialog({
            action: "delete",
            type: entry.type,
            id: entry.id,
            name: entry.name
        })
    }

    const submitName = (name) => {
        if (!dialog) return

        if (dialog.action === "create") {
            if (dialog.type === "folder") {
                fileSystem.createFolder(
                    name,
                    dialog.parentId
                )
            } else {
                const id = fileSystem.createFile(
                    name,
                    dialog.parentId
                )

                onOpen(id)
            }
        }

        if (dialog.action === "rename") {
            fileSystem.rename(dialog.id, name)
        }
    }

    const confirmDelete = () => {
        if (!dialog) return

        fileSystem.remove(dialog.id)
    }

    const isFolder = dialog?.type === "folder"
    const isRename = dialog?.action === "rename"

    const entryLabel = isFolder ? "Folder" : "File"

    return (
        <div className="flex flex-col min-h-0 flex-1">
            <header className="flex items-center justify-between px-3 py-3">
                <div className="flex items-center gap-2">
                    <FolderOpen
                        size={16}
                        className="text-indigo-400"
                    />

                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Explorer
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => handleCreate("file")}
                        title="New file"
                        aria-label="New file"
                        className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                    >
                        <FilePlus size={17} />
                    </button>

                    <button
                        onClick={() => handleCreate("folder")}
                        title="New folder"
                        aria-label="New folder"
                        className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                    >
                        <FolderPlus size={17} />
                    </button>
                </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto">
                {entries.length ? (
                    <FileTree
                        entries={entries}
                        parentId={null}
                        depth={0}
                        activeFile={activeFile}
                        onOpen={onOpen}
                        onCreate={handleCreate}
                        onRename={handleRename}
                        onDelete={handleDelete}
                    />
                ) : (
                    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
                        <FolderOpen
                            size={38}
                            strokeWidth={1}
                            className="text-gray-700"
                        />

                        <p className="text-sm text-gray-500">
                            Your workspace is empty
                        </p>

                        <p className="text-xs text-gray-600">
                            Create a file or import a project to get started.
                        </p>

                        <button
                            onClick={() => handleCreate("file")}
                            className="flex items-center gap-2 px-3 py-2 mt-1 rounded-lg bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-600/20 text-xs transition-colors"
                        >
                            <FilePlus size={14} />
                            Create File
                        </button>
                    </div>
                )}
            </div>

            {dialog && (
                dialog.action === "delete" ? (
                    <ConfirmModal
                        open={true}
                        title={`Delete ${entryLabel}`}
                        description={
                            isFolder
                                ? `Are you sure you want to delete "${dialog.name}" and all its contents? This will affect everyone in the workspace.`
                                : `Are you sure you want to delete "${dialog.name}"? This will affect everyone in the workspace.`
                        }
                        icon={Trash2}
                        confirmText={`Delete ${entryLabel}`}
                        variant="danger"
                        onConfirm={confirmDelete}
                        onClose={closeDialog}
                    />
                ) : (
                    <InputModal
                        open={true}
                        title={
                            isRename
                                ? `Rename ${entryLabel}`
                                : `Create New ${entryLabel}`
                        }
                        description={
                            isRename
                                ? `Choose a new name for "${dialog.name}".`
                                : `Add a new ${entryLabel.toLowerCase()} to your workspace.`
                        }
                        icon={
                            isRename
                                ? Pencil
                                : isFolder
                                    ? FolderPlus
                                    : FileCode2
                        }
                        label={`${entryLabel} name`}
                        placeholder={
                            isFolder
                                ? "src"
                                : "Main.java"
                        }
                        initialValue={
                            isRename
                                ? dialog.name
                                : ""
                        }
                        helperText={
                            isFolder
                                ? "Enter a name for your folder."
                                : "Include the file extension, e.g. .java, .cpp, .py"
                        }
                        confirmText={
                            isRename
                                ? "Rename"
                                : `Create ${entryLabel}`
                        }
                        onConfirm={submitName}
                        onClose={closeDialog}
                    />
                )
            )}
        </div>
    )
}

export default FileExplorer