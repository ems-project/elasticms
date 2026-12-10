import { Collapse } from 'bootstrap'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent, dispatchEmsEvent } from '../helpers/events'
import SortableWidget from '../widgets/sortable'
import Collection, { collectionItems } from './collection'

vi.mock('bootstrap', () => ({
    Collapse: {
        getOrCreateInstance: vi.fn()
    }
}))

vi.mock('../helpers/events', () => ({
    dispatchChangeEvent: vi.fn(),
    dispatchEmsEvent: vi.fn()
}))

vi.mock('../widgets/sortable', () => ({
    default: vi.fn()
}))

const collectionModule = (): Collection => new Collection()

describe('collectionItems', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('returns direct collection item panels', () => {
        document.body.innerHTML = `
            <div id="panel">
                <div class="collection-panel-container">
                    <div class="collection-item-panel" id="first"></div>
                    <div class="nested">
                        <div class="collection-item-panel" id="nested"></div>
                    </div>
                    <div class="collection-item-panel" id="second"></div>
                </div>
            </div>
        `

        expect(collectionItems(document.getElementById('panel')!).map(({ id }) => id)).toEqual([
            'first',
            'second'
        ])
    })

    it('returns an empty array without a container', () => {
        const panel = document.createElement('div')

        expect(collectionItems(panel)).toEqual([])
    })
})

describe('Collection', () => {
    const collapse = {
        toggle: vi.fn(),
        hide: vi.fn(),
        show: vi.fn()
    }

    beforeEach(() => {
        vi.mocked(Collapse.getOrCreateInstance).mockReturnValue(collapse as unknown as Collapse)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('updates labels initially and after an ems change', () => {
        document.body.innerHTML = `
            <form>
                <div class="collection-panel" data-label-field="title">
                    <div class="collection-panel-container">
                        <div class="collection-item-panel">
                            <input name="items[0][title]" value="First">
                            <span class="collection-label-field"></span>
                        </div>
                        <div class="collection-item-panel">
                            <input name="items[1][other]" value="Ignored">
                            <span class="collection-label-field"></span>
                        </div>
                        <div class="collection-item-panel">
                            <input name="items[2][title]" value="No label">
                        </div>
                    </div>
                </div>
            </form>
        `
        const panel = document.querySelector<HTMLElement>('.collection-panel')!
        collectionModule().load(document)

        expect(panel.querySelector('.collection-label-field')?.textContent).toBe(' | First')

        panel.querySelector<HTMLInputElement>('input[name*="title"]')!.value = 'Updated'
        panel.dispatchEvent(new CustomEvent('ems:change'))

        expect(panel.querySelector('.collection-label-field')?.textContent).toBe(' | Updated')
    })

    it('stops updating labels after the label field is removed', () => {
        document.body.innerHTML = `
            <div class="collection-panel" data-label-field="title">
                <div class="collection-panel-container">
                    <div class="collection-item-panel">
                        <input name="items[0][title]" value="First">
                        <span class="collection-label-field"></span>
                    </div>
                </div>
            </div>
        `
        const panel = document.querySelector<HTMLElement>('.collection-panel')!
        collectionModule().load(document)
        panel.removeAttribute('data-label-field')
        panel.dispatchEvent(new CustomEvent('ems:change'))

        expect(panel.querySelector('.collection-label-field')?.textContent).toBe(' | First')
    })

    it('initializes sortable widgets with the collection handle', () => {
        document.body.innerHTML = `
            <div class="ems-sortable"><div id="inside"></div></div>
            <div class="ems-sortable"><span id="ignored"></span></div>
        `

        collectionModule().load(document)

        expect(SortableWidget).toHaveBeenCalledOnce()
        expect(SortableWidget).toHaveBeenCalledWith(document.getElementById('inside'), {
            handle: '.ems-handle'
        })
    })

    it('adds indexed items, prevents navigation, and dispatches events', () => {
        document.body.innerHTML = `
            <form>
                <div class="collection-panel">
                    <button class="add-content-button">Add</button>
                    <div class="collection-panel-container"></div>
                </div>
            </form>
        `
        const panel = document.querySelector<HTMLElement>('.collection-panel')!
        const button = document.querySelector<HTMLElement>('.add-content-button')!
        panel.dataset.index = '2'
        panel.dataset.prototype = `
            <div class="item">
                <span>Item __label__</span>
                <input name="items[__name__]">
            </div>
        `
        panel.dataset.prototypeLabel = '__label__'
        panel.dataset.prototypeName = '__name__'
        collectionModule().load(document)
        const firstEvent = new MouseEvent('click', { cancelable: true })

        button.dispatchEvent(firstEvent)
        button.click()

        expect(firstEvent.defaultPrevented).toBe(true)
        expect(panel.dataset.index).toBe('4')
        expect(
            Array.from(
                panel.querySelectorAll<HTMLInputElement>('.item input'),
                (input) => input.name
            )
        ).toEqual(['items[2]', 'items[3]'])
        expect(panel.querySelector('.item span')?.textContent).toBe('Item 3')
        expect(dispatchChangeEvent).toHaveBeenCalledTimes(2)
        expect(dispatchEmsEvent).toHaveBeenCalledTimes(2)
        expect(dispatchEmsEvent).toHaveBeenLastCalledWith('ems:dom-added', {
            target: panel.querySelectorAll('.item')[1]
        })
    })

    it('uses add defaults and handles an empty prototype', () => {
        document.body.innerHTML = `
            <div class="collection-panel">
                <button class="add-content-button">Add</button>
                <div class="collection-panel-container"></div>
            </div>
        `
        const panel = document.querySelector<HTMLElement>('.collection-panel')!
        collectionModule().load(document)

        document.querySelector<HTMLElement>('.add-content-button')?.click()

        expect(panel.dataset.index).toBe('1')
        expect(dispatchEmsEvent).not.toHaveBeenCalled()
    })

    it('does not append when the collection container is missing', () => {
        document.body.innerHTML = `
            <div class="collection-panel">
                <button class="add-content-button">Add</button>
            </div>
        `
        const panel = document.querySelector<HTMLElement>('.collection-panel')!
        panel.dataset.prototype = '<strong>Item __label__</strong>'
        panel.dataset.prototypeLabel = '__label__'
        panel.dataset.prototypeName = '__name__'
        collectionModule().load(document)

        expect(() =>
            document.querySelector<HTMLElement>('.add-content-button')?.click()
        ).not.toThrow()
        expect(panel.dataset.index).toBe('1')
        expect(dispatchEmsEvent).toHaveBeenCalledWith('ems:dom-added', {
            target: expect.any(HTMLElement)
        })
    })

    it('ignores add buttons outside a collection panel', () => {
        document.body.innerHTML = '<button class="add-content-button">Add</button>'
        collectionModule().load(document)
        const event = new MouseEvent('click', { cancelable: true })

        document.querySelector('.add-content-button')?.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('marks collection items as deleted and hides them', () => {
        document.body.innerHTML = `
            <div class="collection-item-panel">
                <input class="_ems_internal_deleted" value="kept">
                <input value="visible">
                <button class="remove-content-button">Remove</button>
            </div>
        `
        const panel = document.querySelector<HTMLElement>('.collection-item-panel')!
        const button = panel.querySelector<HTMLElement>('.remove-content-button')!
        collectionModule().load(document)
        const event = new MouseEvent('click', { cancelable: true })

        button.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(panel.querySelector<HTMLInputElement>('._ems_internal_deleted')?.value).toBe(
            'deleted'
        )
        expect(panel.style.display).toBe('none')
        expect(dispatchChangeEvent).toHaveBeenCalledWith(button)
    })

    it('ignores remove buttons outside a collection item', () => {
        document.body.innerHTML = '<button class="remove-content-button">Remove</button>'
        collectionModule().load(document)
        const event = new MouseEvent('click', { cancelable: true })

        document.querySelector('.remove-content-button')?.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('toggles one collapse and its related buttons', () => {
        document.body.innerHTML = `
            <div class="collapsible-collection">
                <div class="card">
                    <div>
                        <button class="button-collapse" aria-expanded="false"></button>
                        <button aria-expanded="false"></button>
                    </div>
                    <div class="collapse"></div>
                </div>
            </div>
        `
        collectionModule().load(document)
        const button = document.querySelector<HTMLElement>('.button-collapse')!

        button.click()

        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(
            button.parentElement?.querySelectorAll('button')[1].getAttribute('aria-expanded')
        ).toBe('true')
        expect(Collapse.getOrCreateInstance).toHaveBeenCalledWith(
            document.querySelector('.collapse'),
            { toggle: false }
        )
        expect(collapse.toggle).toHaveBeenCalledOnce()
    })

    it('collapses one item without parent buttons or a collapse element', () => {
        const module = collectionModule()
        const button = document.createElement('button')
        button.className = 'button-collapse'
        button.setAttribute('aria-expanded', 'true')

        Reflect.get(module, 'toggleOne').call(module, button)

        expect(Collapse.getOrCreateInstance).not.toHaveBeenCalled()
    })

    it('expands and collapses all items', () => {
        document.body.innerHTML = `
            <div class="collapsible-collection">
                <div class="card">
                    <div class="button-collapse-parent">
                        <button class="button-collapse-all" aria-expanded="false"></button>
                    </div>
                    <button class="button-collapse" aria-expanded="false"></button>
                    <div class="collapse"></div>
                    <div class="collapse"></div>
                </div>
            </div>
        `
        collectionModule().load(document)
        const allButton = document.querySelector<HTMLElement>('.button-collapse-all')!

        allButton.click()

        expect(allButton.getAttribute('aria-expanded')).toBe('true')
        expect(document.querySelector('.button-collapse')?.getAttribute('aria-expanded')).toBe(
            'true'
        )
        expect(collapse.show).toHaveBeenCalledTimes(2)

        allButton.click()

        expect(allButton.getAttribute('aria-expanded')).toBe('false')
        expect(document.querySelector('.button-collapse')?.getAttribute('aria-expanded')).toBe(
            'false'
        )
        expect(collapse.hide).toHaveBeenCalledTimes(2)
    })

    it('ignores collapse-all buttons outside a card', () => {
        document.body.innerHTML = `
            <div class="collapsible-collection">
                <button class="button-collapse-all" aria-expanded="false"></button>
            </div>
        `
        collectionModule().load(document)

        document.querySelector<HTMLElement>('.button-collapse-all')?.click()

        expect(Collapse.getOrCreateInstance).not.toHaveBeenCalled()
    })

    it('ignores unrelated and nested collection click targets', () => {
        document.body.innerHTML = `
            <div class="collapsible-collection" id="outer">
                <span id="unrelated"></span>
                <div class="collapsible-collection" id="inner">
                    <div class="card">
                        <button class="button-collapse" aria-expanded="false"></button>
                        <div class="collapse"></div>
                    </div>
                </div>
            </div>
        `
        collectionModule().load(document)

        document.getElementById('unrelated')?.click()
        document.querySelector<HTMLElement>('#inner .button-collapse')?.click()

        expect(Collapse.getOrCreateInstance).toHaveBeenCalledOnce()
    })
})
