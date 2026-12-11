import { spawn, execFile } from "node:child_process"
import { promisify } from "node:util"
import { randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import { languages } from "../config/languages.js"

const execFileAsync = promisify(execFile)

let activeExecutions = 0

const removeContainer = async (name) => {
    try {
        await execFileAsync(
            "docker",
            ["rm", "-f", name],
            { timeout: 10000 }
        )
    } catch {
        return
    }
}

const getCommand = (request, config) => {
    const entry = `/workspace/${request.entryFile}`

    if (!config.compiled) {
        return [...config.command, entry]
    }

    const sourceFiles = request.files
        .filter(file =>
            config.extensions.includes(
                path.posix.extname(file.path)
            )
        )
        .map(file => `/workspace/${file.path}`)

    if (request.language === "java") {
        return [
            "sh",
            "-c",
            config.command,
            "codesync",
            request.mainClass,
            ...sourceFiles
        ]
    }

    return [
        "sh",
        "-c",
        config.command,
        "codesync",
        ...sourceFiles
    ]
}

const runContainer = async (args, name, stdin) => {
    const timeout = Number(
        process.env.EXECUTION_TIMEOUT || 15000
    )

    const maxOutput = Number(
        process.env.MAX_OUTPUT_SIZE || 65536
    )

    return new Promise((resolve, reject) => {
        const startedAt = Date.now()

        const child = spawn("docker", args, {
            windowsHide: true,
            stdio: ["pipe", "pipe", "pipe"]
        })

        const stdout = []
        const stderr = []

        let outputSize = 0
        let timedOut = false
        let outputLimitExceeded = false
        let stopping = false
        let cleanup = Promise.resolve()

        const stop = () => {
            if (stopping) return

            stopping = true

            cleanup = removeContainer(name).finally(() => {
                child.kill()
            })
        }

        const collectOutput = (target, chunk) => {
            if (stopping) return

            const remaining = maxOutput - outputSize

            if (chunk.length > remaining) {
                if (remaining > 0) {
                    target.push(chunk.subarray(0, remaining))
                }

                outputSize = maxOutput
                outputLimitExceeded = true

                stop()
                return
            }

            target.push(chunk)
            outputSize += chunk.length
        }

        child.stdout.on("data", chunk => {
            collectOutput(stdout, chunk)
        })

        child.stderr.on("data", chunk => {
            collectOutput(stderr, chunk)
        })

        const timer = setTimeout(() => {
            timedOut = true
            stop()
        }, timeout)

        child.stdin.on("error", () => {})

        child.on("error", error => {
            clearTimeout(timer)
            reject(error)
        })

        child.on("close", async code => {
            clearTimeout(timer)

            await cleanup

            resolve({
                stdout: Buffer.concat(stdout).toString("utf8"),
                stderr: Buffer.concat(stderr).toString("utf8"),
                exitCode: code,
                timedOut,
                outputLimitExceeded,
                executionTime: Date.now() - startedAt
            })
        })

        child.stdin.end(stdin)
    })
}

export const executeProject = async (request) => {
    const maxConcurrent = Number(
        process.env.MAX_CONCURRENT_EXECUTIONS || 2
    )

    if (activeExecutions >= maxConcurrent) {
        const error = new Error(
            "Execution service is busy. Try again shortly."
        )

        error.statusCode = 429
        throw error
    }

    activeExecutions++

    const name = `codesync-${randomUUID()}`
    const config = languages[request.language]

    let directory

    try {
        directory = await fs.mkdtemp(
            path.join(os.tmpdir(), "codesync-")
        )

        for (const file of request.files) {
            const destination = path.join(
                directory,
                ...file.path.split("/")
            )

            await fs.mkdir(
                path.dirname(destination),
                { recursive: true }
            )

            await fs.writeFile(
                destination,
                file.content,
                "utf8"
            )
        }

        const args = [
            "run",
            "--rm",
            "-i",
            "--name", name,
            "--pull", "never",
            "--network", "none",
            "--memory", "512m",
            "--memory-swap", "512m",
            "--cpus", "0.5",
            "--pids-limit", "64",
            "--read-only",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--user", "1000:1000",
            "--tmpfs", "/tmp:rw,nosuid,nodev,size=128m",
            "--ulimit", "nofile=256:256",
            "--mount",
            `type=bind,source=${directory},target=/workspace,readonly`,
            "--workdir", "/workspace",
            "--env", "HOME=/tmp",
            config.image,
            ...getCommand(request, config)
        ]

        return await runContainer(
            args,
            name,
            request.stdin
        )
    } finally {
        await removeContainer(name)

        try {
            if (directory) {
                await fs.rm(directory, {
                    recursive: true,
                    force: true
                })
            }
        } finally {
            activeExecutions--
        }
    }
}