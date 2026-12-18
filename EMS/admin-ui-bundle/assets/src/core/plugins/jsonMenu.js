import $ from 'jquery'
import JsonMenuNested from '../components/jsonMenuNested'

class JsonMenu {
    constructor() {
        this.jsonMenusNested = []
    }

    load(target) {
        const self = this
        $(target)
            .find('.json-menu-nested')
            .each(function () {
                const menu = new JsonMenuNested(this)
                self.jsonMenusNested.push(menu)
            })
    }
}

export default JsonMenu
