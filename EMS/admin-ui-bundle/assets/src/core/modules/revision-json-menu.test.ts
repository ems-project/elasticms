import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent } from '../helpers/events'
import RevisionJsonMenu from './revision-json-menu'

vi.spyOn(crypto, 'randomUUID').mockReturnValue('new-uuid' as `${string}-${string}-${string}-${string}-${string}`)
vi.mock('../helpers/events', () => ({ dispatchChangeEvent: vi.fn() }))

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
        render(node('a', 'A', node('b', 'B')))
        new RevisionJsonMenu().load(document)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(dispatchChangeEvent).mockClear()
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

        click(button)
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(list.style.display).toBe('none')

        click(document.querySelector('.button-collapse-all'))
        expect(button.getAttribute('aria-expanded')).toBe('false')
        click(document.querySelector('.button-collapse-all'))
        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(list.style.display).toBe('')
    })

    it('initializes a menu only once', () => {
        new RevisionJsonMenu().load(document)
        click(document.querySelector('#b .json_menu_sortable_remove_button'))

        expect(dispatchChangeEvent).toHaveBeenCalledTimes(1)
    })
})
