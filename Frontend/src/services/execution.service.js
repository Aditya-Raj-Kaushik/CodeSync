import { getLanguage } from "../utils/languages"

const BASE_URL =
    import.meta.env.VITE_EXECUTION_URL ||
    "http://localhost:3001"

export const supportedLanguages = [
    "c",
    "cpp",
    "java",
    "python",
    "javascript"
]

export const getExecutionLanguage = (filename) => {
    if (/\.(mjs|cjs)$/i.test(filename)) {
        return "javascript"
    }

    if (/\.cxx$/i.test(filename)) {
        return "cpp"
    }

    return getLanguage(filename)
}

export const canExecute = (filename) => {
    return supportedLanguages.includes(
        getExecutionLanguage(filename)
    )
}

export const executeCode = async (
    fileSystem,
    activeFile,
    stdin = ""
) => {
    const entry = fileSystem.getEntry(activeFile)

    if (!entry || entry.type !== "file") {
        throw new Error("Select a source file first")
    }

    const language = getExecutionLanguage(entry.name)

    if (!supportedLanguages.includes(language)) {
        throw new Error("This language is not supported for execution")
    }

    const files = fileSystem.getEntries()
        .filter(item => item.type === "file")
        .map(item => ({
            path: fileSystem.getPath(item.id),
            content: fileSystem.getContent(item.id).toString()
        }))

    const entryFile = fileSystem.getPath(entry.id)

    let mainClass

    if (language === "java") {
        const className = entry.name.replace(/\.java$/, "")

        const content = fileSystem
            .getContent(entry.id)
            .toString()

        const packageMatch = content.match(
            /^\s*package\s+([\w$.]+)\s*;/m
        )

        mainClass = packageMatch
            ? `${packageMatch[1]}.${className}`
            : className
    }

    const response = await fetch(
        `${BASE_URL}/api/execution/run`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                language,
                files,
                entryFile,
                stdin,
                mainClass
            }),
            signal: AbortSignal.timeout(45000)
        }
    )

    const result = await response.json()

    if (!response.ok || !result.success) {
        throw new Error(
            result.message || "Execution failed"
        )
    }

    return result
}