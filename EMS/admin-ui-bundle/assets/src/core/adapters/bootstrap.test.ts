import { afterEach, describe, expect, it, vi } from 'vitest'
import { Collapse, Modal, Toast, Tooltip } from 'bootstrap'
import { createCollapse, createModal, createTooltip, showModal, showToast } from './bootstrap.ts'

const { show, collapse } = vi.hoisted(() => ({
    show: vi.fn(),
    collapse: { hide: vi.fn(), show: vi.fn(), toggle: vi.fn() }
}))

vi.mock('bootstrap', () => ({
    Collapse: { getOrCreateInstance: vi.fn(() => collapse) },
    Tooltip: vi.fn(),
    Toast: vi.fn(function () {
        return { show }
    }),
    Modal: vi.fn(function () {
        return { show }
    })
}))

describe('bootstrap adapter', () => {
    const element = document.createElement('div')

    afterEach(() => {
        vi.clearAllMocks()
    })

    it('creates a collapse without toggling it', () => {
        expect(createCollapse(element)).toBe(collapse)
        expect(Collapse.getOrCreateInstance).toHaveBeenCalledWith(element, { toggle: false })
    })

    it('creates a modal without showing it', () => {
        const modal = createModal(element)

        expect(Modal).toHaveBeenCalledWith(element)
        expect(show).not.toHaveBeenCalled()

        modal.show()
        expect(show).toHaveBeenCalledOnce()
    })

    it('creates a tooltip', () => {
        createTooltip(element)

        expect(Tooltip).toHaveBeenCalledWith(element)
    })

    it('shows a toast with the given options', () => {
        showToast(element, { autohide: false, delay: 100 })

        expect(Toast).toHaveBeenCalledWith(element, { autohide: false, delay: 100 })
        expect(show).toHaveBeenCalledOnce()
    })

    it('shows a toast with default options', () => {
        showToast(element)

        expect(Toast).toHaveBeenCalledWith(element, {})
        expect(show).toHaveBeenCalledOnce()
    })

    it('shows a modal with the given options', () => {
        showModal(element, { keyboard: false, backdrop: 'static' })

        expect(Modal).toHaveBeenCalledWith(element, { keyboard: false, backdrop: 'static' })
        expect(show).toHaveBeenCalledOnce()
    })

    it('shows a modal with default options', () => {
        showModal(element)

        expect(Modal).toHaveBeenCalledWith(element, {})
    })
})
