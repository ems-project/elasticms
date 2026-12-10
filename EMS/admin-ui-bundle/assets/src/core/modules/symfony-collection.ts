import type { EmsModule } from '../types/ems-module.ts'

export default class SymfonyCollection implements EmsModule {
    private static readonly selector = '.symfony-collection'

    load(target: Document | HTMLElement): void {
        const collections =
            target instanceof HTMLElement && target.matches(SymfonyCollection.selector)
                ? [target]
                : Array.from(target.querySelectorAll<HTMLElement>(SymfonyCollection.selector))

        collections.forEach((collection) => this.initCollection(collection))
    }

    private initCollection(collection: HTMLElement): void {
        if (collection.dataset.collectionInitialized) return
        collection.dataset.collectionInitialized = 'true'

        const entries = Array.from(collection.children) as HTMLElement[]
        let index = Number(collection.dataset.index ?? entries.length)

        entries.forEach((entry) => this.appendRemoveButton(collection, entry))

        const addButton = this.createButton(
            collection.dataset.langAdd ?? 'Add',
            collection.dataset.entryAddClass ?? 'btn btn-sm btn-primary',
            () => this.addEntry(collection, addButton, index++)
        )
        collection.append(addButton)
    }

    private addEntry(collection: HTMLElement, addButton: HTMLElement, index: number): void {
        const prototypeName = collection.dataset.prototypeName ?? '__name__'
        const template = document.createElement('template')
        template.innerHTML = (collection.dataset.prototype ?? '')
            .replaceAll(prototypeName, String(index))
            .trim()

        const entry = template.content.firstElementChild as HTMLElement | null
        if (!entry) return

        this.appendRemoveButton(collection, entry)
        addButton.before(entry)
        document.dispatchEvent(new CustomEvent('ems:dom-added', { detail: { target: entry } }))
    }

    private appendRemoveButton(collection: HTMLElement, entry: HTMLElement): void {
        entry.append(
            this.createButton(
                collection.dataset.langRemove ?? 'Remove',
                collection.dataset.entryRemoveClass ?? 'btn btn-sm btn-danger',
                () => entry.remove()
            )
        )
    }

    private createButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = className
        button.textContent = label
        button.addEventListener('click', onClick)

        return button
    }
}
