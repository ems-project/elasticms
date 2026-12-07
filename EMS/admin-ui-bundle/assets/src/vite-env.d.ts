/// <reference types="vite/client" />

import JsonMenuNestedComponent from './core/components/jsonMenuNestedComponent.ts'

declare global {
    interface Window {
        jsonMenuNestedComponents: { [key: string]: JsonMenuNestedComponent }
        EmsListeners: typeof EmsListeners
    }
    interface DocumentEventMap {
        emsAddedDomEvent: CustomEvent<{ target: HTMLElement }>
        'ems:activity:start': CustomEvent<void>
        'ems:activity:stop': CustomEvent<void>
        'ems:activity:messages': CustomEvent<string[] | null>
        'ems:notice': CustomEvent<string[] | null>
        'ems:warning': CustomEvent<string[] | null>
        'ems:error': CustomEvent<string[] | null>
        'ems:out-of-sync': CustomEvent<void>
    }
}
