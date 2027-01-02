import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initIcons } from './components/UI/Icons.ts'
import { dispatchEmsEvent } from './helpers/events.ts'

const init = vi.hoisted(() => vi.fn())
vi.mock('./components/UI/Icons.ts', () => ({ initIcons: vi.fn() }))
vi.mock('./services/notifications.ts', () => ({
    default: class {
        init = init
    }
}))

describe('core', () => {
    const onReady = vi.fn()
    const addListener = vi.spyOn(document, 'addEventListener')

    const start = async (readyState: DocumentReadyState) => {
        vi.spyOn(document, 'readyState', 'get').mockReturnValue(readyState)
        const { default: Button } = await import('./modules/button.ts')
        const { default: Tooltip } = await import('./modules/tooltip.ts')
        const modules = {
            button: vi.spyOn(Button.prototype, 'load'),
            tooltip: vi.spyOn(Tooltip.prototype, 'load')
        }
        await import('./core.ts')

        return modules
    }

    beforeEach(() => {
        vi.resetModules()
        vi.useFakeTimers()
        vi.spyOn(console, 'error').mockImplementation(() => {})
        window.addEventListener('emsReady', onReady)
    })

    afterEach(() => {
        addListener.mock.calls.forEach(([type, listener]) =>
            document.removeEventListener(type, listener)
        )
        window.removeEventListener('emsReady', onReady)
        vi.clearAllMocks()
        vi.useRealTimers()
    })

    it('starts the notifications and icons', async () => {
        await start('interactive')

        expect(init).toHaveBeenCalledOnce()
        expect(initIcons).toHaveBeenCalledExactlyOnceWith(document.body)
    })

    it('loads the modules right after the scripts when the document is parsed', async () => {
        const { button, tooltip } = await start('interactive')
        expect(onReady).not.toHaveBeenCalled()

        vi.advanceTimersByTime(1)
        expect(button).toHaveBeenCalledExactlyOnceWith(document)
        expect(tooltip).toHaveBeenCalledExactlyOnceWith(document)
        expect(onReady).toHaveBeenCalledOnce()
    })

    it('waits for the document when it is still loading', async () => {
        const { button } = await start('loading')
        vi.runAllTimers()
        expect(button).not.toHaveBeenCalled()

        document.dispatchEvent(new Event('DOMContentLoaded'))
        expect(button).toHaveBeenCalledExactlyOnceWith(document)
        expect(onReady).toHaveBeenCalledOnce()
    })

    it('loads the modules for added elements', async () => {
        const { button } = await start('loading')
        const target = document.createElement('div')
        dispatchEmsEvent('ems:dom-added', { target })

        expect(button).toHaveBeenCalledExactlyOnceWith(target)
        expect(onReady).toHaveBeenCalledOnce()
    })

    it('keeps loading the other modules when one fails', async () => {
        const { button, tooltip } = await start('loading')
        const error = new Error('broken')
        button.mockImplementation(() => {
            throw error
        })
        dispatchEmsEvent('ems:dom-added', { target: document.createElement('div') })

        expect(console.error).toHaveBeenCalledExactlyOnceWith(error)
        expect(tooltip).toHaveBeenCalledOnce()
        expect(onReady).toHaveBeenCalledOnce()
    })
})
