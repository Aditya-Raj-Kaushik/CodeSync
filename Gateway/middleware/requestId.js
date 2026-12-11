import { randomUUID } from "node:crypto"

export const requestId = (req, res, next) => {
    const id = randomUUID()

    req.requestId = id

    req.headers["x-request-id"] = id

    res.setHeader("X-Request-ID", id)

    next()
}