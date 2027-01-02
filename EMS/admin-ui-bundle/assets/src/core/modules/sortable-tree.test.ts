import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NestedSortableOptions } from '../adapters/sortable.ts'
import SortableTree from './sortable-tree.ts'

const treeRoots = vi.hoisted((): HTMLElement[] => [])
const treeOptions = vi.hoisted((): NestedSortableOptions[] => [])

vi.mock('../adapters/sortable.ts', async (importOriginal) => {
    const original = await importOriginal<typeof import('../adapters/sortable.ts')>()
    class NestedSortableAdapter extends original.NestedSortableAdapter {
        constructor(root: HTMLElement, options: NestedSortableOptions = {}) {
            super(root, options)
            treeRoots.push(root)
            treeOptions.push(options)
        }
    }
    return { ...original, NestedSortableAdapter }
})

const submit = (form: HTMLFormElement): void => {
    form.dispatchEvent(new Event('submit', { cancelable: true }))
}

const byId = (id: string): HTMLElement => document.getElementById(id)!

describe('SortableTree', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        treeRoots.length = 0
        treeOptions.length = 0
    })

    it('makes every ol.sortable-tree a nested sortable', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" id="tree">
                <li data-id="1"><ol id="sub"></ol></li>
            </ol>
            <ol class="sortable" id="flat"></ol>
        `

        new SortableTree().load(document)

        expect(treeRoots.map((root) => root.id)).toEqual(['tree'])
        expect(byId('sub').classList).toContain('collapse')
        expect(byId('sub').classList).toContain('show')
    })

    it('only initializes a tree once', () => {
        document.body.innerHTML = `<ol class="sortable-tree"></ol>`
        const module = new SortableTree()

        module.load(document)
        module.load(document)

        expect(treeRoots).toHaveLength(1)
    })

    it('keeps the collapse state of lists that are already collapsible', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree"><li><ol id="closed" class="collapse"></ol></li></ol>
        `

        new SortableTree().load(document)

        expect(byId('closed').classList).not.toContain('show')
    })

    it('writes the tree hierarchy into the reorder input on submit', () => {
        document.body.innerHTML = `
            <form>
                <ol class="sortable-tree">
                    <li data-id="1">
                        <div>one</div>
                        <ol data-parent-id="1">
                            <li data-id="3"><div>three</div></li>
                        </ol>
                    </li>
                    <li id="2"><div>two</div><ol data-parent-id="2"></ol></li>
                </ol>
                <input type="hidden" class="reorder-items">
            </form>
        `

        new SortableTree().load(document)
        submit(document.querySelector('form')!)

        const input = document.querySelector<HTMLInputElement>('input.reorder-items')!
        expect(JSON.parse(input.value)).toEqual([
            { id: '1', children: [{ id: '3', children: [] }] },
            { id: '2', children: [] }
        ])
    })

    it('ignores a tree without a form or reorder input', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree"><li data-id="1"></li></ol>
            <form><ol class="sortable-tree"><li data-id="2"></li></ol></form>
        `

        expect(() => new SortableTree().load(document)).not.toThrow()
        expect(() => submit(document.querySelector('form')!)).not.toThrow()
    })

    it('refuses a move that exceeds data-sortable-max-depth', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" data-sortable-max-depth="2">
                <li id="a"><ol id="a-list"><li id="a1"><ol></ol></li></ol></li>
                <li id="b"><ol id="b-list"></ol></li>
                <li id="c"></li>
            </ol>
        `
        new SortableTree().load(document)
        const onMove = treeOptions[0].onMove as (event: {
            to: HTMLElement
            dragged: HTMLElement
        }) => boolean

        expect(onMove({ to: byId('b-list'), dragged: byId('c') })).toBe(true)
        expect(onMove({ to: byId('b-list'), dragged: byId('a') })).toBe(false)
        expect(onMove({ to: byId('a-list').querySelector('ol')!, dragged: byId('c') })).toBe(false)
    })

    it('allows any depth without data-sortable-max-depth', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" id="tree">
                <li id="a"><ol><li><ol id="deep"></ol></li></ol></li>
                <li id="b"><ol><li><ol><li></li></ol></li></ol></li>
            </ol>
        `
        new SortableTree().load(document)
        const onMove = treeOptions[0].onMove as (event: {
            to: HTMLElement
            dragged: HTMLElement
        }) => boolean

        expect(onMove({ to: byId('tree'), dragged: byId('a') })).toBe(true)
        expect(onMove({ to: byId('deep'), dragged: byId('b') })).toBe(true)
    })

    it('refreshes the tree when an item is added to it', () => {
        document.body.innerHTML = `<ol class="sortable-tree" id="tree"></ol>`
        const module = new SortableTree()
        module.load(document)

        const item = document.createElement('li')
        item.innerHTML = '<ol id="added"></ol>'
        byId('tree').append(item)
        module.load(item)

        expect(treeRoots).toHaveLength(1)
        expect(byId('added').classList).toContain('collapse')
    })

    it('ignores a target inside a tree it does not know', () => {
        document.body.innerHTML = `<ol class="sortable-tree"><li id="item"><ol id="list"></ol></li></ol>`

        new SortableTree().load(byId('item'))

        expect(treeRoots).toHaveLength(0)
        expect(byId('list').classList).not.toContain('collapse')
    })

    it('ignores a target outside a tree', () => {
        document.body.innerHTML = `<div id="scope"></div><ol class="sortable-tree"></ol>`

        new SortableTree().load(byId('scope'))

        expect(treeRoots).toHaveLength(0)
    })

    it('collapses the children of an item', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree">
                <li id="a">
                    <div><button class="button-collapse" aria-expanded="true"></button></div>
                    <ol id="a-list"><li id="a1"><ol id="a1-list"></ol></li></ol>
                </li>
            </ol>
        `
        new SortableTree().load(document)
        const button = document.querySelector<HTMLElement>('.button-collapse')!

        button.click()

        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(byId('a-list').classList).not.toContain('show')
        expect(byId('a1-list').classList).toContain('show')
    })

    it('expands the children of a collapsed item', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree">
                <li id="a">
                    <div><button class="button-collapse" aria-expanded="false"></button></div>
                    <ol id="a-list" class="collapse"><li></li></ol>
                </li>
            </ol>
        `
        new SortableTree().load(document)
        const button = document.querySelector<HTMLElement>('.button-collapse')!

        button.click()

        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(byId('a-list').classList).toContain('collapsing')
    })

    it('collapses an item and all its descendants, skipping leaves', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree">
                <li id="a">
                    <div><button id="all" class="button-collapse-all" aria-expanded="true"></button></div>
                    <ol id="a-list">
                        <li id="a1">
                            <div><button id="a1-button" class="button-collapse" aria-expanded="true"></button></div>
                            <ol id="a1-list"></ol>
                        </li>
                        <li id="leaf"><div><button id="leaf-button" class="button-collapse" aria-expanded="true"></button></div></li>
                    </ol>
                </li>
            </ol>
        `
        new SortableTree().load(document)

        byId('all').click()

        expect(byId('all').getAttribute('aria-expanded')).toBe('false')
        expect(byId('a1-button').getAttribute('aria-expanded')).toBe('false')
        expect(byId('leaf-button').getAttribute('aria-expanded')).toBe('true')
        expect(byId('a-list').classList).not.toContain('show')
        expect(byId('a1-list').classList).not.toContain('show')
    })

    it('ignores clicks that are not on a collapse button of one of its items', () => {
        document.body.innerHTML = `
            <ol class="sortable-tree" id="tree">
                <button id="loose" class="button-collapse" aria-expanded="true"></button>
                <li id="a"><div id="text">text</div><ol id="a-list"></ol></li>
            </ol>
            <ol>
                <li id="outer">
                    <ol class="sortable-tree" id="inner">
                        <button id="foreign" class="button-collapse" aria-expanded="true"></button>
                    </ol>
                </li>
            </ol>
        `
        new SortableTree().load(document)

        const events = ['text', 'loose', 'foreign'].map((id) => {
            const event = new MouseEvent('click', { bubbles: true, cancelable: true })
            byId(id).dispatchEvent(event)
            return event
        })

        expect(events.map((event) => event.defaultPrevented)).toEqual([false, false, false])
        expect(byId('loose').getAttribute('aria-expanded')).toBe('true')
        expect(byId('foreign').getAttribute('aria-expanded')).toBe('true')
        expect(byId('a-list').classList).toContain('show')
    })
})
