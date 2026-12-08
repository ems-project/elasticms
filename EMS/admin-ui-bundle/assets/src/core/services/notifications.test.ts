import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Notifications from './notifications'

const { toastShow, modalShow, Toast, Modal } = vi.hoisted(() => {
    const toastShow = vi.fn()
    const modalShow = vi.fn()

    return {
        toastShow,
        modalShow,
        Toast: vi.fn(function () {
            return { show: toastShow }
        }),
        Modal: vi.fn(function () {
            return { show: modalShow }
        })
    }
})

vi.mock('bootstrap', () => ({ Toast, Modal }))

describe('Notifications', () => {
    let registered: Array<[string, EventListener]>
    let originalAddEventListener: typeof document.addEventListener

    const dispatch = (type: keyof DocumentEventMap, detail?: unknown) =>
        document.dispatchEvent(new CustomEvent(type, { detail }))

    beforeEach(() => {
        registered = []
        originalAddEventListener = document.addEventListener.bind(document)
        vi.spyOn(document, 'addEventListener').mockImplementation((type, listener, options) => {
            registered.push([type, listener as EventListener])
            originalAddEventListener(type, listener, options)
        })

        new Notifications().init()
    })

    afterEach(() => {
        registered.forEach(([type, listener]) => document.removeEventListener(type, listener))
        vi.restoreAllMocks()
        vi.clearAllMocks()
        document.body.innerHTML = ''
    })

    describe('init', () => {
        it('shows every existing toast', () => {
            document.body.innerHTML =
                '<div class="toast" id="a"></div><div class="toast" id="b"></div>'

            new Notifications().init()

            expect(Toast).toHaveBeenCalledTimes(2)
            expect(toastShow).toHaveBeenCalledTimes(2)
        })
    })

    describe('activity', () => {
        it('spins the activity icon until every start has been stopped', () => {
            document.body.innerHTML = '<i id="ajax-activity"></i>'
            const icon = document.getElementById('ajax-activity') as HTMLElement

            dispatch('ems:activity:start')
            dispatch('ems:activity:start')
            dispatch('ems:activity:stop')
            expect(icon.classList.contains('fa-spin')).toBe(true)

            dispatch('ems:activity:stop')
            expect(icon.classList.contains('fa-spin')).toBe(false)
        })

        it('does not go below zero on extra stops', () => {
            document.body.innerHTML = '<i id="ajax-activity"></i>'
            const icon = document.getElementById('ajax-activity') as HTMLElement

            dispatch('ems:activity:stop')
            dispatch('ems:activity:start')

            expect(icon.classList.contains('fa-spin')).toBe(true)
        })

        it('appends activity messages with a plain-text title and updates the counter', () => {
            document.body.innerHTML =
                '<ul id="activity-log"></ul><span id="activity-counter"></span>'

            dispatch('ems:activity:messages', ['<b>one</b>', 'two'])

            const items = document.querySelectorAll('ul#activity-log > li')
            expect(items).toHaveLength(2)
            expect(items[0].innerHTML).toBe('<b>one</b>')
            expect(items[0].getAttribute('title')).toBe('one')
            expect(document.getElementById('activity-counter')?.textContent).toBe('2')
        })

        it('ignores empty activity messages and a missing log', () => {
            document.body.innerHTML =
                '<ul id="activity-log"></ul><span id="activity-counter"></span>'

            dispatch('ems:activity:messages', [])
            expect(document.querySelectorAll('ul#activity-log > li')).toHaveLength(0)

            dispatch('ems:activity:messages')
            expect(document.querySelectorAll('ul#activity-log > li')).toHaveLength(0)

            document.body.innerHTML = ''
            expect(() => dispatch('ems:activity:messages', ['x'])).not.toThrow()
        })

        it('appends messages without a counter element', () => {
            document.body.innerHTML = '<ul id="activity-log"></ul>'

            dispatch('ems:activity:messages', ['one'])

            expect(document.querySelectorAll('ul#activity-log > li')).toHaveLength(1)
        })

        it('tolerates a missing activity icon', () => {
            expect(() => {
                dispatch('ems:activity:start')
                dispatch('ems:activity:stop')
            }).not.toThrow()
        })
    })

    describe('toasts', () => {
        beforeEach(() => {
            document.body.innerHTML = '<div id="toaster"></div>'
        })

        it.each([
            ['ems:notice', 'bg-info', 'Notice', 'fa-info', true],
            ['ems:warning', 'bg-warning', 'Warning', 'fa-warning', true],
            ['ems:error', 'bg-danger', 'Error', 'fa-ban', false]
        ] as const)('renders %s as a toast', (type, level, title, icon, autohide) => {
            dispatch(type, ['first', 'second'])

            const toasts = document.querySelectorAll<HTMLElement>('#toaster > .toast')
            expect(toasts).toHaveLength(2)
            expect(toasts[0].classList.contains(level)).toBe(true)
            expect(toasts[0].querySelector('.toast-header')?.textContent).toContain(title)
            expect(toasts[0].querySelector('.icon')?.classList.contains(icon)).toBe(true)
            expect(toasts[1].querySelector('.toast-body')?.textContent).toContain('second')
            expect(Toast).toHaveBeenCalledWith(toasts[0], {
                animation: true,
                autohide,
                delay: 5000
            })
            expect(toastShow).toHaveBeenCalledTimes(2)
        })

        it('does nothing without a toaster element', () => {
            document.body.innerHTML = ''

            dispatch('ems:error', ['message'])

            expect(Toast).not.toHaveBeenCalled()
        })

        it('ignores toast events whose detail is not an array', () => {
            dispatch('ems:notice')

            expect(Toast).not.toHaveBeenCalled()
            expect(document.querySelectorAll('#toaster > .toast')).toHaveLength(0)
        })
    })

    describe('out of sync', () => {
        it('shows the out-of-sync modal when present', () => {
            document.body.innerHTML = '<div id="data-out-of-sync"></div>'
            const modal = document.getElementById('data-out-of-sync')

            dispatch('ems:out-of-sync')

            expect(Modal).toHaveBeenCalledWith(modal, { keyboard: false, backdrop: 'static' })
            expect(modalShow).toHaveBeenCalledTimes(1)
        })

        it('does nothing when the modal is absent', () => {
            dispatch('ems:out-of-sync')

            expect(Modal).not.toHaveBeenCalled()
        })
    })
})
