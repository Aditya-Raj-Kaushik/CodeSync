import path from "node:path"
import { languages } from "../config/languages.js"

const MAX_FILES = 100
const MAX_PROJECT_SIZE = 512 * 1024
const MAX_INPUT_SIZE = 16 * 1024

export const validateExecution = (body) => {
    const {
        language,
        files,
        entryFile,
        stdin = "",
        mainClass
    } = body || {}

    if (
        typeof language !== "string" ||
        !Object.hasOwn(languages, language)
    ) {
        throw new Error("Unsupported programming language")
    }

    if (
        !Array.isArray(files) ||
        files.length === 0 ||
        files.length > MAX_FILES
    ) {
        throw new Error("Invalid project file count")
    }

    if (
        typeof stdin !== "string" ||
        Buffer.byteLength(stdin) > MAX_INPUT_SIZE
    ) {
        throw new Error("Invalid standard input")
    }

    let totalSize = 0
    const paths = new Set()

    for (const file of files) {
        if (
            typeof file?.path !== "string" ||
            typeof file?.content !== "string"
        ) {
            throw new Error("Invalid file structure")
        }

        const parts = file.path.split("/")

        if (
            file.path.length > 500 ||
            parts.length > 20 ||
            parts.some(part =>
                !part ||
                part === "." ||
                part === ".." ||
                part.length > 255 ||
                /[\\:*?"<>|\x00-\x1F]/.test(part)
            )
        ) {
            throw new Error("Invalid file path")
        }

        if (paths.has(file.path)) {
            throw new Error("Duplicate file path")
        }

        paths.add(file.path)

        totalSize += Buffer.byteLength(file.content)

        if (totalSize > MAX_PROJECT_SIZE) {
            throw new Error("Project exceeds execution size limit")
        }
    }

    for (const filePath of paths) {
        const parts = filePath.split("/")

        for (let i = 1; i < parts.length; i++) {
            if (paths.has(parts.slice(0, i).join("/"))) {
                throw new Error("Conflicting project paths")
            }
        }
    }

    if (
        typeof entryFile !== "string" ||
        !paths.has(entryFile)
    ) {
        throw new Error("Entry file does not exist")
    }

    const extension = path.posix.extname(entryFile)

    if (!languages[language].extensions.includes(extension)) {
        throw new Error("Entry file does not match selected language")
    }

    if (
        language === "java" &&
        (
            typeof mainClass !== "string" ||
            !/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(mainClass)
        )
    ) {
        throw new Error("Invalid Java main class")
    }

    return {
        language,
        files,
        entryFile,
        stdin,
        mainClass
    }
}