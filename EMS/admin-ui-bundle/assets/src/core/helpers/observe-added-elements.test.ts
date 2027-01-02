import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { observeAddedElements } from './observe-added-elements.ts'

describe('observeAddedElements', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        document.body.innerHTML = ''
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('calls the callback after an element is added to a descendant', async () => {
        const root = document.createElement('div')
        const descendant = document.createElement('section')
        root.append(descendant)
        document.body.append(root)
        const callback = vi.fn()

        const observer = observeAddedElements(root, callback)
        descendant.append(document.createElement('span'))
        await Promise.resolve()
        await vi.advanceTimersByTimeAsync(99)

        expect(callback).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(1)

        expect(callback).toHaveBeenCalledOnce()
        observer.disconnect()
    })

    it('ignores mutations without added elements', async () => {
        const root = document.createElement('div')
        const child = document.createElement('span')
        root.append(child)
        const callback = vi.fn()
        const observer = observeAddedElements(root, callback)

        root.append('text node')
        child.remove()
        await Promise.resolve()
        await vi.runAllTimersAsync()

        expect(callback).not.toHaveBeenCalled()
        observer.disconnect()
    })

    it('debounces callbacks and uses the configured delay', async () => {
        const root = document.createElement('div')
        const callback = vi.fn()
        const observer = observeAddedElements(root, callback, 25)

        root.append(document.createElement('div'))
        await Promise.resolve()
        await vi.advanceTimersByTimeAsync(20)
        root.append(document.createElement('span'))
        await Promise.resolve()
        await vi.advanceTimersByTimeAsync(24)

        expect(callback).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(1)

        expect(callback).toHaveBeenCalledOnce()
        observer.disconnect()
    })
})
