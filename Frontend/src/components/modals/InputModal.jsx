import { useEffect, useState, useId } from "react"
import { AlertCircle, ArrowRight } from "lucide-react"
import Modal from "./Modal"

function InputModal({
    open,
    title,
    description,
    icon,
    label = "Name",
    placeholder = "",
    initialValue = "",
    confirmText = "Confirm",
    helperText = "",
    onConfirm,
    onClose
}) {
    const [value, setValue] = useState(initialValue)
    const [error, setError] = useState("")
    const inputId = useId()

    useEffect(() => {
        if (open) {
            setValue(initialValue)
            setError("")
        }
    }, [open, initialValue])

    const handleSubmit = (event) => {
        event.preventDefault()

        const name = value.trim()

        if (!name) {
            setError(`${label} is required`)
            return
        }

        if (
            name === "." ||
            name === ".." ||
            name.length > 255 ||
            /[\\/:*?"<>|\x00-\x1F]/.test(name)
        ) {
            setError("Please enter a valid name")
            return
        }

        try {
            onConfirm(name)
            onClose()
        } catch (error) {
            setError(error.message || "Something went wrong")
        }
    }

    return (
        <Modal
            open={open}
            title={title}
            description={description}
            icon={icon}
            onClose={onClose}
        >
            <form onSubmit={handleSubmit}>
                <div className="px-5 pb-5 space-y-2">
                    <label
                        htmlFor={inputId}
                        className="block text-sm font-medium text-gray-300"
                    >
                        {label}
                    </label>

                    <input
                        id={inputId}
                        data-autofocus
                        type="text"
                        value={value}
                        placeholder={placeholder}
                        maxLength={255}
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={Boolean(error)}
                        onFocus={event => event.target.select()}
                        onChange={event => {
                            setValue(event.target.value)
                            setError("")
                        }}
                        className={`w-full bg-gray-950 border rounded-lg px-3 py-3 text-sm text-white outline-none transition-colors placeholder:text-gray-600 ${
                            error
                                ? "border-red-500 focus:ring-2 focus:ring-red-500/20"
                                : "border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        }`}
                    />

                    {error ? (
                        <div
                            role="alert"
                            className="flex items-center gap-2 text-xs text-red-400"
                        >
                            <AlertCircle size={14} />
                            {error}
                        </div>
                    ) : helperText && (
                        <p className="text-xs text-gray-500">
                            {helperText}
                        </p>
                    )}
                </div>

                <footer className="flex items-center justify-end gap-3 border-t border-gray-800 px-5 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-lg border border-gray-700 text-sm text-gray-300 hover:bg-gray-800 transition-colors"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={!value.trim()}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                    >
                        {confirmText}
                        <ArrowRight size={15} />
                    </button>
                </footer>
            </form>
        </Modal>
    )
}

export default InputModal
