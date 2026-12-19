import type { EmsModule } from '../types/ems-module.ts'
import JsonMenuNestedComponent from '../components/jsonMenuNestedComponent.ts'

const SELECTOR = '.json-menu-nested-component'

export default class ComponentJsonMenuNested implements EmsModule {
    private copyListenerAdded = false

    load(target: Document | HTMLElement): void {
        const elements = target.querySelectorAll<HTMLElement>(SELECTOR)
        if (elements.length === 0) return

        window.jsonMenuNestedComponents ??= {}
        this.addCopyListener()

        for (const element of elements) {
            if (element.dataset.jsonMenuNestedInitialized) continue
            element.dataset.jsonMenuNestedInitialized = 'true'

            const component = new JsonMenuNestedComponent(element)
            if (component.id in window.jsonMenuNestedComponents) {
                throw new Error(`duplicate id : ${component.id}`)
            }
            window.jsonMenuNestedComponents[component.id] = component
        }
    }

    private addCopyListener(): void {
        if (this.copyListenerAdded) return
        this.copyListenerAdded = true

        document.addEventListener('jmn.copy', (event) => {
            const detail = (event as CustomEvent<{ originalId: string }>).detail
            Object.values(window.jsonMenuNestedComponents).forEach((component) =>
                component.onCopy(detail)
            )
        })
    }
}
