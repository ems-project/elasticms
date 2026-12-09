import Sortable from 'sortablejs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SortableList from './sortable-list'

describe('SortableList', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('initializes Sortable on every ul.sortable inside the target', () => {
        document.body.innerHTML = `
            <ul class="sortable" id="a"><li>1</li><li>2</li></ul>
            <div><ul class="sortable" id="b"><li>1</li></ul></div>
            <ul id="c"><li>1</li></ul>
            <ol class="sortable" id="d"><li>1</li></ol>
        `

        new SortableList().load(document)

        expect(Sortable.get(document.getElementById('a')!)).toBeInstanceOf(Sortable)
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

    it('does not initialize a list twice', () => {
        document.body.innerHTML = '<ul class="sortable" id="a"></ul>'
        const create = vi.spyOn(Sortable, 'create')
        const module = new SortableList()

        module.load(document)
        const instance = Sortable.get(document.getElementById('a')!)
        module.load(document)

        expect(create).toHaveBeenCalledTimes(1)
        expect(Sortable.get(document.getElementById('a')!)).toBe(instance)
    })

    it('does nothing when no sortable list is present', () => {
        document.body.innerHTML = '<div></div>'
        const create = vi.spyOn(Sortable, 'create')

        new SortableList().load(document)

        expect(create).not.toHaveBeenCalled()
    })
})
