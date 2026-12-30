import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Dialog, DialogButton } from 'konsta/react'

export function UpdatePrompt() {
    const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
    const [dialogOpen, setDialogOpen] = useState(false)
    const [dismissed, setDismissed] = useState(false)

    if (!needRefresh || dismissed) return null

    return (
        <>
            <div
                className="fixed bottom-6 inset-x-4 z-40 flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#317EFE] shadow-lg cursor-pointer active:opacity-90"
                onClick={() => setDialogOpen(true)}
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white shrink-0">
                    <path fillRule="evenodd" d="M4.755 10.059a7.5 7.5 0 0 1 12.548-3.364l1.903 1.903h-3.183a.75.75 0 1 0 0 1.5h4.992a.75.75 0 0 0 .75-.75V4.356a.75.75 0 0 0-1.5 0v3.18l-1.9-1.9A9 9 0 0 0 3.306 9.67a.75.75 0 1 0 1.45.388Zm15.408 3.352a.75.75 0 0 0-.919.53 7.5 7.5 0 0 1-12.548 3.364l-1.902-1.903h3.183a.75.75 0 0 0 0-1.5H2.984a.75.75 0 0 0-.75.75v4.992a.75.75 0 0 0 1.5 0v-3.18l1.9 1.9a9 9 0 0 0 15.059-4.035.75.75 0 0 0-.53-.918Z" clipRule="evenodd" />
                </svg>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white leading-tight">Update available</p>
                    <p className="text-xs text-white/70 leading-tight mt-0.5">Tap to get the latest version</p>
                </div>
                <button
                    onClick={(e) => { e.stopPropagation(); setDismissed(true) }}
                    className="w-7 h-7 flex items-center justify-center rounded-full bg-white/20 text-white active:bg-white/30 shrink-0"
                    aria-label="Dismiss"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                        <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                    </svg>
                </button>
            </div>

            {createPortal(
                <Dialog
                    opened={dialogOpen}
                    onBackdropClick={() => setDialogOpen(false)}
                    title="Update App"
                    content="A new version is available. Update now to get the latest features and fixes."
                    buttons={
                        <>
                            <DialogButton onClick={() => setDialogOpen(false)}>Later</DialogButton>
                            <DialogButton strong onClick={() => {
                                setDialogOpen(false)
                                // Listen for the SW to take control, then navigate with href
                                // (reload() is unreliable in installed PWA mode)
                                navigator.serviceWorker.addEventListener('controllerchange', () => {
                                    window.location.href = '/?updated=' + Date.now()
                                }, { once: true })
                                updateServiceWorker(false)
                            }}>Update</DialogButton>
                        </>
                    }
                />,
                document.getElementById('root')!
            )}
        </>
    )
}
