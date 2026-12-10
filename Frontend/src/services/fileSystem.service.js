export class FileSystem {
    constructor(ydoc) {
        this.ydoc = ydoc
        this.entries = ydoc.getMap("files")
    }

    getEntries() {
        return Array.from(this.entries.values())
    }

    getEntry(id) {
        return this.entries.get(id)
    }

    getChildren(parentId = null) {
        return this.getEntries()
            .filter(entry => entry.parentId === parentId)
            .sort((a, b) => {
                if (a.type !== b.type) {
                    return a.type === "folder" ? -1 : 1
                }

                return a.name.localeCompare(b.name)
            })
    }

    validateName(name, parentId, excludedId = null) {
        const value = name.trim()

        if (
            !value ||
            value.length > 255 ||
            value === "." ||
            value === ".." ||
            /[\\/:*?"<>|\x00-\x1F]/.test(value)
        ) {
            throw new Error("Invalid file or folder name")
        }

        if (parentId !== null) {
            const parent = this.getEntry(parentId)

            if (!parent || parent.type !== "folder") {
                throw new Error("Invalid parent folder")
            }
        }

        const exists = this.getChildren(parentId).some(
            entry =>
                entry.id !== excludedId &&
                entry.name === value
        )

        if (exists) {
            throw new Error("An entry with this name already exists")
        }

        return value
    }

    createFile(name, parentId = null, content = "") {
        const validName = this.validateName(name, parentId)
        const id = crypto.randomUUID()

        this.ydoc.transact(() => {
            this.entries.set(id, {
                id,
                name: validName,
                type: "file",
                parentId
            })

            if (content) {
                this.getContent(id).insert(0, content)
            }
        })

        return id
    }

    createFolder(name, parentId = null) {
        const validName = this.validateName(name, parentId)
        const id = crypto.randomUUID()

        this.entries.set(id, {
            id,
            name: validName,
            type: "folder",
            parentId
        })

        return id
    }

    getContent(id) {
        const entry = this.getEntry(id)

        if (!entry || entry.type !== "file") {
            throw new Error("File does not exist")
        }

        return this.ydoc.getText(`file:${id}`)
    }

    rename(id, name) {
        const entry = this.getEntry(id)

        if (!entry) {
            throw new Error("Entry does not exist")
        }

        const validName = this.validateName(
            name,
            entry.parentId,
            id
        )

        this.entries.set(id, {
            ...entry,
            name: validName
        })
    }

    getDescendants(id) {
        const visited = new Set([id])
        const result = []
        const queue = [id]

        while (queue.length) {
            const current = queue.shift()

            for (const child of this.getChildren(current)) {
                if (visited.has(child.id)) continue

                visited.add(child.id)
                result.push(child)
                queue.push(child.id)
            }
        }

        return result
    }

    remove(id) {
        const entry = this.getEntry(id)

        if (!entry) return

        const descendants = this.getDescendants(id)

        this.ydoc.transact(() => {
            for (const item of [...descendants, entry]) {
                if (item.type === "file") {
                    const text = this.getContent(item.id)

                    if (text.length) {
                        text.delete(0, text.length)
                    }
                }

                this.entries.delete(item.id)
            }
        })
    }

    getPath(id) {
        const parts = []
        const visited = new Set()

        let entry = this.getEntry(id)

        while (entry) {
            if (visited.has(entry.id)) {
                throw new Error("Invalid folder structure")
            }

            visited.add(entry.id)
            parts.unshift(entry.name)

            if (entry.parentId === null) {
                return parts.join("/")
            }

            entry = this.getEntry(entry.parentId)
        }

        throw new Error("Invalid file path")
    }

    subscribe(callback) {
        const handler = () => {
            callback(this.getEntries())
        }

        this.entries.observe(handler)

        handler()

        return () => {
            this.entries.unobserve(handler)
        }
    }
}