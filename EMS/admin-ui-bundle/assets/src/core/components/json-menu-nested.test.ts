import Sortable from 'sortablejs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import JsonMenuNested from './json-menu-nested'

vi.mock('../helpers/ajaxModal', () => ({ default: null }))

const component = `
    <div class="json-menu-nested-component" id="jmn" data-hash="hash">
        <div class="jmn-node-loading"></div>
        <div class="jmn-top"></div>
        <div class="jmn-header"></div>
        <div id="tree-jmn" class="jmn-tree jmn-node jmn-sortable" data-id="root"></div>
        <div class="jmn-footer"></div>
    </div>`

const tree = `
    <div class="jmn-node" data-id="a" data-type="page">
        <div id="children-a" class="jmn-children jmn-sortable"></div>
    </div>`

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('JsonMenuNested sortable', () => {
    beforeEach(() => {
        document.body.innerHTML = component
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => ({ tree, loadParentIds: [] }) }))
        )
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('makes every list sortable through the adapter', async () => {
        const element = document.getElementById('jmn')!
        const onLoad = vi.fn()
        element.addEventListener('jmn-load', onLoad)

        new JsonMenuNested(element)
        await flush()

        const lists = element.querySelectorAll<HTMLElement>('.jmn-sortable')
        expect(lists).toHaveLength(2)
        lists.forEach((list) => {
            const sortable = Sortable.get(list)!
            expect(sortable.option('group')).toMatchObject({ name: 'json-menu-nested' })
            expect(sortable.option('draggable')).toBe('.jmn-node')
            expect(sortable.option('handle')).toBe('.jmn-btn-move')
            expect(sortable.option('forceFallback')).toBe(true)
            expect(sortable.option('fallbackOnBody')).toBe(false)
            expect(sortable.option('ghostClass')).toBe('sortable-placeholder')
        })
        expect(Array.from(onLoad.mock.calls[0][0].detail.elements)).toEqual(Array.from(lists))
    })

    it('reuses the root and initializes new lists after a reload', async () => {
        const element = document.getElementById('jmn')!
        const jmn = new JsonMenuNested(element)
        await flush()

        const root = Sortable.get(element.querySelector<HTMLElement>('.jmn-tree')!)
        const create = vi.spyOn(Sortable, 'create')

        jmn.load()
        await flush()

        expect(Sortable.get(element.querySelector<HTMLElement>('.jmn-tree')!)).toBe(root)
        expect(create).toHaveBeenCalledTimes(1)
        expect(Sortable.get(document.getElementById('children-a')!)).toBeDefined()
    })
})
