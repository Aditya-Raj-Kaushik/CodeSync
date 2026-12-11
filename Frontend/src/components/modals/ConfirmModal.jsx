import { useEffect, useState } from "react"
import { AlertTriangle, AlertCircle } from "lucide-react"
import Modal from "./Modal"

function ConfirmModal({
    open,
    title,
    description,
    icon = AlertTriangle,
    confirmText = "Confirm",
    cancelText = "Cancel",
    variant = "danger",
    onConfirm,
    onClose
}) {
    const [error, setError] = useState("")

    useEffect(() => {
        if (open) {
            setError("")
        }
    }, [open])

    const handleConfirm = () => {
        try {
            onConfirm()
            onClose()
        } catch (error) {
            setError(error.message || "Operation failed")
        }
    }

    const buttonStyle = variant === "danger"
        ? "bg-red-600 hover:bg-red-500"
        : variant === "warning"
            ? "bg-amber-600 hover:bg-amber-500"
            : "bg-indigo-600 hover:bg-indigo-500"

    return (
        <Modal
            open={open}
            title={title}
            description={description}
            icon={icon}
            variant={variant}
            onClose={onClose}
        >
            {error && (
                <div
                    role="alert"
                    className="mx-5 mb-4 flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-400"
                >
                    <AlertCircle size={16} />
                    {error}
                </div>
            )}

            <footer className="flex items-center justify-end gap-3 border-t border-gray-800 px-5 py-4">
                <button
                    type="button"
                    data-autofocus
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-lg border border-gray-700 text-sm text-gray-300 hover:bg-gray-800 transition-colors"
                >
                    {cancelText}
                </button>

                <button
                    type="button"
                    onClick={handleConfirm}
                    className={`px-4 py-2.5 rounded-lg text-sm font-medium text-white transition-colors ${buttonStyle}`}
                >
                    {confirmText}
                </button>
            </footer>
        </Modal>
    )
}

export default ConfirmModal