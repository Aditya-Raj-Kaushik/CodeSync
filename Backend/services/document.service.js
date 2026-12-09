import * as Y from "yjs"
import { Awareness } from "y-protocols/awareness"

const documents = new Map()

export const getDocument = (roomId) => {
    if (!documents.has(roomId)) {
        const doc = new Y.Doc()
        const awareness = new Awareness(doc)

        awareness.setLocalState(null)

        documents.set(roomId, {
            doc,
            awareness
        })
    }

    return documents.get(roomId)
}

export const getDocuments = () => documents