import JSZip from "jszip"

const MAX_ARCHIVE_SIZE = 20 * 1024 * 1024
const MAX_CONTENT_SIZE = 50 * 1024 * 1024
const MAX_FILES = 1000

export const exportProject = async (fileSystem) => {
    const zip = new JSZip()

    for (const entry of fileSystem.getEntries()) {
        const path = fileSystem.getPath(entry.id)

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

    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const importProject = async (file, fileSystem) => {
    if (file.size > MAX_ARCHIVE_SIZE) {
        throw new Error("ZIP file exceeds the 20 MB limit")
    }

    const zip = await JSZip.loadAsync(file)
    const entries = Object.values(zip.files)

    if (entries.length > MAX_FILES) {
        throw new Error("Project contains too many entries")
    }

    const prepared = []
    let totalSize = 0

    for (const entry of entries) {
        const originalName = entry.unsafeOriginalName || entry.name

        const parts = originalName
            .replace(/\\/g, "/")
            .replace(/\/$/, "")
            .split("/")

        if (
            parts.length > 20 ||
            parts.some(part =>
                !part ||
                part === "." ||
                part === ".." ||
                /[\\/:*?"<>|\x00-\x1F]/.test(part)
            )
        ) {
            throw new Error("Invalid archive path")
        }

        if (parts.some(part =>
            [".git", "node_modules", "__MACOSX"].includes(part)
        )) {
            continue
        }

        let content = ""

        if (!entry.dir) {
            const bytes = await entry.async("uint8array")

            totalSize += bytes.length

            if (totalSize > MAX_CONTENT_SIZE) {
                throw new Error("Extracted project is too large")
            }

            try {
                content = new TextDecoder("utf-8", {
                    fatal: true
                }).decode(bytes)
            } catch {
                throw new Error(
                    `Unsupported binary file: ${entry.name}`
                )
            }

            if (content.includes("\0")) {
                throw new Error(
                    `Unsupported binary file: ${entry.name}`
                )
            }
        }

        prepared.push({
            parts,
            directory: entry.dir,
            content
        })
    }

    const importName = `import-${crypto.randomUUID().slice(0, 8)}`

    fileSystem.ydoc.transact(() => {
        const rootId = fileSystem.createFolder(importName)

        const ensureFolder = (name, parentId) => {
            const existing = fileSystem
                .getChildren(parentId)
                .find(entry =>
                    entry.name === name &&
                    entry.type === "folder"
                )

            return existing
                ? existing.id
                : fileSystem.createFolder(name, parentId)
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
            }
        }
    })
}