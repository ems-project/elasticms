import { initIcons } from './components/UI/Icons.ts'
import Notifications from './services/notifications.ts'
import type { EmsModule } from './types/ems-module.ts'

const files = import.meta.glob<{ default: new () => EmsModule }>(
    ['./modules/*.ts', '!./modules/*.test.ts'],
    { eager: true }
)
const modules = Object.values(files).map((file) => new file.default())

async function loadModule(module: EmsModule, target: Document | HTMLElement): Promise<void> {
    try {
        await module.load(target)
    } catch (error) {
        console.error(error)
    }
}

function load(target: Document | HTMLElement): void {
    modules.forEach((module) => void loadModule(module, target))
    window.dispatchEvent(new CustomEvent('emsReady'))
}

new Notifications().init()
document.addEventListener('ems:dom-added', (event) => load(event.detail.target))

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => load(document))
} else {
    setTimeout(() => load(document), 1)
}

void initIcons(document.body)
