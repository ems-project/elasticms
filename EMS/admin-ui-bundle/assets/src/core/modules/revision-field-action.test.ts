import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent } from '../helpers/events.ts'
import RevisionFieldAction from './revision-field-action.ts'

vi.mock('../helpers/events.ts', () => ({ dispatchChangeEvent: vi.fn() }))

class EventSourceMock {
    public static instances: EventSourceMock[] = []
    public onmessage: ((event: MessageEvent<string>) => void) | null = null
    public onerror: ((event: Event) => void) | null = null

    constructor(
        public url: URL,
        public options: EventSourceInit
    ) {
        EventSourceMock.instances.push(this)
    }

    public emit(data: unknown): void {
        this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }))
    }
}

const jsonResponse = (body: unknown, status = 200): Response =>
    ({
        ok: status >= 200 && status < 300,
        status,
        json: async () => body
    }) as Response

const flushPromises = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

const fetchMock = vi.fn()

const editor = () => ({ setReadOnly: vi.fn(), setData: vi.fn() })

describe('RevisionFieldAction', () => {
    const markup = (revisionId = '42'): string => `
        <form name="revision" data-revision-id="${revisionId}">
            <input id="revision_data_title" name="revision[data][title]">
            <textarea id="revision_data_body" name="revision[data][body]"></textarea>
            <select id="revision_data_type" name="revision[data][type]">
                <option value="a">A</option>
                <option value="b">B</option>
            </select>
            <button class="field-action" data-field-id="7" data-revision-id="42">Run</button>
        </form>
    `

    const field = <T extends HTMLElement>(name: string): T =>
        document.querySelector<T>(`[name="revision[data][${name}]"]`)!

    const button = (): HTMLButtonElement => document.querySelector('.field-action')!

    const mockFetch = (actionResponse: Response = jsonResponse({})): void => {
        fetchMock.mockImplementation(async (url: string) =>
            url === '/mercure/token'
                ? jsonResponse({ url: 'https://hub.test/.well-known/mercure', topics: ['a', 'b'] })
                : actionResponse
        )
    }

    beforeEach(() => {
        EventSourceMock.instances = []
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('EventSource', EventSourceMock)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        mockFetch()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        vi.mocked(dispatchChangeEvent).mockClear()
        fetchMock.mockReset()
        document.body.innerHTML = ''
    })

    it('does nothing without a revision form, revision id or buttons', async () => {
        const module = new RevisionFieldAction()
        module.load(document)

        document.body.innerHTML =
            '<form name="revision"><button class="field-action"></button></form>'
        module.load(document)

        document.body.innerHTML = '<form name="revision" data-revision-id="42"></form>'
        module.load(document)
        await flushPromises()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('subscribes to mercure once with all topics', async () => {
        document.body.innerHTML = markup()
        const module = new RevisionFieldAction()

        module.load(document)
        module.load(document)
        document.body.insertAdjacentHTML('beforeend', '<button class="field-action"></button>')
        module.load(document)
        await flushPromises()

        expect(EventSourceMock.instances).toHaveLength(1)
        const [source] = EventSourceMock.instances
        expect(source.url.searchParams.getAll('match')).toEqual(['a', 'b'])
        expect(source.options).toEqual({ withCredentials: true })
    })

    it('retries the subscription after a failure', async () => {
        document.body.innerHTML = markup()
        fetchMock.mockRejectedValueOnce(new Error('offline'))
        const module = new RevisionFieldAction()

        module.load(document)
        await flushPromises()
        document.body.insertAdjacentHTML('beforeend', '<button class="field-action"></button>')
        module.load(document)
        await flushPromises()

        expect(console.error).toHaveBeenCalledWith(
            'Failed to subscribe to Mercure:',
            expect.any(Error)
        )
        expect(EventSourceMock.instances).toHaveLength(1)
    })

    it('applies mercure responses for the current revision only', async () => {
        document.body.innerHTML = markup()
        new RevisionFieldAction().load(document)
        await flushPromises()
        const title = field<HTMLInputElement>('title')
        const body = field<HTMLTextAreaElement>('body')
        const type = field<HTMLSelectElement>('type')
        title.disabled = true
        body.disabled = true
        type.disabled = true
        const [source] = EventSourceMock.instances

        source.emit({ revisionId: '1', response: { '[title]': 'Other' } })
        expect(title.value).toBe('')
        expect(dispatchChangeEvent).not.toHaveBeenCalled()

        source.emit({
            revisionId: '42',
            response: { '[title]': 'Title', '[body]': 'Body', '[type]': 'b', '[missing]': 'x' }
        })

        expect(title.value).toBe('Title')
        expect(title.disabled).toBe(false)
        expect(body.value).toBe('Body')
        expect(body.disabled).toBe(false)
        expect(type.value).toBe('b')
        expect(type.disabled).toBe(false)
        expect(vi.mocked(dispatchChangeEvent).mock.calls).toEqual([[title], [body], [type]])
    })

    it('updates ckeditor instances from mercure responses', async () => {
        document.body.innerHTML = markup()
        const bodyEditor = editor()
        vi.stubGlobal('CKEDITOR', { instances: { revision_data_body: bodyEditor } })
        new RevisionFieldAction().load(document)
        await flushPromises()

        EventSourceMock.instances[0].emit({ revisionId: '42', response: { '[body]': '<p>Hi</p>' } })

        expect(bodyEditor.setReadOnly).toHaveBeenCalledWith(false)
        expect(bodyEditor.setData).toHaveBeenCalledWith('<p>Hi</p>')
        expect(field<HTMLTextAreaElement>('body').value).toBe('')
        expect(dispatchChangeEvent).toHaveBeenCalledWith(field('body'))
    })

    it('logs mercure errors', async () => {
        document.body.innerHTML = markup()
        new RevisionFieldAction().load(document)
        await flushPromises()
        const error = new Event('error')

        EventSourceMock.instances[0].onerror?.(error)

        expect(console.error).toHaveBeenCalledWith('EventSource failed:', error)
    })

    it('runs the field action and disables output fields', async () => {
        document.body.innerHTML = markup()
        const bodyEditor = editor()
        vi.stubGlobal('CKEDITOR', { instances: { revision_data_body: bodyEditor } })
        mockFetch(jsonResponse({ outputFields: ['[title]', '[body]', '[missing]'] }))
        new RevisionFieldAction().load(document)
        const event = new MouseEvent('click', { cancelable: true })

        button().dispatchEvent(event)
        await flushPromises()

        expect(event.defaultPrevented).toBe(true)
        expect(fetchMock).toHaveBeenCalledWith('/action/revision/42/field/7')
        expect(field<HTMLInputElement>('title').disabled).toBe(true)
        expect(bodyEditor.setReadOnly).toHaveBeenCalledWith(true)
        expect(field<HTMLTextAreaElement>('body').disabled).toBe(false)
    })

    it('handles action responses without output fields', async () => {
        document.body.innerHTML = markup()
        new RevisionFieldAction().load(document)

        button().click()
        await flushPromises()

        expect(field<HTMLInputElement>('title').disabled).toBe(false)
    })

    it('ignores buttons without field or revision id', async () => {
        document.body.innerHTML = markup()
        delete button().dataset.fieldId
        new RevisionFieldAction().load(document)
        await flushPromises()
        fetchMock.mockClear()

        button().click()
        await flushPromises()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('logs failed actions', async () => {
        document.body.innerHTML = markup()
        mockFetch(jsonResponse({}, 500))
        new RevisionFieldAction().load(document)

        button().click()
        await flushPromises()

        expect(console.error).toHaveBeenCalledWith('Failed to send action:', expect.any(Error))
        expect(field<HTMLInputElement>('title').disabled).toBe(false)
    })
})
