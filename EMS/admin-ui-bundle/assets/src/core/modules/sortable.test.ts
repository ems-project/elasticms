import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter from '../adapters/sortable.ts'
import Sortable from './sortable.ts'

vi.mock('../adapters/sortable.ts', () => ({ default: vi.fn() }))

const sortedIds = (): string[] =>
    vi.mocked(SortableAdapter).mock.calls.map(([element]) => element.id)

describe('Sortable', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(SortableAdapter).mockClear()
    })

    it('makes every ul.sortable and ol.sortable inside the document sortable', () => {
        document.body.innerHTML = `
            <ul class="sortable" id="a"><li>1</li></ul>
            <div><ul class="sortable" id="b"><li>1</li></ul></div>
            <ul id="c"><li>1</li></ul>
            <ol class="sortable" id="d"><li>1</li></ol>
            <div class="sortable" id="e"></div>
            <ol class="sortable-tree" id="f"><li>1</li></ol>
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
})
