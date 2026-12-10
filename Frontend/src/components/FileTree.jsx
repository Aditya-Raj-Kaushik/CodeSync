import { useState } from "react"
import {
    ChevronRight,
    ChevronDown,
    Folder,
    FolderOpen,
    FileCode,
    FilePlus,
    FolderPlus,
    Pencil,
    Trash2
} from "lucide-react"

function FileTree({
    entries,
    parentId = null,
    depth = 0,
    activeFile,
    onOpen,
    onCreate,
    onRename,
    onDelete
}) {
    const [expanded, setExpanded] = useState({})

    const children = entries
        .filter(entry => entry.parentId === parentId)
        .sort((a, b) => {
            if (a.type !== b.type) {
                return a.type === "folder" ? -1 : 1
            }

            return a.name.localeCompare(b.name)
        })

    const toggleFolder = (id) => {
        setExpanded(previous => ({
            ...previous,
            [id]: !previous[id]
        }))
    }

    return (
        <div>
            {children.map(entry => {
                const isFolder = entry.type === "folder"
                const isExpanded = expanded[entry.id]

                return (
                    <div key={entry.id}>
                        <div
                            style={{
                                paddingLeft: depth * 14 + 8
                            }}
                            className={`group flex items-center gap-1 py-2 pr-2 cursor-pointer rounded-md ${
                                activeFile === entry.id
                                    ? "bg-indigo-500/20 text-indigo-300"
                                    : "text-gray-300 hover:bg-gray-800"
                            }`}
                        >
                            <button
                                onClick={() => {
                                    if (isFolder) {
                                        toggleFolder(entry.id)
                                    } else {
                                        onOpen(entry.id)
                                    }
                                }}
                                className="flex items-center gap-2 flex-1 min-w-0 text-left"
                            >
                                {isFolder ? (
                                    <>
                                        {isExpanded
                                            ? <ChevronDown size={13} />
                                            : <ChevronRight size={13} />}

                                        {isExpanded
                                            ? <FolderOpen size={16} className="text-yellow-400" />
                                            : <Folder size={16} className="text-yellow-400" />}
                                    </>
                                ) : (
                                    <FileCode
                                        size={16}
                                        className="text-blue-400 shrink-0"
                                    />
                                )}

                                <span className="text-sm truncate">
                                    {entry.name}
                                </span>
                            </button>

                            <div className="hidden group-hover:flex items-center gap-1">
                                {isFolder && (
                                    <>
                                        <button
                                            title="New file"
                                            onClick={() => {
                                                setExpanded(previous => ({
                                                    ...previous,
                                                    [entry.id]: true
                                                }))

                                                onCreate("file", entry.id)
                                            }}
                                        >
                                            <FilePlus size={13} />
                                        </button>

                                        <button
                                            title="New folder"
                                            onClick={() => {
                                                setExpanded(previous => ({
                                                    ...previous,
                                                    [entry.id]: true
                                                }))

                                                onCreate("folder", entry.id)
                                            }}
                                        >
                                            <FolderPlus size={13} />
                                        </button>
                                    </>
                                )}

                                <button
                                    title="Rename"
                                    onClick={() => onRename(entry.id)}
                                >
                                    <Pencil size={13} />
                                </button>

                                <button
                                    title="Delete"
                                    onClick={() => onDelete(entry.id)}
                                    className="hover:text-red-400"
                                >
                                    <Trash2 size={13} />
                                </button>
                            </div>
                        </div>

                        {isFolder && isExpanded && (
                            <FileTree
                                entries={entries}
                                parentId={entry.id}
                                depth={depth + 1}
                                activeFile={activeFile}
                                onOpen={onOpen}
                                onCreate={onCreate}
                                onRename={onRename}
                                onDelete={onDelete}
                            />
                        )}
                    </div>
                )
            })}
        </div>
    )
}

export default FileTree