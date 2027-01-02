import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChoicesAdapter from '../adapters/choices.ts'
import ViewHierarchical from './view-hierarchical.ts'

vi.mock('../adapters/choices.ts', () => ({ default: { get: vi.fn() } }))

const removeActiveItems = vi.fn()
const fetchMock = vi.fn()

const render = (attributes = 'data-content-type="page"', content?: string): HTMLElement => {
    document.body.innerHTML = `
        <div id="view" data-hierarchical-item-url="/views/1/item/__key__" ${attributes}>
            ${
                content ??
                `<ol id="root-list"><li id="page:1" data-id="page:1"></li></ol>
                <select id="reorganize_addItem_value"></select>`
            }
        </div>`
    return document.getElementById('view')!
}

const select = (): HTMLSelectElement =>
    document.getElementById('reorganize_addItem_value') as HTMLSelectElement

const pick = (value: string): void => {
    select().dispatchEvent(new CustomEvent('addItem', { detail: { value } }))
}

const respond = (body: string, status = 200): void => {
    fetchMock.mockResolvedValueOnce(new Response(body, { status }))
}

type Listener = (event: Event) => void

const cleanups: (() => void)[] = []

const listen = (type: string) => {
    const listener = vi.fn<Listener>()
    document.addEventListener(type, listener)
    cleanups.push(() => document.removeEventListener(type, listener))
    return listener
}

const rootIds = (): string[] =>
    Array.from(document.querySelectorAll<HTMLElement>('#root-list > li'), (li) => li.id)

describe('ViewHierarchical', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', fetchMock)
        vi.mocked(ChoicesAdapter.get).mockReturnValue({
            choices: { removeActiveItems }
        } as unknown as ChoicesAdapter)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        cleanups.splice(0).forEach((cleanup) => cleanup())
        fetchMock.mockReset()
        removeActiveItems.mockClear()
        vi.mocked(ChoicesAdapter.get).mockReset()
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('appends the fetched item to the tree and announces it', async () => {
        render()
        const domAdded = listen('ems:dom-added')
        respond('  <li id="page:2" data-id="page:2"></li><li id="file:3" data-id="file:3"></li>  ')

        new ViewHierarchical().load(document)
        pick('page:2')

        await vi.waitFor(() => expect(rootIds()).toEqual(['page:1', 'page:2', 'file:3']))
        expect(fetchMock).toHaveBeenCalledWith('/views/1/item/page%3A2')
        expect(
            domAdded.mock.calls.map(([event]) => (event as CustomEvent).detail.target.id)
        ).toEqual(['page:2', 'file:3'])
        expect(ChoicesAdapter.get).toHaveBeenCalledWith(select())
        expect(removeActiveItems).toHaveBeenCalledOnce()
    })

    it('warns instead of fetching when the item is already in the tree', () => {
        render()
        const warning = listen('ems:warning')

        new ViewHierarchical().load(document)
        pick('page:1')

        expect(fetchMock).not.toHaveBeenCalled()
        expect((warning.mock.calls[0][0] as CustomEvent).detail).toEqual([
            'This item is already present in this structure/menu'
        ])
        expect(removeActiveItems).toHaveBeenCalledOnce()
    })

    it('fetches items of another content type even when the id is already used', async () => {
        render('data-content-type="menu"')
        respond('<li id="page:1-copy"></li>')

        new ViewHierarchical().load(document)
        pick('page:1')

        await vi.waitFor(() => expect(rootIds()).toEqual(['page:1', 'page:1-copy']))
    })

    it('fetches the item when the view has no content type', async () => {
        render('')
        respond('<li id="page:9"></li>')

        new ViewHierarchical().load(document)
        pick('page:9')

        await vi.waitFor(() => expect(rootIds()).toEqual(['page:1', 'page:9']))
    })

    it('signals out of sync when the item request fails', async () => {
        render()
        const outOfSync = listen('ems:out-of-sync')
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        respond('Not found', 404)

        new ViewHierarchical().load(document)
        pick('page:2')

        await vi.waitFor(() => expect(outOfSync).toHaveBeenCalledOnce())
        expect(error).toHaveBeenCalledWith(
            'Error while adding hierarchical item :',
            new Error('Unexpected response status 404')
        )
        expect(rootIds()).toEqual(['page:1'])
    })

    it('signals out of sync when the network is down', async () => {
        render()
        const outOfSync = listen('ems:out-of-sync')
        vi.spyOn(console, 'error').mockImplementation(() => {})
        fetchMock.mockRejectedValueOnce(new Error('offline'))

        new ViewHierarchical().load(document)
        pick('page:2')

        await vi.waitFor(() => expect(outOfSync).toHaveBeenCalledOnce())
    })

    it('still adds the item when the select has no choices adapter', async () => {
        render()
        vi.mocked(ChoicesAdapter.get).mockReturnValue(undefined)
        respond('<li id="page:2"></li>')

        new ViewHierarchical().load(document)
        pick('page:2')

        await vi.waitFor(() => expect(rootIds()).toEqual(['page:1', 'page:2']))
        expect(removeActiveItems).not.toHaveBeenCalled()
    })

    it('binds a view only once', async () => {
        const view = render()
        respond('<li id="page:2"></li>')
        const module = new ViewHierarchical()

        module.load(document)
        module.load(view.parentElement!)
        pick('page:2')

        await vi.waitFor(() => expect(rootIds()).toEqual(['page:1', 'page:2']))
        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it.each([
        ['without a tree', '<select id="reorganize_addItem_value"></select>'],
        ['without an add item select', '<ol id="root-list"></ol>']
    ])('ignores a view %s', (_, content) => {
        render('data-content-type="page"', content)

        new ViewHierarchical().load(document)
        document
            .querySelector('select')
            ?.dispatchEvent(new CustomEvent('addItem', { detail: { value: 'page:2' } }))

        expect(fetchMock).not.toHaveBeenCalled()
        expect(ChoicesAdapter.get).not.toHaveBeenCalled()
    })
})
