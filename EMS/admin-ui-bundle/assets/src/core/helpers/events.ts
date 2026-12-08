type EmsEventName = keyof DocumentEventMap & `ems:${string}`
type EventDetail<E> = E extends CustomEvent<infer D> ? D : never

export function dispatchEmsEvent<K extends EmsEventName>(
    type: K,
    detail: EventDetail<DocumentEventMap[K]>,
    target: Document = document
): void {
    target.dispatchEvent(new CustomEvent(type, { detail }))
}

export function dispatchChangeEvent(input: HTMLElement): void {
    const form = input.closest('form')
    form?.dispatchEvent(
        new CustomEvent<HTMLElementEventMap['ems:change']['detail']>('ems:change', {
            detail: { form, input }
        })
    )
}
