import JSZip from "jszip"

const MAX_ARCHIVE_SIZE = 20 * 1024 * 1024
const MAX_CONTENT_SIZE = 50 * 1024 * 1024
const MAX_FILES = 1000

const IGNORED_DIRECTORIES = new Set([
    ".git",
    "node_modules",
    "__MACOSX",
    "__pycache__",
    ".venv",
    ".gradle",
    ".next",
    ".cache",
    "target",
    "dist",
    "build"
])

const IGNORED_EXTENSIONS = new Set([
    "out",
    "exe",
    "dll",
    "so",
    "o",
    "obj",
    "class",
    "pyc",
    "pyd",
    "lib",
    "a",
    "jar",
    "bin",
    "pdb",
    "dylib",
    "war",
    "ear",
    "msi",
    "apk"
])

const IGNORED_FILES = new Set([
    ".DS_Store",
    "Thumbs.db",
    "desktop.ini"
])

export const exportProject = async (fileSystem) => {
    const zip = new JSZip()
    const paths = new Set()

    for (const entry of fileSystem.getEntries()) {
        const path = fileSystem.getPath(entry.id)

        if (paths.has(path)) {
            throw new Error(`Duplicate project path: ${path}`)
        }

        paths.add(path)

        if (entry.type === "folder") {
            zip.folder(path)
        } else {
            zip.file(
                path,
                fileSystem.getContent(entry.id).toString()
            )
        }
    }

    const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE"
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")

    link.href = url
    link.download = "codesync-project.zip"

    document.body.appendChild(link)

    link.click()
    link.remove()

    setTimeout(() => {
        URL.revokeObjectURL(url)
    }, 1000)
}

export const importProject = async (file, fileSystem) => {
    if (!file) {
        throw new Error("No ZIP file selected")
    }

    if (!file.name.toLowerCase().endsWith(".zip")) {
        throw new Error("Only ZIP files are supported")
    }

    if (file.size > MAX_ARCHIVE_SIZE) {
        throw new Error("ZIP file exceeds the 20 MB limit")
    }

    const zip = await JSZip.loadAsync(file)
    const entries = Object.values(zip.files)

    if (entries.length > MAX_FILES) {
        throw new Error("Project contains too many entries")
    }

    const prepared = []
    const skipped = []

    let totalSize = 0
    let importedFiles = 0
    let importedFolders = 0

    for (const entry of entries) {
        const originalName =
            entry.unsafeOriginalName || entry.name

        const parts = originalName
            .replace(/\\/g, "/")
            .replace(/\/$/, "")
            .split("/")

        if (
            parts.length > 20 ||
            parts.some(part =>
                !part ||
                part !== part.trim() ||
                part.length > 255 ||
                part === "." ||
                part === ".." ||
                /[\\/:*?"<>|\x00-\x1F]/.test(part)
            )
        ) {
            throw new Error(
                `Invalid archive path: ${originalName}`
            )
        }

        const fileName = parts.at(-1)

        const extension = fileName.includes(".")
            ? fileName.split(".").pop().toLowerCase()
            : ""

        const directoryParts = entry.dir
            ? parts
            : parts.slice(0, -1)

        if (
            directoryParts.some(part =>
                IGNORED_DIRECTORIES.has(part)
            )
        ) {
            skipped.push({
                name: entry.name,
                reason: "Ignored directory"
            })

            continue
        }

        if (
            !entry.dir &&
            IGNORED_FILES.has(fileName)
        ) {
            skipped.push({
                name: entry.name,
                reason: "System file"
            })

            continue
        }

        if (
            !entry.dir &&
            IGNORED_EXTENSIONS.has(extension)
        ) {
            skipped.push({
                name: entry.name,
                reason: "Compiled or generated file"
            })

            continue
        }

        let content = ""

        if (!entry.dir) {
            const bytes = await entry.async("uint8array")

            totalSize += bytes.length

            if (totalSize > MAX_CONTENT_SIZE) {
                throw new Error(
                    "Extracted project exceeds the 50 MB limit"
                )
            }

            try {
                content = new TextDecoder("utf-8", {
                    fatal: true
                }).decode(bytes)
            } catch {
                skipped.push({
                    name: entry.name,
                    reason: "Unsupported binary file"
                })

                continue
            }

            if (content.includes("\0")) {
                skipped.push({
                    name: entry.name,
                    reason: "Unsupported binary file"
                })

                continue
            }
        }

        prepared.push({
            parts,
            directory: entry.dir,
            content
        })
    }

    if (!prepared.some(item => !item.directory)) {
        throw new Error(
            "No supported source files found in the ZIP"
        )
    }

    const projectName = file.name
        .replace(/\.zip$/i, "")
        .replace(/[\\/:*?"<>|\x00-\x1F]/g, "_")
        .trim()
        .slice(0, 200)

    const importName = `${
        projectName || "project"
    }-${crypto.randomUUID().slice(0, 8)}`

    const plannedPaths = new Map()

    for (const item of prepared) {
        for (let i = 1; i <= item.parts.length; i++) {
            const path = item.parts.slice(0, i).join("/")

            const type =
                i === item.parts.length && !item.directory
                    ? "file"
                    : "folder"

            if (
                plannedPaths.has(path) &&
                plannedPaths.get(path) !== type
            ) {
                throw new Error(
                    `Conflicting archive path: ${path}`
                )
            }

            plannedPaths.set(path, type)
        }
    }

    fileSystem.ydoc.transact(() => {
        const rootId = fileSystem.createFolder(importName)

        importedFolders++

        const ensureFolder = (name, parentId) => {
            const existing = fileSystem
                .getChildren(parentId)
                .find(entry =>
                    entry.name === name &&
                    entry.type === "folder"
                )

            if (existing) {
                return existing.id
            }

            importedFolders++

            return fileSystem.createFolder(
                name,
                parentId
            )
        }

        for (const item of prepared) {
            let parentId = rootId

            const folderParts = item.directory
                ? item.parts
                : item.parts.slice(0, -1)

            for (const part of folderParts) {
                parentId = ensureFolder(part, parentId)
            }

            if (!item.directory) {
                fileSystem.createFile(
                    item.parts.at(-1),
                    parentId,
                    item.content
                )

                importedFiles++
            }
        }
    })

    const result = {
        success: true,
        projectName: importName,
        importedFiles,
        importedFolders,
        skippedFiles: skipped.length,
        skipped
    }

    console.log("Project import completed:", result)

    if (skipped.length) {
        console.table(skipped)
    }

    return result
}