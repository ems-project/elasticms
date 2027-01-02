import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dispatchEmsEvent } from '../helpers/events.ts'
import AdvancedSearch from './advanced-search.ts'

vi.mock('../helpers/events.ts', () => ({ dispatchEmsEvent: vi.fn() }))

const prototype = `<div class="filter-container"><input name="search[filters][__name__][field]"><a href="#" class="remove-filter">x</a></div>`

const render = (attributes: string): void => {
    document.body.innerHTML = `
        <div id="list-of-search-filters" ${attributes}></div>
        <a href="#" id="add-search-filter-button">add</a>`
}

const addButton = (): HTMLElement =>
    document.getElementById('add-search-filter-button') as HTMLElement
const list = (): HTMLElement => document.getElementById('list-of-search-filters') as HTMLElement

describe('AdvancedSearch', () => {
    beforeEach(() => {
        vi.mocked(dispatchEmsEvent).mockClear()
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('adds a filter from the prototype and increments the index', () => {
        render(`data-index="2" data-prototype='${prototype}'`)
        new AdvancedSearch().load(document)

        addButton().click()
        addButton().click()

        const inputs = list().querySelectorAll('input')
        expect(Array.from(inputs, (input) => input.name)).toEqual([
            'search[filters][2][field]',
            'search[filters][3][field]'
        ])
        expect(list().dataset.index).toBe('4')
    })

    it('dispatches ems:dom-added with the added filter after appending it', () => {
        render(`data-index="0" data-prototype='${prototype}'`)
        new AdvancedSearch().load(document)

        addButton().click()

        const filter = list().querySelector('.filter-container')
        expect(dispatchEmsEvent).toHaveBeenCalledWith('ems:dom-added', { target: filter })
        expect(filter?.isConnected).toBe(true)
    })

    it('prevents the default action of the add button', () => {
        render(`data-index="0" data-prototype='${prototype}'`)
        new AdvancedSearch().load(document)

        const event = new MouseEvent('click', { cancelable: true })
        addButton().dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
    })

    it('starts at index 0 when no index is set', () => {
        render(`data-prototype='${prototype}'`)
        new AdvancedSearch().load(document)

        addButton().click()

        expect(list().querySelector('input')?.name).toBe('search[filters][0][field]')
        expect(list().dataset.index).toBe('1')
    })

    it('does nothing when the prototype is missing', () => {
        render('data-index="5"')
        new AdvancedSearch().load(document)

        addButton().click()

        expect(list().children).toHaveLength(0)
        expect(list().dataset.index).toBe('5')
        expect(dispatchEmsEvent).not.toHaveBeenCalled()
    })

    it('does nothing when the filter list is missing', () => {
        document.body.innerHTML = `<a href="#" id="add-search-filter-button">add</a>`
        new AdvancedSearch().load(document)

        expect(() => addButton().click()).not.toThrow()
        expect(dispatchEmsEvent).not.toHaveBeenCalled()
    })

    it('removes a filter and prevents the default action', () => {
        document.body.innerHTML = `
            <div class="filter-container" id="first"><a href="#" class="remove-filter">x</a></div>
            <div class="filter-container" id="second"><a href="#" class="remove-filter">x</a></div>`
        new AdvancedSearch().load(document)

        const event = new MouseEvent('click', { cancelable: true })
        document.querySelector('#first .remove-filter')?.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(document.getElementById('first')).toBeNull()
        expect(document.getElementById('second')).not.toBeNull()
    })

    it('binds remove buttons of an added filter when loaded on it', () => {
        render(`data-index="0" data-prototype='${prototype}'`)
        const module = new AdvancedSearch()
        module.load(document)
        addButton().click()

        const filter = list().querySelector<HTMLElement>('.filter-container') as HTMLElement
        module.load(filter)
        filter.querySelector<HTMLElement>('.remove-filter')?.click()

        expect(list().children).toHaveLength(0)
    })

    it('ignores a remove button outside a filter container', () => {
        document.body.innerHTML = `<a href="#" class="remove-filter">x</a>`
        new AdvancedSearch().load(document)

        expect(() => document.querySelector<HTMLElement>('.remove-filter')?.click()).not.toThrow()
    })
})
