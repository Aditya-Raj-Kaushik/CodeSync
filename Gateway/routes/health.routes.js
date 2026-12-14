import { Router } from "express"
import "dotenv/config"

const router = Router()

export const collaborationUrls = (
    process.env.COLLABORATION_URLS ||
    "http://127.0.0.1:3000,http://127.0.0.1:3002"
)
    .split(",")
    .map(url => url.trim())
    .filter(Boolean)

const executionUrl =
    process.env.EXECUTION_URL ||
    "http://127.0.0.1:3001"

const interval =
    Number(process.env.HEALTH_CHECK_INTERVAL || 5000)

const serviceStates = new Map()

let healthTimer = null
let checking = false
let currentIndex = 0

const checkService = async url => {
    const start = Date.now()

    try {
        const response = await fetch(
            `${url}/health`,
            {
                signal: AbortSignal.timeout(3000)
            }
        )

        return {
            url,
            status: response.ok
                ? "healthy"
                : "unhealthy",
            responseTime: Date.now() - start
        }
    } catch {
        return {
            url,
            status: "unavailable",
            responseTime: Date.now() - start
        }
    }
}

export const refreshServiceHealth = async () => {
    if (checking) return

    checking = true

    try {
        const results = await Promise.all(
            [
                ...collaborationUrls,
                executionUrl
            ].map(checkService)
        )

        results.forEach(result => {
            serviceStates.set(result.url, result)
        })
    } finally {
        checking = false
    }
}

export const startHealthChecks = async () => {
    await refreshServiceHealth()

    healthTimer = setInterval(
        refreshServiceHealth,
        interval
    )

    healthTimer.unref()
}

export const stopHealthChecks = () => {
    if (healthTimer) {
        clearInterval(healthTimer)

        healthTimer = null
    }
}

export const getNextCollaborationTarget = () => {
    const healthy = collaborationUrls.filter(url =>
        serviceStates.get(url)?.status === "healthy"
    )

    if (!healthy.length) return null

    const target =
        healthy[currentIndex % healthy.length]

    currentIndex =
        (currentIndex + 1) % healthy.length

    return target
}

router.get("/", (req, res) => {
    const instances = collaborationUrls.map(url =>
        serviceStates.get(url) || {
            url,
            status: "unknown"
        }
    )

    const healthyInstances = instances.filter(
        instance => instance.status === "healthy"
    ).length

    const execution =
        serviceStates.get(executionUrl) || {
            status: "unknown"
        }

    const available =
        healthyInstances > 0 &&
        execution.status === "healthy"

    const fullyHealthy =
        healthyInstances === instances.length &&
        execution.status === "healthy"

    res.status(available ? 200 : 503).json({
        success: available,
        service: "CodeSync API Gateway",
        status: fullyHealthy
            ? "healthy"
            : "degraded",
        services: {
            collaboration: {
                status: fullyHealthy
                    ? "healthy"
                    : healthyInstances === instances.length
                        ? "healthy"
                        : healthyInstances > 0
                            ? "degraded"
                            : "unavailable",
                totalInstances: instances.length,
                healthyInstances,
                instances
            },
            execution
        },
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    })
})

export default router