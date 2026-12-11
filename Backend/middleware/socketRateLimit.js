export class SocketRateLimiter {
    constructor() {
        this.buckets = new Map()
    }

    allow(key, limit, windowMs) {
        const now = Date.now()

        let bucket = this.buckets.get(key)

        if (
            !bucket ||
            now - bucket.startedAt >= windowMs
        ) {
            bucket = {
                count: 0,
                startedAt: now
            }

            this.buckets.set(key, bucket)
        }

        if (bucket.count >= limit) {
            return false
        }

        bucket.count++

        return true
    }

    clear() {
        this.buckets.clear()
    }
}