import Sortable from 'sortablejs'
import { afterEach, describe, expect, it } from 'vitest'
import SortableList from './sortable-list'

describe('SortableList', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('makes every ul.sortable inside the document sortable', () => {
        document.body.innerHTML = `
            <ul class="sortable" id="a"><li>1</li></ul>
            <div><ul class="sortable" id="b"><li>1</li></ul></div>
            <ul id="c"><li>1</li></ul>
            <ol class="sortable" id="d"><li>1</li></ol>
        `

        new SortableList().load(document)

        expect(Sortable.get(document.getElementById('a')!)?.option('fallbackOnBody')).toBe(true)
        expect(Sortable.get(document.getElementById('b')!)).toBeInstanceOf(Sortable)
        expect(Sortable.get(document.getElementById('c')!)).toBeUndefined()
        expect(Sortable.get(document.getElementById('d')!)).toBeUndefined()
    })

    it('only searches inside the given HTMLElement', () => {
        document.body.innerHTML = `
            <div id="scope"><ul class="sortable" id="inside"></ul></div>
            <ul class="sortable" id="outside"></ul>
        `

        new SortableList().load(document.getElementById('scope')!)

        expect(Sortable.get(document.getElementById('inside')!)).toBeInstanceOf(Sortable)
        expect(Sortable.get(document.getElementById('outside')!)).toBeUndefined()
    })
})
