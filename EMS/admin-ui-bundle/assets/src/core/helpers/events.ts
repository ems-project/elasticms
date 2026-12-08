type EmsEventName<M> = keyof M & `ems:${string}`
type EventDetail<E> = E extends CustomEvent<infer D> ? D : never

export function dispatchEmsEvent<K extends EmsEventName<DocumentEventMap>>(
    type: K,
    detail: EventDetail<DocumentEventMap[K]>,
    target: Document = document
): void {
    target.dispatchEvent(new CustomEvent(type, { detail }))
}

export function dispatchEmsElementEvent<K extends EmsEventName<HTMLElementEventMap>>(
    target: HTMLElement,
    type: K,
    detail: EventDetail<HTMLElementEventMap[K]>
): void {
    target.dispatchEvent(new CustomEvent(type, { detail }))
}

export function dispatchChangeEvent(input: HTMLElement): void {
    const form = input.closest('form')
    if (form !== null) {
        dispatchEmsElementEvent(form, 'ems:change', { form, input })
    }
}
