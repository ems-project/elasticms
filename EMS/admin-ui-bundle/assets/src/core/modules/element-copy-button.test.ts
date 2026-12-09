import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import ElementCopyButton from './element-copy-button.ts'

describe('ElementCopyButton', () => {
    let module: ElementCopyButton
    let writeText: ReturnType<typeof vi.fn>
    let onError: Mock<(event: CustomEvent<string[]>) => void>

    const errorMessages = () => onError.mock.calls.map(([event]) => event.detail)

    const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

    const render = (html: string): HTMLButtonElement => {
        document.body.innerHTML = html
        module.load(document)
        return document.querySelector('button') as HTMLButtonElement
    }

    const status = () => document.querySelector('[role="status"]')?.textContent
    const icon = () => document.querySelector('i')?.className

    beforeEach(() => {
        module = new ElementCopyButton()
        writeText = vi.fn().mockResolvedValue(undefined)
        onError = vi.fn<(event: CustomEvent<string[]>) => void>()
        document.addEventListener('ems:error', onError)
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true
        })
    })

    afterEach(() => {
        document.removeEventListener('ems:error', onError)
        document.removeEventListener('click', module['onClick'])
        document.body.innerHTML = ''
        vi.clearAllMocks()
        vi.useRealTimers()
    })

    describe('load', () => {
        it('does not listen when no copy button is present', () => {
            const spy = vi.spyOn(document, 'addEventListener')
            document.body.innerHTML = '<button>Other</button>'
            module.load(document)
            expect(spy).not.toHaveBeenCalled()
            spy.mockRestore()
        })

        it('listens when a copy button is present', () => {
            const spy = vi.spyOn(document, 'addEventListener')
            render('<button data-copy-text="x"></button>')
            expect(spy).toHaveBeenCalledWith('click', expect.any(Function))
            spy.mockRestore()
        })
    })

    describe('onClick', () => {
        it('ignores events whose target is not an element', async () => {
            render('<button data-copy-text="x"></button>')
            document.dispatchEvent(new Event('click'))
            await flush()
            expect(writeText).not.toHaveBeenCalled()
        })

        it('ignores clicks outside a copy button', async () => {
            render('<button data-copy-text="x"></button><span id="other"></span>')
            document.getElementById('other')!.click()
            await flush()
            expect(writeText).not.toHaveBeenCalled()
        })

        it('ignores disabled buttons', async () => {
            const button = render('<button data-copy-text="x"></button>')
            button.disabled = true
            button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
            await flush()
            expect(writeText).not.toHaveBeenCalled()
        })

        it('ignores clicks while a copy is pending', async () => {
            let resolve!: () => void
            writeText.mockReturnValue(new Promise<void>((r) => (resolve = r)))
            const button = render('<button data-copy-text="x"></button>')
            button.click()
            button.click()
            expect(writeText).toHaveBeenCalledTimes(1)
            resolve()
            await flush()
            button.click()
            expect(writeText).toHaveBeenCalledTimes(2)
        })

        it('handles clicks on nested elements and prevents default', async () => {
            render('<button data-copy-text="hello"><span id="inner"></span></button>')
            const event = new MouseEvent('click', { bubbles: true, cancelable: true })
            document.getElementById('inner')!.dispatchEvent(event)
            await flush()
            expect(event.defaultPrevented).toBe(true)
            expect(writeText).toHaveBeenCalledWith('hello')
        })
    })

    describe('success', () => {
        it('swaps the icon, keeps spacing classes, sets status and resets after the delay', async () => {
            vi.useFakeTimers()
            const button = render(
                '<button data-copy-text="x"><i aria-hidden="true" class="fa fa-copy me-2 ms-1 mt-3"></i><span role="status"></span></button>'
            )
            button.click()
            await vi.advanceTimersByTimeAsync(0)
            expect(icon()).toBe('fa fa-check me-2 ms-1')
            expect(status()).toBe('Copied to the clipboard.')
            await vi.advanceTimersByTimeAsync(2000)
            expect(icon()).toBe('fa fa-copy me-2 ms-1 mt-3')
        })

        it('uses a custom success message', async () => {
            const button = render(
                '<button data-copy-text="x" data-copy-success-message="Done"><span role="status"></span></button>'
            )
            button.click()
            await flush()
            expect(status()).toBe('Done')
        })

        it('restarts the timer and keeps the original icon class on repeated success', async () => {
            vi.useFakeTimers()
            const button = render(
                '<button data-copy-text="x"><i aria-hidden="true" class="fa fa-copy"></i></button>'
            )
            button.click()
            await vi.advanceTimersByTimeAsync(1500)
            button.click()
            await vi.advanceTimersByTimeAsync(1500)
            expect(icon()).toBe('fa fa-check')
            await vi.advanceTimersByTimeAsync(500)
            expect(icon()).toBe('fa fa-copy')
        })

        it('works without icon or status element', async () => {
            vi.useFakeTimers()
            const button = render('<button data-copy-text="x"></button>')
            button.click()
            await vi.advanceTimersByTimeAsync(0)
            button.click()
            await vi.advanceTimersByTimeAsync(2000)
            expect(writeText).toHaveBeenCalledTimes(2)
        })
    })

    describe('errors', () => {
        it('reports a missing clipboard API with the default message', async () => {
            Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
            render('<button data-copy-text="x"><span role="status"></span></button>').click()
            await flush()
            expect(status()).toBe('Copy failed.')
            expect(errorMessages()).toEqual([['Copy failed.']])
        })

        it('reports a rejected write with a custom message and resets previous feedback', async () => {
            vi.useFakeTimers()
            const button = render(
                '<button data-copy-text="x" data-copy-error-message="Oops"><i aria-hidden="true" class="fa fa-copy"></i><span role="status"></span></button>'
            )
            button.click()
            await vi.advanceTimersByTimeAsync(0)
            expect(icon()).toBe('fa fa-check')
            writeText.mockRejectedValueOnce(new Error('denied'))
            button.click()
            await vi.advanceTimersByTimeAsync(0)
            expect(icon()).toBe('fa fa-copy')
            expect(status()).toBe('Oops')
            expect(errorMessages()).toEqual([['Oops']])
        })

        it('fails when both text and target are specified', async () => {
            render(
                '<button data-copy-text="x" data-copy-target="t"></button><p id="t">y</p>'
            ).click()
            await flush()
            expect(writeText).not.toHaveBeenCalled()
            expect(onError).toHaveBeenCalledTimes(1)
        })

        it('fails when the target does not exist', async () => {
            render('<button data-copy-target="missing"></button>').click()
            await flush()
            expect(onError).toHaveBeenCalledTimes(1)
        })

        it('fails when the target id is empty', async () => {
            render('<button data-copy-target=""></button>').click()
            await flush()
            expect(onError).toHaveBeenCalledTimes(1)
        })
    })

    describe('getText', () => {
        it.each([
            ['input', '<input id="t" value="from input">', 'from input'],
            ['textarea', '<textarea id="t">from textarea</textarea>', 'from textarea'],
            ['element', '<p id="t">from element</p>', 'from element']
        ])('copies the value of a %s target', async (_, html, expected) => {
            render(`<button data-copy-target="t"></button>${html}`).click()
            await flush()
            expect(writeText).toHaveBeenCalledWith(expected)
        })

        it('copies an empty string when textContent is null', async () => {
            const button = render('<button data-copy-target="t"></button><p id="t"></p>')
            Object.defineProperty(document.getElementById('t')!, 'textContent', { get: () => null })
            button.click()
            await flush()
            expect(writeText).toHaveBeenCalledWith('')
        })
    })
})
