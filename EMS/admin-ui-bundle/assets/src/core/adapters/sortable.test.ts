import Sortable from 'sortablejs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter, { NestedSortableAdapter } from './sortable.ts'

describe('SortableAdapter', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('creates a Sortable with the default options', () => {
        document.body.innerHTML = '<ul id="list"><li>1</li></ul>'
        const list = document.getElementById('list')!

        const adapter = new SortableAdapter(list)

        expect(adapter.sortable).toBe(Sortable.get(list))
        expect(adapter.sortable.option('animation')).toBe(150)
        expect(adapter.sortable.option('forceFallback')).toBe(true)
        expect(adapter.sortable.option('ghostClass')).toBe('sortable-placeholder')
        expect(adapter.sortable.option('chosenClass')).toBe('sortable-chosen')
        expect(adapter.sortable.option('dragClass')).toBe('sortable-drag')
    })

    it('lets options override the defaults', () => {
        document.body.innerHTML = '<ul id="list"></ul>'
        const onEnd = vi.fn()

        const adapter = new SortableAdapter(document.getElementById('list')!, {
            animation: 0,
            draggable: '[data-item]',
            onEnd
        })

        expect(adapter.sortable.option('animation')).toBe(0)
        expect(adapter.sortable.option('draggable')).toBe('[data-item]')
        expect(adapter.sortable.option('onEnd')).toBe(onEnd)
        expect(adapter.sortable.option('forceFallback')).toBe(true)
    })

    it('reuses an existing Sortable instance', () => {
        document.body.innerHTML = '<ul id="list"></ul>'
        const list = document.getElementById('list')!
        const create = vi.spyOn(Sortable, 'create')

        const first = new SortableAdapter(list)
        const second = new SortableAdapter(list, { animation: 0 })

        expect(create).toHaveBeenCalledTimes(1)
        expect(second.sortable).toBe(first.sortable)
        expect(second.sortable.option('animation')).toBe(150)
    })
})

interface Node {
    id: string
    children?: Node[]
}

const toNode = (item: HTMLElement, children: Node[]): Node => ({
    id: item.id,
    ...(children.length > 0 ? { children } : {})
})

describe('NestedSortableAdapter', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('makes the root and every nested list sortable within one shared group', () => {
        document.body.innerHTML = `
            <ol id="root">
                <li id="a"><ol id="a-list"><li id="a1"></li></ol></li>
                <li id="b"></li>
            </ol>
        `
        const adapter = new NestedSortableAdapter(document.getElementById('root')!, {
            handle: '.handle'
        })

        const root = Sortable.get(adapter.root)!
        const nested = Sortable.get(document.getElementById('a-list')!)!
        expect(root.option('handle')).toBe('.handle')
        expect(root.option('fallbackOnBody')).toBe(true)
        expect((nested.option('group') as { name: string }).name).toBe(
            (root.option('group') as { name: string }).name
        )
    })

    it('uses a distinct group per instance unless one is given', () => {
        document.body.innerHTML = '<ol id="one"></ol><ol id="two"></ol><ol id="three"></ol>'
        new NestedSortableAdapter(document.getElementById('one')!)
        new NestedSortableAdapter(document.getElementById('two')!)
        new NestedSortableAdapter(document.getElementById('three')!, { group: 'shared' })

        const group = (id: string) =>
            (Sortable.get(document.getElementById(id)!)!.option('group') as { name: string }).name
        expect(group('one')).not.toBe(group('two'))
        expect(group('three')).toBe('shared')
    })

    it('binds lists added after construction on refresh', () => {
        document.body.innerHTML = '<ol id="root"><li id="a"></li></ol>'
        const adapter = new NestedSortableAdapter(document.getElementById('root')!)
        const list = document.createElement('ol')
        document.getElementById('a')!.append(list)

        expect(Sortable.get(list)).toBeUndefined()
        adapter.refresh()
        expect(Sortable.get(list)).toBeDefined()
    })

    it('builds the hierarchy from the DOM, honouring the draggable selector', () => {
        document.body.innerHTML = `
            <ol id="root">
                <li id="a">
                    <ol>
                        <li id="a1"><ol></ol></li>
                        <li id="a2"></li>
                    </ol>
                </li>
                <span id="ignored"></span>
                <li id="b"></li>
            </ol>
        `
        const adapter = new NestedSortableAdapter(document.getElementById('root')!, {
            draggable: '>li'
        })

        expect(adapter.toHierarchy(toNode)).toEqual([
            { id: 'a', children: [{ id: 'a1' }, { id: 'a2' }] },
            { id: 'b' }
        ])
    })

    it('falls back to every child element when no draggable selector is usable', () => {
        document.body.innerHTML =
            '<ol id="one"><li id="a"></li><span id="b"></span></ol><ol id="two"><li id="c"></li></ol>'

        const withoutDraggable = new NestedSortableAdapter(document.getElementById('one')!)
        const withEmptyDraggable = new NestedSortableAdapter(document.getElementById('two')!, {
            draggable: '>'
        })

        expect(withoutDraggable.items().map((item) => item.id)).toEqual(['a', 'b'])
        expect(withEmptyDraggable.items().map((item) => item.id)).toEqual(['c'])
    })
})
