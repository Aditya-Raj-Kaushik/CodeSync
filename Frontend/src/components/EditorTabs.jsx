import { FileCode, X } from "lucide-react"

function EditorTabs({
    files,
    activeFile,
    onOpen,
    onClose
}) {
    return (
        <div className="flex overflow-x-auto bg-gray-900 border-b border-gray-800">
            {files.map(file => (
                <div
                    key={file.id}
                    className={`flex items-center gap-3 px-4 py-3 border-r border-gray-800 shrink-0 ${
                        activeFile === file.id
                            ? "bg-[#1e1e1e] border-t-2 border-t-indigo-500"
                            : "text-gray-500"
                    }`}
                >
                    <button
                        onClick={() => onOpen(file.id)}
                        className="flex items-center gap-2 text-sm"
                    >
                        <FileCode
                            size={15}
                            className="text-blue-400"
                        />

                        {file.name}
                    </button>

                    <button
                        onClick={() => onClose(file.id)}
                        className="hover:text-white"
                    >
                        <X size={14} />
                    </button>
                </div>
            ))}
        </div>
    )
}

export default EditorTabs