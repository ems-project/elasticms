import { afterEach, describe, expect, it, vi } from 'vitest'
import SymfonyCollection from './symfony-collection.ts'

const render = (className = 'symfony-collection'): HTMLElement => {
    document.body.innerHTML = `
        <div class="${className}"
             data-lang-add="Add version"
             data-lang-remove="X"
             data-entry-remove-class="btn btn-danger"
             data-prototype='<div class="mb-3"><input name="form[tags][__name__]"></div>'>
            <div class="mb-3"><input name="form[tags][0]"></div>
            <div class="mb-3"><input name="form[tags][1]"></div>
        </div>
    `
    const collection = document.querySelector<HTMLElement>(`.${className}`)!
    new SymfonyCollection().load(document.body)

    return collection
}

const addButton = (collection: HTMLElement) => collection.lastElementChild as HTMLButtonElement
const entries = (collection: HTMLElement) => Array.from(collection.children).slice(0, -1)

describe('SymfonyCollection', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('renders add and remove buttons from data attributes', () => {
        const collection = render()

        expect(addButton(collection).textContent).toBe('Add version')
        expect(addButton(collection).className).toBe('btn btn-sm btn-primary')
        entries(collection).forEach((entry) => {
            const button = entry.querySelector('button')!
            expect(button.textContent).toBe('X')
            expect(button.className).toBe('btn btn-danger')
        })
    })

    it('adds an entry with the next index before the add button', () => {
        const collection = render()

        addButton(collection).click()

        expect(entries(collection)).toHaveLength(3)
        expect(entries(collection)[2].querySelector('input')!.name).toBe('form[tags][2]')
        expect(entries(collection)[2].querySelector('button')!.textContent).toBe('X')
    })

    it('removes an entry', () => {
        const collection = render()

        entries(collection)[0].querySelector('button')!.click()

        expect(entries(collection)).toHaveLength(1)
        expect(collection.querySelector('input[name="form[tags][0]"]')).toBeNull()
    })

    it('does not reuse an index after removing an entry', () => {
        const collection = render()

        entries(collection)[0].querySelector('button')!.click()
        addButton(collection).click()

        expect(collection.querySelector('input[name="form[tags][2]"]')).not.toBeNull()
    })

    it('dispatches ems:dom-added for a new entry', () => {
        const collection = render()
        const listener = vi.fn()
        document.addEventListener('ems:dom-added', listener)

        addButton(collection).click()

        expect((listener.mock.calls[0][0] as CustomEvent).detail.target).toBe(
            entries(collection)[2]
        )
        document.removeEventListener('ems:dom-added', listener)
    })

    it('does not initialize twice', () => {
        const collection = render()
        new SymfonyCollection().load(document.body)

        expect(collection.querySelectorAll(':scope > button')).toHaveLength(1)
    })

    it('initializes when the target is the collection itself', () => {
        document.body.innerHTML = '<div class="symfony-collection"></div>'
        const collection = document.querySelector<HTMLElement>('.symfony-collection')!

        new SymfonyCollection().load(collection)

        expect(collection.querySelector(':scope > button')).not.toBeNull()
    })

    it('falls back to default labels and classes', () => {
        document.body.innerHTML = `
            <div class="symfony-collection">
                <div><input name="form[tags][0]"></div>
            </div>
        `
        const collection = document.querySelector<HTMLElement>('.symfony-collection')!
        new SymfonyCollection().load(document.body)

        const add = collection.lastElementChild as HTMLButtonElement
        const remove = collection.firstElementChild!.querySelector('button')!

        expect(add.textContent).toBe('Add')
        expect(add.className).toBe('btn btn-sm btn-primary')
        expect(remove.textContent).toBe('Remove')
        expect(remove.className).toBe('btn btn-sm btn-danger')
    })

    it('does nothing when there is no prototype', () => {
        document.body.innerHTML = '<div class="symfony-collection"></div>'
        const collection = document.querySelector<HTMLElement>('.symfony-collection')!
        new SymfonyCollection().load(document.body)
        ;(collection.lastElementChild as HTMLButtonElement).click()

        expect(collection.children).toHaveLength(1)
    })

    it('uses data-index, data-prototype-name and data-entry-add-class', () => {
        document.body.innerHTML = `
            <div class="symfony-collection"
                 data-index="5"
                 data-prototype-name="__tag__"
                 data-entry-add-class="btn btn-success"
                 data-prototype='<div><input name="form[tags][__tag__]"></div>'>
            </div>
        `
        const collection = document.querySelector<HTMLElement>('.symfony-collection')!
        new SymfonyCollection().load(document.body)

        const add = collection.lastElementChild as HTMLButtonElement
        add.click()

        expect(add.className).toBe('btn btn-success')
        expect(collection.querySelector('input[name="form[tags][5]"]')).not.toBeNull()
    })
})
