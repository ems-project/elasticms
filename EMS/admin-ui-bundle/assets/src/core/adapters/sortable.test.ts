import Sortable from 'sortablejs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter from './sortable'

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
