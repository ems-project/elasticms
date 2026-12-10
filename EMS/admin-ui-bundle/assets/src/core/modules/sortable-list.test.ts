import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableAdapter from '../adapters/sortable'
import SortableList from './sortable-list'

vi.mock('../adapters/sortable', () => ({ default: vi.fn() }))

const sortedIds = (): string[] =>
    vi.mocked(SortableAdapter).mock.calls.map(([element]) => element.id)

describe('SortableList', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(SortableAdapter).mockClear()
    })

    it('makes every ul.sortable inside the document sortable', () => {
        document.body.innerHTML = `
            <ul class="sortable" id="a"><li>1</li></ul>
            <div><ul class="sortable" id="b"><li>1</li></ul></div>
            <ul id="c"><li>1</li></ul>
            <ol class="sortable" id="d"><li>1</li></ol>
        `

        new SortableList().load(document)

        expect(sortedIds()).toEqual(['a', 'b'])
        expect(SortableAdapter).toHaveBeenCalledWith(document.getElementById('a'), {
            fallbackOnBody: true
        })
    })

    it('only searches inside the given HTMLElement', () => {
        document.body.innerHTML = `
            <div id="scope"><ul class="sortable" id="inside"></ul></div>
            <ul class="sortable" id="outside"></ul>
        `

        new SortableList().load(document.getElementById('scope')!)

        expect(sortedIds()).toEqual(['inside'])
    })
})
