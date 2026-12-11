import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StatusRefresh from './status-refresh.ts'

const REFRESH_INTERVAL = 180000
const STATUS_URL = '/status'

const fetchMock = vi.fn()

const jsonResponse = (body: unknown, status = 200): Response =>
    ({
        ok: status >= 200 && status < 300,
        status,
        json: async () => body
    }) as Response

const flushPromises = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

const tick = async (): Promise<void> => {
    vi.advanceTimersByTime(REFRESH_INTERVAL)
    await flushPromises()
}

const setVisibility = (state: DocumentVisibilityState): void => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

const statusLink = (): HTMLElement => document.getElementById('status-overview')!
const statusDot = (): Element => statusLink().querySelector('[data-status-dot]')!
const statusLabel = (): Element => statusLink().querySelector('[data-status-label]')!

describe('StatusRefresh', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setInterval'] })
        vi.stubGlobal('fetch', fetchMock)
        setVisibility('visible')
        document.body.dataset.statusUrl = STATUS_URL
        document.body.innerHTML = `
            <a id="status-overview" title="Green"
               data-title-green="Green" data-title-yellow="Yellow" data-title-red="Red">
                <span class="navbar-status-dot bg-success" data-status-dot
                      data-class-green="bg-success" data-class-yellow="bg-warning"
                      data-class-red="bg-danger" data-class-unknown="bg-secondary"></span>
                <span data-status-label>Green</span>
            </a>
        `
    })

    afterEach(() => {
        vi.clearAllTimers()
        vi.useRealTimers()
        vi.unstubAllGlobals()
        fetchMock.mockReset()
        Reflect.deleteProperty(document, 'visibilityState')
        delete document.body.dataset.statusUrl
        document.body.innerHTML = ''
    })

    it('ignores targets that are not a document', async () => {
        new StatusRefresh().load(document.body)

        await tick()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('does nothing without a status url', async () => {
        delete document.body.dataset.statusUrl
        new StatusRefresh().load(document)

        await tick()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('does not fetch before the first interval', async () => {
        new StatusRefresh().load(document)

        vi.advanceTimersByTime(REFRESH_INTERVAL - 1)
        await flushPromises()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('initializes only once', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ status: 'green', title: 'Green' }))
        const module = new StatusRefresh()

        module.load(document)
        module.load(document)
        await tick()

        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('uses the translated title for a known status', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ status: 'yellow', title: 'Yellow: degraded' }))
        new StatusRefresh().load(document)

        await tick()

        expect(fetchMock).toHaveBeenCalledWith(STATUS_URL, {
            headers: { Accept: 'application/json' }
        })
        expect(statusDot().className).toBe('navbar-status-dot bg-warning')
        expect(statusLabel().textContent).toBe('Yellow')
        expect(statusLink().getAttribute('title')).toBe('Yellow')
    })

    it('falls back to the response title and unknown class for an unknown status', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ status: 'blue', title: '<b>Blue</b>' }))
        new StatusRefresh().load(document)

        await tick()

        expect(statusDot().className).toBe('navbar-status-dot bg-secondary')
        expect(statusLabel().textContent).toBe('<b>Blue</b>')
        expect(statusLink().querySelector('b')).toBeNull()
    })

    it('refreshes on every interval', async () => {
        fetchMock
            .mockResolvedValueOnce(jsonResponse({ status: 'yellow', title: 'Yellow' }))
            .mockResolvedValueOnce(jsonResponse({ status: 'green', title: 'Green' }))
        new StatusRefresh().load(document)

        await tick()
        expect(statusDot().className).toBe('navbar-status-dot bg-warning')

        await tick()

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(statusDot().className).toBe('navbar-status-dot bg-success')
        expect(statusLabel().textContent).toBe('Green')
    })

    it('shows the http status on an error response', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 500))
        new StatusRefresh().load(document)

        await tick()

        expect(statusDot().className).toBe('navbar-status-dot bg-danger')
        expect(statusLabel().textContent).toBe('Error 500')
        expect(statusLink().getAttribute('title')).toBe('Error 500')
    })

    it('shows error 0 when the request fails', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
        new StatusRefresh().load(document)

        await tick()

        expect(statusDot().className).toBe('navbar-status-dot bg-danger')
        expect(statusLink().getAttribute('title')).toBe('Error 0')
    })

    it('shows error 0 when the response is not valid json', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => {
                throw new SyntaxError('Unexpected token')
            }
        } as unknown as Response)
        new StatusRefresh().load(document)

        await tick()

        expect(statusDot().className).toBe('navbar-status-dot bg-danger')
        expect(statusLink().getAttribute('title')).toBe('Error 0')
    })

    it('keeps the dot untouched when no class mapping is present', async () => {
        statusDot().outerHTML = '<span class="navbar-status-dot bg-success" data-status-dot></span>'
        fetchMock.mockResolvedValue(jsonResponse({ status: 'yellow', title: 'Yellow' }))
        new StatusRefresh().load(document)

        await tick()

        expect(statusDot().className).toBe('navbar-status-dot bg-success')
        expect(statusLabel().textContent).toBe('Yellow')
    })

    it('skips the request when the status link is missing', async () => {
        document.body.innerHTML = ''
        new StatusRefresh().load(document)

        await tick()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('skips the request when the page is hidden', async () => {
        setVisibility('hidden')
        new StatusRefresh().load(document)

        await tick()

        expect(fetchMock).not.toHaveBeenCalled()

        setVisibility('visible')
        fetchMock.mockResolvedValue(jsonResponse({ status: 'green', title: 'Green' }))
        await tick()

        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('only updates the title when dot and label are missing', async () => {
        document.body.innerHTML = '<a id="status-overview" title="Green" data-title-red="Red"></a>'
        fetchMock.mockResolvedValue(jsonResponse({ status: 'red', title: 'Red: broken' }))
        new StatusRefresh().load(document)

        await tick()

        expect(statusLink().getAttribute('title')).toBe('Red')
        expect(statusLink().childElementCount).toBe(0)
    })
})
