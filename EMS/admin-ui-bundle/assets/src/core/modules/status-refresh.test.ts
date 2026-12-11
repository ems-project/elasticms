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

describe('StatusRefresh', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setInterval'] })
        vi.stubGlobal('fetch', fetchMock)
        setVisibility('visible')
        document.body.dataset.statusUrl = STATUS_URL
        document.body.innerHTML = '<a id="status-overview"></a>'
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
        fetchMock.mockResolvedValue(jsonResponse({ body: '', title: '' }))
        new StatusRefresh().load(document)

        vi.advanceTimersByTime(REFRESH_INTERVAL - 1)
        await flushPromises()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('initializes only once', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ body: '', title: '' }))
        const module = new StatusRefresh()

        module.load(document)
        module.load(document)
        await tick()

        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('updates the status link with the response', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ body: '<span>OK</span>', title: 'All good' }))
        new StatusRefresh().load(document)

        await tick()

        expect(fetchMock).toHaveBeenCalledWith(STATUS_URL, {
            headers: { Accept: 'application/json' }
        })
        expect(statusLink().innerHTML).toBe('<span>OK</span>')
        expect(statusLink().getAttribute('title')).toBe('All good')
    })

    it('refreshes on every interval', async () => {
        fetchMock
            .mockResolvedValueOnce(jsonResponse({ body: 'first', title: 'First' }))
            .mockResolvedValueOnce(jsonResponse({ body: 'second', title: 'Second' }))
        new StatusRefresh().load(document)

        await tick()
        await tick()

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(statusLink().textContent).toBe('second')
    })

    it('shows the http status on an error response', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 500))
        new StatusRefresh().load(document)

        await tick()

        expect(statusLink().getAttribute('title')).toBe('Error 500')
        expect(statusLink().querySelector('.visually-hidden')?.textContent).toBe('Error 500')
        expect(statusLink().querySelector('i.text-red')).not.toBeNull()
    })

    it('shows error 0 when the request fails', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
        new StatusRefresh().load(document)

        await tick()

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

        expect(statusLink().getAttribute('title')).toBe('Error 0')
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
        fetchMock.mockResolvedValue(jsonResponse({ body: 'back', title: 'Back' }))
        await tick()

        expect(fetchMock).toHaveBeenCalledOnce()
    })
})
