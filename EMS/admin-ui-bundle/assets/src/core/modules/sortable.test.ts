import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter from '../adapters/sortable'
import type { NestedSortableOptions } from '../adapters/sortable'
import Sortable from './sortable'

const treeRoots = vi.hoisted((): HTMLElement[] => [])
const treeOptions = vi.hoisted((): NestedSortableOptions[] => [])

vi.mock('../adapters/sortable', async (importOriginal) => {
    const original = await importOriginal<typeof import('../adapters/sortable')>()
    class NestedSortableAdapter extends original.NestedSortableAdapter {
        constructor(root: HTMLElement, options: NestedSortableOptions = {}) {
            super(root, options)
            treeRoots.push(root)
            treeOptions.push(options)
        }
    }
    return { ...original, default: vi.fn(), NestedSortableAdapter }
})

const sortedIds = (): string[] =>
    vi.mocked(SortableAdapter).mock.calls.map(([element]) => element.id)

const submit = (form: HTMLFormElement): void => {
    form.dispatchEvent(new Event('submit', { cancelable: true }))
}

describe('Sortable', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(SortableAdapter).mockClear()
        treeRoots.length = 0
        treeOptions.length = 0
    })

    it('makes every ul.sortable and ol.sortable inside the document sortable', () => {
        document.body.innerHTML = `
            <ul class="sortable" id="a"><li>1</li></ul>
            <div><ul class="sortable" id="b"><li>1</li></ul></div>
            <ul id="c"><li>1</li></ul>
            <ol class="sortable" id="d"><li>1</li></ol>
            <div class="sortable" id="e"></div>
        `

        new Sortable().load(document)

        expect(sortedIds()).toEqual(['a', 'b', 'd'])
        expect(SortableAdapter).toHaveBeenCalledWith(document.getElementById('a'), {
            fallbackOnBody: true
        })
    })

    it('uses the handle from data-sortable-handle', () => {
        document.body.innerHTML = `<ol class="sortable" id="a" data-sortable-handle=".sortable-handle"></ol>`

        new Sortable().load(document)

        expect(SortableAdapter).toHaveBeenCalledWith(document.getElementById('a'), {
            fallbackOnBody: true,
            handle: '.sortable-handle'
        })
    })

    it('only searches inside the given HTMLElement', () => {
        document.body.innerHTML = `
            <div id="scope"><ul class="sortable" id="inside"></ul></div>
            <ul class="sortable" id="outside"></ul>
        `

        new Sortable().load(document.getElementById('scope')!)

        expect(sortedIds()).toEqual(['inside'])
    })

    it('makes every ol.sortable-tree a nested sortable', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" id="tree">
                <li data-id="1"><ol id="sub"></ol></li>
            </ol>
            <ol id="other"></ol>
        `

        new Sortable().load(document)

        expect(treeRoots.map((root) => root.id)).toEqual(['tree'])
        expect(SortableAdapter).not.toHaveBeenCalled()
    })

    it('writes the tree hierarchy into the reorder input on submit', () => {
        document.body.innerHTML = `
            <form>
                <ol class="sortable-tree">
                    <li data-id="1">
                        <div>one</div>
                        <ol data-parent-id="1">
                            <li data-id="3"><div>three</div></li>
                        </ol>
                    </li>
                    <li data-id="2"><div>two</div><ol data-parent-id="2"></ol></li>
                </ol>
                <input type="hidden" class="reorder-items">
            </form>
        `

        new Sortable().load(document)
        submit(document.querySelector('form')!)

        const input = document.querySelector<HTMLInputElement>('input.reorder-items')!
        expect(JSON.parse(input.value)).toEqual([
            { id: '1', children: [{ id: '3', children: [] }] },
            { id: '2', children: [] }
        ])
    })

    it('ignores a tree without a form or reorder input', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree"><li data-id="1"></li></ol>
            <form><ol class="sortable-tree"><li data-id="2"></li></ol></form>
        `

        expect(() => new Sortable().load(document)).not.toThrow()
        expect(() => submit(document.querySelector('form')!)).not.toThrow()
    })

    it('refuses a move that exceeds data-sortable-max-depth', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" data-sortable-max-depth="2">
                <li id="a"><ol id="a-list"><li id="a1"><ol></ol></li></ol></li>
                <li id="b"><ol id="b-list"></ol></li>
                <li id="c"></li>
            </ol>
        `
        new Sortable().load(document)
        const onMove = treeOptions[0].onMove as (event: {
            to: HTMLElement
            dragged: HTMLElement
        }) => boolean
        const byId = (id: string): HTMLElement => document.getElementById(id)!

        expect(onMove({ to: byId('b-list'), dragged: byId('c') })).toBe(true)
        expect(onMove({ to: byId('b-list'), dragged: byId('a') })).toBe(false)
        expect(onMove({ to: byId('a-list').querySelector('ol')!, dragged: byId('c') })).toBe(false)
    })

    it('refreshes the tree when an item is added to it', () => {
        document.body.innerHTML = `<ol class="sortable-tree" id="tree"></ol>`
        const module = new Sortable()
        module.load(document)

        const item = document.createElement('li')
        item.innerHTML = '<ol id="added"></ol>'
        document.getElementById('tree')!.append(item)
        module.load(item)

        expect(treeRoots).toHaveLength(1)
        expect(document.getElementById('added')!.classList).toContain('collapse')
    })

    it('collapses the children of an item', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree">
                <li id="a">
                    <div><button class="button-collapse" aria-expanded="true"></button></div>
                    <ol id="a-list"><li id="a1"><ol id="a1-list"></ol></li></ol>
                </li>
            </ol>
        `
        new Sortable().load(document)
        const button = document.querySelector<HTMLElement>('.button-collapse')!

        button.click()

        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(document.getElementById('a-list')!.classList).not.toContain('show')
        expect(document.getElementById('a1-list')!.classList).toContain('show')
    })
})
