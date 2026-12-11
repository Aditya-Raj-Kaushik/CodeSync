import { Router } from "express"

const router = Router()

const checkService = async (url) => {
    const startedAt = Date.now()

    try {
        const response = await fetch(`${url}/health`, {
            signal: AbortSignal.timeout(3000)
        })

        return {
            status: response.ok ? "healthy" : "unhealthy",
            responseTime: Date.now() - startedAt
        }
    } catch {
        return {
            status: "unavailable",
            responseTime: Date.now() - startedAt
        }
    }
}

router.get("/", async (req, res) => {
    const [collaboration, execution] = await Promise.all([
        checkService(
            process.env.COLLABORATION_URL ||
            "http://127.0.0.1:3000"
        ),
        checkService(
            process.env.EXECUTION_URL ||
            "http://127.0.0.1:3001"
        )
    ])

    const healthy =
        collaboration.status === "healthy" &&
        execution.status === "healthy"

    res.status(healthy ? 200 : 503).json({
        success: healthy,
        service: "CodeSync API Gateway",
        status: healthy ? "healthy" : "degraded",
        services: {
            collaboration,
            execution
        },
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    })
})

export default router