import Sortable from 'sortablejs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableWidget from './sortable'

describe('SortableWidget', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('creates a Sortable with the default options', () => {
        document.body.innerHTML = '<ul id="list"><li>1</li></ul>'
        const list = document.getElementById('list')!

        const widget = new SortableWidget(list)

        expect(widget.sortable).toBe(Sortable.get(list))
        expect(widget.sortable.option('animation')).toBe(150)
        expect(widget.sortable.option('forceFallback')).toBe(true)
        expect(widget.sortable.option('ghostClass')).toBe('sortable-placeholder')
        expect(widget.sortable.option('chosenClass')).toBe('sortable-chosen')
        expect(widget.sortable.option('dragClass')).toBe('sortable-drag')
    })

    it('lets options override the defaults', () => {
        document.body.innerHTML = '<ul id="list"></ul>'
        const onEnd = vi.fn()

        const widget = new SortableWidget(document.getElementById('list')!, {
            animation: 0,
            draggable: '[data-item]',
            onEnd
        })

        expect(widget.sortable.option('animation')).toBe(0)
        expect(widget.sortable.option('draggable')).toBe('[data-item]')
        expect(widget.sortable.option('onEnd')).toBe(onEnd)
        expect(widget.sortable.option('forceFallback')).toBe(true)
    })

    it('reuses an existing Sortable instance', () => {
        document.body.innerHTML = '<ul id="list"></ul>'
        const list = document.getElementById('list')!
        const create = vi.spyOn(Sortable, 'create')

        const first = new SortableWidget(list)
        const second = new SortableWidget(list, { animation: 0 })

        expect(create).toHaveBeenCalledTimes(1)
        expect(second.sortable).toBe(first.sortable)
        expect(second.sortable.option('animation')).toBe(150)
    })
})
