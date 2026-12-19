import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ComponentJsonMenuNested from './component-json-menu-nested.ts'

const { JsonMenuNested, onCopy } = vi.hoisted(() => {
    const onCopy = vi.fn()
    return {
        onCopy,
        JsonMenuNested: vi.fn(function (this: Record<string, unknown>, element: HTMLElement) {
            this.id = element.id
            this.onCopy = onCopy
        })
    }
})

vi.mock('../components/json-menu-nested.ts', () => ({ default: JsonMenuNested }))

const dispatchCopy = (originalId: string): void => {
    document.dispatchEvent(new CustomEvent('jmn.copy', { detail: { originalId } }))
}

describe('ComponentJsonMenuNested', () => {
    const listeners: EventListenerOrEventListenerObject[] = []

    beforeEach(() => {
        const addEventListener = document.addEventListener.bind(document)
        vi.spyOn(document, 'addEventListener').mockImplementation((type, listener, options) => {
            listeners.push(listener)
            addEventListener(type, listener, options)
        })
    })

    afterEach(() => {
        listeners
            .splice(0)
            .forEach((listener) => document.removeEventListener('jmn.copy', listener))
        vi.mocked(document.addEventListener).mockRestore()
        document.body.innerHTML = ''
        delete (window as Partial<Window>).jsonMenuNestedComponents
        vi.clearAllMocks()
    })

    it('does nothing without matching elements', () => {
        new ComponentJsonMenuNested().load(document)

        expect(JsonMenuNested).not.toHaveBeenCalled()
        expect(window.jsonMenuNestedComponents).toBeUndefined()
    })

    it('initializes and registers every component', () => {
        document.body.innerHTML =
            '<div class="json-menu-nested-component" id="a"></div><div class="json-menu-nested-component" id="b"></div>'

        new ComponentJsonMenuNested().load(document)

        const elements = document.querySelectorAll<HTMLElement>('.json-menu-nested-component')
        expect(JsonMenuNested).toHaveBeenCalledTimes(2)
        expect(JsonMenuNested).toHaveBeenNthCalledWith(1, elements[0])
        expect(JsonMenuNested).toHaveBeenNthCalledWith(2, elements[1])
        expect(Object.keys(window.jsonMenuNestedComponents)).toEqual(['a', 'b'])
        expect(
            Array.from(elements, (element) => element.dataset.jsonMenuNestedInitialized)
        ).toEqual(['true', 'true'])
    })

    it('keeps existing registered components', () => {
        const existing = { id: 'existing' } as never
        window.jsonMenuNestedComponents = { existing }
        document.body.innerHTML = '<div class="json-menu-nested-component" id="a"></div>'

        new ComponentJsonMenuNested().load(document)

        expect(window.jsonMenuNestedComponents.existing).toBe(existing)
        expect(Object.keys(window.jsonMenuNestedComponents)).toEqual(['existing', 'a'])
    })

    it('skips already initialized elements', () => {
        document.body.innerHTML = '<div class="json-menu-nested-component" id="a"></div>'
        const module = new ComponentJsonMenuNested()

        module.load(document)
        module.load(document)

        expect(JsonMenuNested).toHaveBeenCalledTimes(1)
    })

    it('throws on duplicate ids', () => {
        document.body.innerHTML =
            '<div class="json-menu-nested-component" id="a"></div><div class="json-menu-nested-component" id="a"></div>'

        expect(() => new ComponentJsonMenuNested().load(document)).toThrow('duplicate id : a')
    })

    it('forwards copy events once to every component', () => {
        const target = document.createElement('div')
        target.innerHTML = '<div class="json-menu-nested-component" id="a"></div>'
        document.body.append(target)
        const module = new ComponentJsonMenuNested()

        module.load(target)
        target.insertAdjacentHTML(
            'beforeend',
            '<div class="json-menu-nested-component" id="b"></div>'
        )
        module.load(target)
        dispatchCopy('item-1')

        expect(onCopy).toHaveBeenCalledTimes(2)
        expect(onCopy).toHaveBeenCalledWith({ originalId: 'item-1' })
    })
})
