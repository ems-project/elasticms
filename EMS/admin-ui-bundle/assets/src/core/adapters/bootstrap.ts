import { Collapse, Modal, Toast, Tooltip } from 'bootstrap'

export type ToastOptions = Partial<Toast.Options>
export type ModalOptions = Partial<Modal.Options>
export interface CollapseController {
    hide(): void
    show(): void
    toggle(): void
}

export interface ModalController {
    hide(): void
    show(): void
}

export function createCollapse(element: Element): CollapseController {
    return Collapse.getOrCreateInstance(element, { toggle: false })
}

export function createModal(element: HTMLElement): ModalController {
    return new Modal(element)
}

export function createTooltip(element: HTMLElement): void {
    new Tooltip(element)
}

export function showToast(element: HTMLElement, options: ToastOptions = {}): void {
    new Toast(element, options).show()
}

export function showModal(element: HTMLElement, options: ModalOptions = {}): void {
    new Modal(element, options).show()
}
