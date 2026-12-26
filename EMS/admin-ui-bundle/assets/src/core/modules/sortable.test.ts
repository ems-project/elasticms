import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter from '../adapters/sortable'
import Sortable from './sortable'

const treeRoots = vi.hoisted((): HTMLElement[] => [])

vi.mock('../adapters/sortable', async (importOriginal) => {
    const original = await importOriginal<typeof import('../adapters/sortable')>()
    class NestedSortableAdapter extends original.NestedSortableAdapter {
        constructor(root: HTMLElement, options = {}) {
            super(root, options)
            treeRoots.push(root)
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
})
