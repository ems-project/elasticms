import Button from './plugins/button'
import Datetime from './plugins/datetime'
import File from './plugins/file'
import Form from './plugins/form'
import Image from './plugins/image'
import JsonMenu from './plugins/jsonMenu'
import JsonMenuNested from './plugins/jsonMenuNested'
import NestedSortable from './plugins/nestedSortables.ts'

import Notifications from './services/notifications'

import RevisionTask from './components/revisionTask'
import Modal from './components/modal'
import Action from './components/action'

import { initIcons } from './components/UI/Icons.ts'

const files = import.meta.glob(['./modules/*.ts', '!./modules/*.test.ts'], { eager: true })
const modules = Object.values(files).map((file) => new file.default())

class Core {
    constructor() {
        new Notifications().init()
        this._domListeners = [
            new Action(),
            new Button(),
            new Datetime(),
            new File(),
            new Form(),
            new Image(),
            new JsonMenu(),
            new JsonMenuNested(),
            new NestedSortable()
        ]
        document.addEventListener('ems:dom-added', (event) => this.load(event.detail.target))
        this.coreReady()
    }

    load(target) {
        if (target === undefined) {
            console.log('Impossible to add ems listeners as no target is defined')
            return
        }
        this._domListeners.forEach((element) => element.load(target))
        modules.forEach((module) => Promise.resolve(module.load(target)).catch(console.error))

        window.dispatchEvent(new CustomEvent('emsReady'))
    }

    coreReady() {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            setTimeout(() => this.load(document), 1)
        } else {
            document.addEventListener('DOMContentLoaded', () => this.load(document))
        }
        initIcons(document.body)
        this.components = [new RevisionTask(), new Modal()]
    }
}

const core = new Core()

export default core
