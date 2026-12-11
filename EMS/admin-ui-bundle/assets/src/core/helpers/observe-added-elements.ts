export function observeAddedElements(
    root: HTMLElement,
    callback: () => void,
    delay = 100
): MutationObserver {
    let timeout: number | undefined

    const observer = new MutationObserver((mutations) => {
        const hasNewElements = mutations.some((m) =>
            Array.from(m.addedNodes).some((n) => n.nodeType === Node.ELEMENT_NODE)
        )
        if (!hasNewElements) return

        window.clearTimeout(timeout)
        timeout = window.setTimeout(callback, delay)
    })

    observer.observe(root, { childList: true, subtree: true })

    return observer
}
