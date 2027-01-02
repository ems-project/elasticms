import Sortable from 'sortablejs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import JsonMenuNested from './json-menu-nested.ts'

type ModalCallback = (json: Record<string, unknown>) => void

const ajaxModal = vi.hoisted(() => ({
    modal: new EventTarget(),
    load: vi.fn<(options: { url: string; size: string }, callback: ModalCallback) => void>(),
    close: vi.fn()
}))
vi.mock('../helpers/ajax-modal.ts', () => ({ default: ajaxModal }))

const component = (id: string, hash: string, extra = ''): string => `
    <div class="json-menu-nested-component" id="${id}" data-hash="${hash}" ${extra}>
        <div class="jmn-node-loading"></div>
        <div class="jmn-top"></div>
        <div class="jmn-header"></div>
        <div id="tree-${id}" class="jmn-tree jmn-node jmn-sortable" data-id="root-${id}" data-types='["page"]'></div>
        <div class="jmn-footer"></div>
    </div>`

const tree = `
    <div class="jmn-node" data-id="a" data-type="page">
        <button class="jmn-btn-collapse" aria-expanded="false"></button>
        <button class="jmn-btn-add" data-add="page"></button>
        <button class="jmn-btn-edit" data-modal-size="lg"></button>
        <button class="jmn-btn-view"></button>
        <button class="jmn-btn-delete"></button>
        <button class="jmn-btn-copy"></button>
        <button class="jmn-btn-paste"></button>
        <button class="jmn-btn-custom" data-jmn-modal-custom="custom"></button>
        <div id="children-a" class="jmn-children jmn-sortable" data-types='["page"]'>
            <div class="jmn-node" data-id="b" data-type="page"></div>
        </div>
    </div>`

let responses: Record<string, unknown>
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => ({
    json: async () => {
        const path = url.replace(/^\/component\/json-menu-nested\/[^/]+/, '')
        const response = responses[path] ?? {}
        return typeof response === 'function' ? response(init) : response
    }
}))

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))
const posted = (path: string): unknown[] =>
    fetchMock.mock.calls
        .filter(([url]) => url.endsWith(path))
        .map(([, init]) => (init?.body ? JSON.parse(init.body as string) : undefined))

const create = async (id = 'jmn', hash = 'hash', extra = ''): Promise<JsonMenuNested> => {
    document.body.insertAdjacentHTML('beforeend', component(id, hash, extra))
    const jmn = new JsonMenuNested(document.getElementById(id)!)
    window.jsonMenuNestedComponents[jmn.id] = jmn
    await flush()
    return jmn
}

const click = async (jmn: JsonMenuNested, selector: string): Promise<void> => {
    jmn.element.querySelector<HTMLElement>(selector)!.click()
    await flush()
}

const loadingDisplay = (jmn: JsonMenuNested): string =>
    jmn.element.querySelector<HTMLElement>('.jmn-node-loading')!.style.display

describe('JsonMenuNested', () => {
    beforeEach(() => {
        responses = { '/render': { tree, loadParentIds: [] } }
        window.jsonMenuNestedComponents = {}
        vi.stubGlobal('fetch', fetchMock)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        delete (window as Partial<Window>).jsonMenuNestedComponents
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        vi.clearAllMocks()
        vi.useRealTimers()
    })

    describe('load', () => {
        it('renders the tree and posts the render state', async () => {
            const jmn = await create('jmn', 'hash', 'data-active-item-id="a"')

            expect(fetchMock).toHaveBeenCalledWith('/component/json-menu-nested/hash/render', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    active_item_id: 'a',
                    copy_item_id: null,
                    load_parent_ids: [],
                    load_children_id: null
                })
            })
            expect(jmn.element.querySelector('[data-id="a"]')).not.toBeNull()
            expect(loadingDisplay(jmn)).toBe('none')
        })

        it('renders top, header and footer when given', async () => {
            responses['/render'] = { top: 'top', header: 'header', footer: 'footer' }
            const jmn = await create()

            expect(jmn.element.querySelector('.jmn-top')!.innerHTML).toBe('top')
            expect(jmn.element.querySelector('.jmn-header')!.innerHTML).toBe('header')
            expect(jmn.element.querySelector('.jmn-footer')!.innerHTML).toBe('footer')
            expect(jmn.element.querySelector('.jmn-tree')!.innerHTML).toBe('')
            expect(loadingDisplay(jmn)).toBe('flex')
        })

        it('ignores a tree without load parent ids', async () => {
            responses['/render'] = { tree }
            const jmn = await create()

            expect(jmn.element.querySelector('.jmn-tree')!.innerHTML).toBe('')
        })

        it('keeps loading when the load event is canceled', async () => {
            document.addEventListener('jmn-load', (event) => event.preventDefault(), {
                once: true
            })
            const jmn = await create()

            expect(loadingDisplay(jmn)).toBe('flex')
        })
    })

    describe('sortable', () => {
        it('makes every list sortable through the adapter', async () => {
            const onLoad = vi.fn()
            document.addEventListener('jmn-load', onLoad, { once: true })
            const jmn = await create()

            const lists = jmn.element.querySelectorAll<HTMLElement>('.jmn-sortable')
            expect(lists).toHaveLength(2)
            lists.forEach((list) => {
                const sortable = Sortable.get(list)!
                expect(sortable.option('group')).toMatchObject({ name: 'json-menu-nested' })
                expect(sortable.option('draggable')).toBe('.jmn-node')
                expect(sortable.option('handle')).toBe('.jmn-btn-move')
                expect(sortable.option('forceFallback')).toBe(true)
                expect(sortable.option('fallbackOnBody')).toBe(false)
                expect(sortable.option('ghostClass')).toBe('sortable-placeholder')
            })
            expect(Array.from(onLoad.mock.calls[0][0].detail.elements)).toEqual(Array.from(lists))
        })

        it('reuses the root and initializes new lists after a reload', async () => {
            const jmn = await create()
            const root = Sortable.get(jmn.element.querySelector<HTMLElement>('.jmn-tree')!)
            const sortableCreate = vi.spyOn(Sortable, 'create')

            jmn.load()
            await flush()

            expect(Sortable.get(jmn.element.querySelector<HTMLElement>('.jmn-tree')!)).toBe(root)
            expect(sortableCreate).toHaveBeenCalledTimes(1)
            expect(Sortable.get(document.getElementById('children-a')!)).toBeDefined()
        })

        it('forwards sortable move and end events', async () => {
            const jmn = await create()
            const onMove = vi.spyOn(jmn, '_onMove').mockReturnValue(true)
            const onMoveEnd = vi.spyOn(jmn, '_onMoveEnd').mockReturnValue()
            const sortable = Sortable.get(jmn.element.querySelector<HTMLElement>('.jmn-tree')!)!

            sortable.option('onMove')!({} as never, {} as never)
            sortable.option('onEnd')!({} as never)

            expect(onMove).toHaveBeenCalled()
            expect(onMoveEnd).toHaveBeenCalled()
        })
    })

    describe('move', () => {
        const nodes = (jmn: JsonMenuNested) => ({
            dragged: jmn.element.querySelector<HTMLElement>('[data-id="b"]')!,
            from: document.getElementById('children-a')!,
            to: jmn.element.querySelector<HTMLElement>('.jmn-tree')!
        })

        it('allows only moves to lists accepting the type', async () => {
            const jmn = await create()
            const { dragged, from, to } = nodes(jmn)
            const onMoveEvent = vi.fn()
            jmn.element.addEventListener('jmn-move', onMoveEvent)

            expect(jmn._onMove({ dragged, from, to })).toBe(true)
            expect(onMoveEvent.mock.calls[0][0].detail).toMatchObject({ allowed: true })

            dragged.dataset.type = 'link'
            expect(jmn._onMove({ dragged, from, to })).toBe(false)

            delete to.dataset.types
            expect(jmn._onMove({ dragged, from, to })).toBe(false)
        })

        it('blocks the move end once when the move event is canceled', async () => {
            const jmn = await create()
            const { dragged, from, to } = nodes(jmn)
            jmn.element.addEventListener('jmn-move', (event) => event.preventDefault(), {
                once: true
            })

            expect(jmn._onMove({ dragged, from, to })).toBe(false)

            fetchMock.mockClear()
            jmn._onMoveEnd({ item: dragged, from, to, newIndex: 0 })
            expect(fetchMock).not.toHaveBeenCalled()

            jmn._onMoveEnd({ item: dragged, from, to, newIndex: 0 })
            await flush()
            expect(posted('/item/b/move')).toEqual([
                { fromParentId: 'a', toParentId: 'root-jmn', position: 0 }
            ])
        })

        it('ignores items without id', async () => {
            const jmn = await create()
            const { from, to } = nodes(jmn)
            fetchMock.mockClear()

            jmn._onMoveEnd({ item: document.createElement('div'), from, to, newIndex: 0 })

            expect(fetchMock).not.toHaveBeenCalled()
        })

        it('moves an item to another component', async () => {
            const source = await create('source', 'source-hash')
            const target = await create('target', 'target-hash')
            responses['/item/b'] = { item: { id: 'b' } }
            responses['/item/root-target/add'] = { success: true }
            const sourceLoad = vi.spyOn(source, 'load')
            const targetLoad = vi.spyOn(target, 'load')

            source._onMoveEnd({
                item: source.element.querySelector<HTMLElement>('[data-id="b"]')!,
                from: source.element.querySelector<HTMLElement>('#children-a')!,
                to: target.element.querySelector<HTMLElement>('.jmn-tree')!,
                newIndex: 1
            })
            await flush()

            expect(fetchMock).toHaveBeenCalledWith(
                '/component/json-menu-nested/source-hash/item/b',
                expect.objectContaining({ method: 'GET' })
            )
            expect(posted('target-hash/item/root-target/add')).toEqual([
                { position: 1, add: { id: 'b' } }
            ])
            expect(posted('source-hash/item/b/delete')).toHaveLength(1)
            expect(targetLoad).toHaveBeenCalledWith({ activeItemId: 'b' })
            expect(sourceLoad).toHaveBeenCalled()
        })

        it.each([
            ['the item cannot be fetched', {}, {}],
            ['the item cannot be added', { item: { id: 'b' } }, { success: false }],
            ['the add response has no success', { item: { id: 'b' } }, {}]
        ])('keeps the source item when %s', async (_, item, add) => {
            const source = await create('source', 'source-hash')
            const target = await create('target', 'target-hash')
            responses['/item/b'] = item
            responses['/item/root-target/add'] = add

            source._onMoveEnd({
                item: source.element.querySelector<HTMLElement>('[data-id="b"]')!,
                from: source.element.querySelector<HTMLElement>('#children-a')!,
                to: target.element.querySelector<HTMLElement>('.jmn-tree')!,
                newIndex: 0
            })
            await flush()

            expect(posted('source-hash/item/b/delete')).toHaveLength(0)
        })
    })

    describe('buttons', () => {
        it('opens modals for add, edit, view and custom buttons', async () => {
            const jmn = await create()

            await click(jmn, '.jmn-btn-add')
            await click(jmn, '.jmn-btn-edit')
            await click(jmn, '.jmn-btn-view')
            await click(jmn, '.jmn-btn-custom')

            expect(ajaxModal.load.mock.calls.map(([options]) => options)).toEqual([
                { url: '/component/json-menu-nested/hash/item/a/modal-add/page', size: 'md' },
                { url: '/component/json-menu-nested/hash/item/a/modal-edit', size: 'lg' },
                { url: '/component/json-menu-nested/hash/item/a/modal-view', size: 'md' },
                { url: '/component/json-menu-nested/hash/item/a/modal-custom/custom', size: 'md' }
            ])
        })

        it('prevents buttons without type from submitting a parent form', async () => {
            const jmn = await create()
            const prevented: Record<string, boolean> = {}
            document.addEventListener('click', (event) => {
                const button = event.target as HTMLElement
                prevented[button.className] = event.defaultPrevented
            })
            jmn.element.querySelector('.jmn-btn-copy')!.setAttribute('type', 'button')

            await click(jmn, '.jmn-btn-collapse')
            await click(jmn, '.jmn-btn-copy')

            expect(prevented).toEqual({ 'jmn-btn-collapse': true, 'jmn-btn-copy': false })
        })

        it('uses the root id outside a node', async () => {
            const jmn = await create()
            jmn.element.querySelector('.jmn-top')!.innerHTML =
                '<button class="jmn-btn-add" data-add="page"></button>'

            await click(jmn, '.jmn-top .jmn-btn-add')

            expect(ajaxModal.load.mock.calls[0][0].url).toBe(
                '/component/json-menu-nested/hash/item/_root/modal-add/page'
            )
        })

        it('deletes an item and reloads', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')

            await click(jmn, '.jmn-btn-delete')

            expect(posted('/item/a/delete')).toEqual([{}])
            expect(load).toHaveBeenCalled()
        })

        it('does not reload when the delete event is canceled', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')
            jmn.element.addEventListener('jmn-delete', (event) => event.preventDefault())

            await click(jmn, '.jmn-btn-delete')

            expect(load).not.toHaveBeenCalled()
        })

        it('dispatches a copy event on success', async () => {
            const jmn = await create()
            const onCopy = vi.fn()
            document.addEventListener('jmn.copy', onCopy)

            await click(jmn, '.jmn-btn-copy')
            responses['/item/a/copy'] = { success: true, copyId: 'copy' }
            await click(jmn, '.jmn-btn-copy')

            document.removeEventListener('jmn.copy', onCopy)
            expect(onCopy).toHaveBeenCalledOnce()
            expect(onCopy.mock.calls[0][0].detail).toEqual({ copyId: 'copy', originalId: 'a' })
        })

        it('reloads with the pasted item on success', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')

            await click(jmn, '.jmn-btn-paste')
            expect(load).not.toHaveBeenCalled()

            responses['/item/a/paste'] = { success: true, pasteId: 'pasted' }
            await click(jmn, '.jmn-btn-paste')
            expect(load).toHaveBeenCalledWith({ activeItemId: 'pasted' })
        })

        it('reloads with the original item on copy', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')

            jmn.onCopy({ originalId: 'a' })

            expect(load).toHaveBeenCalledWith({ activeItemId: 'a' })
        })
    })

    describe('modal', () => {
        const openEdit = async (jmn: JsonMenuNested): Promise<ModalCallback> => {
            await click(jmn, '.jmn-btn-edit')
            return ajaxModal.load.mock.calls[0][1]
        }

        it('reloads with the saved item when the modal closes', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')
            const callback = await openEdit(jmn)

            callback({ success: true, load: 'a', item: { id: 'saved' } })
            expect(ajaxModal.close).toHaveBeenCalled()

            ajaxModal.modal.dispatchEvent(new Event('ajax-modal-close'))
            expect(load).toHaveBeenCalledWith({ activeItemId: 'saved' })
            expect(posted('/render').pop()).toMatchObject({ load_parent_ids: ['a'] })

            load.mockClear()
            ajaxModal.modal.dispatchEvent(new Event('ajax-modal-close'))
            expect(load).not.toHaveBeenCalled()
        })

        it('keeps the modal open on failure', async () => {
            const jmn = await create()
            const callback = await openEdit(jmn)

            callback({})
            callback({ success: false })

            expect(ajaxModal.close).not.toHaveBeenCalled()
        })

        it('closes without item or load', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')
            const callback = await openEdit(jmn)

            callback({ success: true, item: {} })
            ajaxModal.modal.dispatchEvent(new Event('ajax-modal-close'))

            expect(ajaxModal.close).toHaveBeenCalled()
            expect(load).toHaveBeenCalledWith({ activeItemId: null })
        })

        it('only closes add and edit modals', async () => {
            const jmn = await create()
            await click(jmn, '.jmn-btn-view')

            ajaxModal.load.mock.calls[0][1]({ success: true })

            expect(ajaxModal.close).not.toHaveBeenCalled()
        })

        it('stops reloading on close when the modal event is canceled', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')
            jmn.element.addEventListener('jmn-edit', (event) => event.preventDefault())
            const callback = await openEdit(jmn)

            callback({ success: false })
            ajaxModal.modal.dispatchEvent(new Event('ajax-modal-close'))

            expect(load).not.toHaveBeenCalled()
        })
    })

    describe('collapse', () => {
        const press = (button: HTMLElement, duration = 0): void => {
            button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
            vi.advanceTimersByTime(duration)
            button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
        }

        it('expands a node and collapses it with its children', async () => {
            const jmn = await create()
            const button = jmn.element.querySelector<HTMLElement>('.jmn-btn-collapse')!
            vi.useFakeTimers()

            press(button)
            expect(button.getAttribute('aria-expanded')).toBe('true')
            expect(posted('/render').pop()).toMatchObject({
                load_parent_ids: ['a'],
                load_children_id: null
            })

            press(button)
            expect(button.getAttribute('aria-expanded')).toBe('false')
            expect(jmn.element.querySelector('[data-id="b"]')).toBeNull()
            expect(posted('/render').pop()).toMatchObject({ load_parent_ids: [] })
        })

        it('keeps the loaded parents outside the collapsed node', async () => {
            responses['/render'] = {
                tree: tree.replace('aria-expanded="false"', 'aria-expanded="true"'),
                loadParentIds: ['a', 'b', 'x']
            }
            const jmn = await create()
            vi.useFakeTimers()

            press(jmn.element.querySelector<HTMLElement>('.jmn-btn-collapse')!)

            expect(posted('/render').pop()).toMatchObject({ load_parent_ids: ['x'] })
        })

        it('loads all children on a long press', async () => {
            const jmn = await create()
            vi.useFakeTimers()

            press(jmn.element.querySelector<HTMLElement>('.jmn-btn-collapse')!, 300)

            expect(posted('/render').pop()).toMatchObject({ load_children_id: 'a' })
        })

        it('collapses a button outside a node', async () => {
            const jmn = await create()
            jmn.element.querySelector('.jmn-top')!.innerHTML =
                '<button class="jmn-btn-collapse" aria-expanded="true"></button>'
            vi.useFakeTimers()

            press(jmn.element.querySelector<HTMLElement>('.jmn-top .jmn-btn-collapse')!)

            expect(jmn.element.querySelector('[data-id="b"]')).not.toBeNull()
            expect(posted('/render').pop()).toMatchObject({ load_parent_ids: [] })
        })

        it('ignores presses on other elements', async () => {
            const jmn = await create()
            const load = vi.spyOn(jmn, 'load')
            vi.useFakeTimers()

            press(jmn.element.querySelector<HTMLElement>('.jmn-btn-view')!)

            expect(load).not.toHaveBeenCalled()
        })
    })
})
