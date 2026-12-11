import { validateExecution } from "../utils/validation.js"
import { executeProject } from "../services/execution.service.js"

export const execute = async (req, res) => {
    let request

    try {
        request = validateExecution(req.body)
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        })
    }

    try {
        const result = await executeProject(request)

        return res.status(200).json({
            success: true,
            ...result
        })
    } catch (error) {
        console.error(error)

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Code execution failed"
        })
    }
}