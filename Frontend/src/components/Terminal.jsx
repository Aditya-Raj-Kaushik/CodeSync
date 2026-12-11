import { useState } from "react"
import {
    Terminal as TerminalIcon,
    Trash2,
    X,
    Play,
    LoaderCircle,
    ChevronDown,
    ChevronUp
} from "lucide-react"

function Terminal({
    result,
    running,
    error,
    stdin,
    setStdin,
    onRun,
    onClear,
    onClose,
    canRun
}) {
    const [showInput, setShowInput] = useState(true)

    return (
        <section className="h-72 shrink-0 bg-gray-950 border-t border-gray-800 flex flex-col">
            <header className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-gray-800">
                <div className="flex items-center gap-2">
                    <TerminalIcon
                        size={16}
                        className="text-indigo-400"
                    />

                    <span className="text-xs font-semibold uppercase tracking-wider">
                        Terminal
                    </span>

                    {running && (
                        <span className="text-xs text-yellow-400">
                            Running...
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-4">
                    <button
                        disabled={running || !canRun}
                        onClick={onRun}
                        title="Run code"
                        className="text-green-400 hover:text-green-300 disabled:opacity-40"
                    >
                        {running
                            ? <LoaderCircle size={16} className="animate-spin" />
                            : <Play size={16} />}
                    </button>

                    <button
                        onClick={onClear}
                        disabled={running}
                        title="Clear output"
                        className="text-gray-400 hover:text-white"
                    >
                        <Trash2 size={16} />
                    </button>

                    <button
                        onClick={onClose}
                        title="Close terminal"
                        className="text-gray-400 hover:text-white"
                    >
                        <X size={18} />
                    </button>
                </div>
            </header>

            <div className="flex flex-1 min-h-0">
                {showInput && (
                    <div className="w-1/3 min-w-32 border-r border-gray-800 flex flex-col">
                        <div className="px-3 py-2 text-xs uppercase text-gray-500">
                            Standard Input
                        </div>

                        <textarea
                            value={stdin}
                            onChange={event =>
                                setStdin(event.target.value)
                            }
                            disabled={running}
                            placeholder="Enter program input..."
                            spellCheck={false}
                            className="flex-1 min-h-0 bg-transparent resize-none p-3 outline-none font-mono text-sm text-gray-300"
                        />
                    </div>
                )}

                <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-gray-900">
                        <span className="text-xs uppercase text-gray-500">
                            Output
                        </span>

                        <button
                            onClick={() =>
                                setShowInput(previous => !previous)
                            }
                            className="flex items-center gap-1 text-xs text-gray-400"
                        >
                            {showInput
                                ? <ChevronUp size={14} />
                                : <ChevronDown size={14} />}

                            Input
                        </button>
                    </div>

                    <div className="flex-1 overflow-auto p-3 font-mono text-sm">
                        {running && (
                            <div className="flex items-center gap-2 text-yellow-400">
                                <LoaderCircle
                                    size={15}
                                    className="animate-spin"
                                />

                                Compiling and executing...
                            </div>
                        )}

                        {error && (
                            <pre className="text-red-400 whitespace-pre-wrap wrap-break-word">
                                {error}
                            </pre>
                        )}

                        {!running && !result && !error && (
                            <p className="text-gray-600">
                                Run a program to see its output.
                            </p>
                        )}

                        {result && (
                            <>
                                {result.stdout && (
                                    <pre className="text-gray-200 whitespace-pre-wrap wrap-break-word">
                                        {result.stdout}
                                    </pre>
                                )}

                                {result.stderr && (
                                    <pre className="text-red-400 whitespace-pre-wrap wrap-break-word mt-2">
                                        {result.stderr}
                                    </pre>
                                )}

                                {result.timedOut && (
                                    <p className="text-yellow-400 mt-3">
                                        Execution time limit exceeded.
                                    </p>
                                )}

                                {result.outputLimitExceeded && (
                                    <p className="text-yellow-400 mt-3">
                                        Output limit exceeded.
                                    </p>
                                )}

                                <div className="mt-4 pt-3 border-t border-gray-800 text-xs space-y-1">
                                    <p className={
                                        result.exitCode === 0 &&
                                        !result.timedOut &&
                                        !result.outputLimitExceeded
                                            ? "text-green-400"
                                            : "text-red-400"
                                    }>
                                        Process exited with code {
                                            result.exitCode ?? "terminated"
                                        }
                                    </p>

                                    <p className="text-gray-500">
                                        Execution time: {
                                            result.executionTime
                                        } ms
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </section>
    )
}

export default Terminal