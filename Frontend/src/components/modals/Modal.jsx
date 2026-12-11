import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

function Modal({
    open,
    onClose,
    title,
    description,
    icon: Icon,
    variant = "default",
    children
}) {
    const dialogRef = useRef(null)
    const closeRef = useRef(onClose)

    useEffect(() => {
        closeRef.current = onClose
    }, [onClose])

    useEffect(() => {
        if (!open) return

        const previousFocus = document.activeElement
        const previousOverflow = document.body.style.overflow

        document.body.style.overflow = "hidden"

        const dialog = dialogRef.current

        const initialFocus =
            dialog?.querySelector("[data-autofocus]") ||
            dialog?.querySelector("button")

        initialFocus?.focus()

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault()
                closeRef.current()
            }

            if (event.key !== "Tab") return

            const elements = Array.from(
                dialog.querySelectorAll(
                    'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]'
                )
            )

            if (!elements.length) return

            const first = elements[0]
            const last = elements[elements.length - 1]

            if (
                event.shiftKey &&
                document.activeElement === first
            ) {
                event.preventDefault()
                last.focus()
            } else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault()
                first.focus()
            }
        }

        document.addEventListener("keydown", handleKeyDown)

        return () => {
            document.body.style.overflow = previousOverflow

            document.removeEventListener(
                "keydown",
                handleKeyDown
            )

            if (previousFocus?.isConnected) {
                previousFocus.focus()
            }
        }
    }, [open])

    if (!open) return null

    const iconStyle = variant === "danger"
        ? "bg-red-500/10 text-red-400"
        : variant === "warning"
            ? "bg-amber-500/10 text-amber-400"
            : "bg-indigo-500/10 text-indigo-400"

    return createPortal(
        <div
            className="fixed inset-0 z-9999 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 codesync-modal-backdrop"
            onMouseDown={event => {
                if (event.target === event.currentTarget) {
                    onClose()
                }
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 text-white shadow-2xl codesync-modal-panel"
            >
                <header className="flex items-start gap-4 p-5">
                    {Icon && (
                        <div className={`p-3 rounded-xl ${iconStyle}`}>
                            <Icon size={23} />
                        </div>
                    )}

                    <div className="flex-1 min-w-0">
                        <h2 className="text-lg font-semibold">
                            {title}
                        </h2>

                        {description && (
                            <p className="mt-1 text-sm leading-relaxed text-gray-400 wrap-break-word">
                                {description}
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="text-gray-500 hover:text-white hover:bg-gray-800 rounded-lg p-1.5 transition-colors"
                    >
                        <X size={19} />
                    </button>
                </header>

                {children}
            </div>
        </div>,
        document.body
    )
}

export default Modal