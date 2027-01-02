import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NestedSortableOptions } from '../adapters/sortable.ts'
import { createCollapse } from '../adapters/bootstrap.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'
import RevisionJsonMenu from './revision-json-menu.ts'

vi.spyOn(crypto, 'randomUUID').mockReturnValue(
    'new-uuid' as `${string}-${string}-${string}-${string}-${string}`
)
vi.mock('../helpers/events.ts', () => ({ dispatchChangeEvent: vi.fn() }))
vi.mock('../adapters/bootstrap.ts', () => ({ createCollapse: vi.fn() }))

const sortableOptions = vi.hoisted((): NestedSortableOptions[] => [])
vi.mock('../adapters/sortable.ts', async (importOriginal) => {
    const original = await importOriginal<typeof import('../adapters/sortable.ts')>()
    class NestedSortableAdapter extends original.NestedSortableAdapter {
        constructor(root: HTMLElement, options: NestedSortableOptions = {}) {
            super(root, options)
            sortableOptions.push(options)
        }
    }
    return { ...original, NestedSortableAdapter }
})

const collapse = { show: vi.fn(), hide: vi.fn(), toggle: vi.fn() }

const node = (id: string, label: string, children = ''): string => `
    <li id="${id}" data-id="${id}" data-type="node" data-label="${label}" data-content-type="node" class="collapsible-container nestedSortable">
        <div class="nestedSortable">
            <button type="button" aria-expanded="true" class="button-collapse"></button>
            <input type="text" class="itemLabel" value="${label}">
            <a class="json_menu_sortable_add_item_button" data-label="" data-content-type="page" data-icon="fa fa-file">add</a>
            <a class="json_menu_sortable_remove_button">remove</a>
        </div>
        <ol data-parent-id="${id}">${children}</ol>
    </li>`

const prototypeItem = `<li id="%uuid%" data-type="item" data-label="%label%" data-content-type="%contentType%" class="nestedSortable"><div class="nestedSortable"><i class="%icon%"></i><input type="text" class="itemLabel" value="%label%"></div></li>`

const render = (items: string): void => {
    document.body.innerHTML = `
        <form>
            <div class="json_menu_editor_fieldtype">
                <input type="hidden" id="value">
                <div class="json_menu_editor_fieldtype_widget" data-prototype-item="${prototypeItem.replace(/"/g, '&quot;')}">
                    <button class="button-collapse-all" aria-expanded="true"></button>
                    <a class="json_menu_sortable_add_item_button" id="root-add" data-label="" data-content-type="page" data-icon="&quot;&gt;x">add</a>
                    <ol class="json_menu_sortable">${items}</ol>
                </div>
            </div>
        </form>`
}

const value = (): unknown =>
    JSON.parse((document.getElementById('value') as HTMLInputElement).value)

const click = (element: Element | null): void => {
    element!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

describe('RevisionJsonMenu', () => {
    beforeEach(() => {
        vi.mocked(createCollapse).mockReturnValue(collapse)
        render(node('a', 'A', node('b', 'B')))
        new RevisionJsonMenu().load(document)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(dispatchChangeEvent).mockClear()
        vi.mocked(createCollapse).mockClear()
        collapse.show.mockClear()
        collapse.hide.mockClear()
    })

    it('hides collapse buttons of nodes without children', () => {
        const [a, b] = document.querySelectorAll<HTMLElement>('.button-collapse')
        expect(a.style.display).toBe('')
        expect(b.style.display).toBe('none')
    })

    it('serializes the hierarchy when a label changes', () => {
        const input = document.querySelector<HTMLInputElement>('#b .itemLabel')!
        const change = vi.fn()
        document.getElementById('value')!.addEventListener('change', change)

        input.value = 'Bee'
        input.dispatchEvent(new Event('input', { bubbles: true }))

        expect(value()).toEqual([
            {
                id: 'a',
                label: 'A',
                contentType: 'node',
                type: 'node',
                children: [{ id: 'b', label: 'Bee', contentType: 'node', type: 'node' }]
            }
        ])
        expect(change).toHaveBeenCalledTimes(1)
        expect(dispatchChangeEvent).toHaveBeenCalledWith(document.getElementById('value'))
    })

    it('adds an item from the prototype inside the clicked node', () => {
        click(document.querySelector('#b .json_menu_sortable_add_item_button'))

        const item = document.getElementById('new-uuid')!
        expect(item.parentElement!.dataset.parentId).toBe('b')
        expect(item.querySelector('i')!.className).toBe('fa fa-file')
        expect(document.activeElement).toBe(item.querySelector('input'))
        expect(value()).toEqual([
            expect.objectContaining({
                id: 'a',
                children: [
                    expect.objectContaining({
                        id: 'b',
                        children: [{ id: 'new-uuid', label: '', contentType: 'page', type: 'item' }]
                    })
                ]
            })
        ])
    })

    it('adds root items and escapes the replaced values', () => {
        click(document.getElementById('root-add'))

        const item = document.getElementById('new-uuid')!
        expect(item.parentElement!.classList.contains('json_menu_sortable')).toBe(true)
        expect(item.querySelector('i')!.className).toBe('">x')
    })

    it('removes an item', () => {
        click(document.querySelector('#b .json_menu_sortable_remove_button'))

        expect(document.getElementById('b')).toBeNull()
        expect(value()).toEqual([{ id: 'a', label: 'A', contentType: 'node', type: 'node' }])
    })

    it('toggles a node and all nodes', () => {
        const button = document.querySelector<HTMLElement>('#a .button-collapse')!
        const list = document.querySelector<HTMLElement>('#a > ol')!

        expect(list.classList.contains('collapse')).toBe(true)
        expect(list.classList.contains('show')).toBe(true)

        click(button)
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(createCollapse).toHaveBeenCalledWith(list)
        expect(collapse.hide).toHaveBeenCalledTimes(1)

        click(document.querySelector('.button-collapse-all'))
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(collapse.hide).toHaveBeenCalledTimes(3)
        click(document.querySelector('.button-collapse-all'))
        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(collapse.show).toHaveBeenCalledTimes(2)
    })

    it('toggles a node without child list and ignores buttons outside nodes', () => {
        const leaf = document.createElement('li')
        leaf.className = 'nestedSortable'
        leaf.innerHTML = '<div><button class="button-collapse" aria-expanded="true"></button></div>'
        document.querySelector('.json_menu_sortable')!.append(leaf)
        const outside = document.createElement('button')
        outside.className = 'button-collapse'
        document.querySelector('.json_menu_editor_fieldtype_widget')!.prepend(outside)

        click(leaf.querySelector('.button-collapse'))
        click(outside)

        expect(leaf.querySelector('.button-collapse')!.getAttribute('aria-expanded')).toBe('false')
        expect(outside.hasAttribute('aria-expanded')).toBe(false)
        expect(createCollapse).not.toHaveBeenCalled()
    })

    it('ignores clicks and inputs that do not target menu controls', () => {
        const widget = document.querySelector('.json_menu_editor_fieldtype_widget')!
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        widget.dispatchEvent(event)

        const other = document.createElement('input')
        widget.append(other)
        other.dispatchEvent(new Event('input', { bubbles: true }))

        const orphan = document.createElement('input')
        orphan.className = 'itemLabel'
        widget.append(orphan)
        orphan.dispatchEvent(new Event('input', { bubbles: true }))

        expect(event.defaultPrevented).toBe(false)
        expect(dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('ignores add node buttons when no node prototype is defined', () => {
        const button = document.createElement('a')
        button.className = 'json_menu_sortable_add_node_button'
        document.querySelector('.json_menu_editor_fieldtype_widget')!.append(button)

        click(button)

        expect(document.getElementById('new-uuid')).toBeNull()
        expect(dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('creates a child list when adding an item to a leaf', () => {
        const leaf = document.createElement('li')
        leaf.id = 'leaf'
        leaf.className = 'nestedSortable'
        leaf.innerHTML =
            '<div class="nestedSortable"><a class="json_menu_sortable_add_item_button">add</a></div>'
        document.querySelector('.json_menu_sortable')!.append(leaf)
        const button = leaf.querySelector<HTMLElement>('a')!
        Object.defineProperty(button, 'dataset', { value: { label: undefined } })

        click(button)

        const list = leaf.querySelector<HTMLElement>(':scope > ol')!
        expect(list.dataset.parentId).toBe('leaf')
        expect(list.className).toBe('json-menu-list collapse show')
        expect(list.querySelector('#new-uuid')).not.toBeNull()
        expect(value()).toEqual([
            expect.objectContaining({ id: 'a' }),
            {
                id: 'leaf',
                label: '',
                contentType: '',
                type: '',
                children: [
                    { id: 'new-uuid', label: '', contentType: '%contentType%', type: 'item' }
                ]
            }
        ])
    })

    it('serializes the hierarchy after sorting', () => {
        sortableOptions.at(-1)!.onEnd!(
            {} as Parameters<NonNullable<NestedSortableOptions['onEnd']>>[0]
        )

        expect(dispatchChangeEvent).toHaveBeenCalledTimes(1)
    })

    it('does not serialize menus without input', () => {
        document.body.innerHTML = `
            <div class="json_menu_editor_fieldtype">
                <div class="json_menu_editor_fieldtype_widget">
                    <ol class="json_menu_sortable"><li class="nestedSortable"><a class="json_menu_sortable_remove_button">remove</a></li></ol>
                </div>
            </div>`
        new RevisionJsonMenu().load(document)

        click(document.querySelector('.json_menu_sortable_remove_button'))

        expect(document.querySelector('li')).toBeNull()
        expect(dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('initializes a menu only once', () => {
        new RevisionJsonMenu().load(document)
        click(document.querySelector('#b .json_menu_sortable_remove_button'))

        expect(dispatchChangeEvent).toHaveBeenCalledTimes(1)
    })
})
