import $ from 'jquery'
import { Collapse } from 'bootstrap'
import { dispatchChangeEvent, dispatchEmsEvent } from '../helpers/events'
import 'jquery-ui-bundle/jquery-ui.js'

class Collection {
    load(target) {
        this.initSortable(target)
        this.addAddButtonListeners(target)
        this.addRemoveButtonListeners(target)
        this.addCollapsibleListeners(target)
    }

    initSortable(target) {
        $(target).find('.ems-sortable > div').sortable({
            handle: '.ems-handle'
        })
    }

    addAddButtonListeners(target) {
        $(target)
            .find('.add-content-button')
            .on('click', function (e) {
                // prevent the link from creating a "#" on the URL
                e.preventDefault()

                const panel = $(this).closest('.collection-panel')
                const index = panel.data('index')
                const prototype = panel.data('prototype')
                const prototypeName = new RegExp(panel.data('prototype-name'), 'g')
                const prototypeLabel = new RegExp(panel.data('prototype-label'), 'g')

                // Replace '__label__name__$fieldId__' in the prototype's HTML to
                // Replace '__name__$fieldId__' in the prototype's HTML to
                // instead be a number based on how many items we have
                const newForm = $(
                    prototype.replace(prototypeLabel, index + 1).replace(prototypeName, index)
                )
                // increase the index with one for the next item
                panel.data('index', index + 1)

                panel.find('.collection-panel-container').first().append(newForm)
                dispatchEmsEvent('ems:dom-added', { target: newForm.get(0) })

                dispatchChangeEvent(this)
            })
    }

    addRemoveButtonListeners(target) {
        $(target)
            .find('.remove-content-button')
            .on('click', function (e) {
                // prevent the link from creating a "#" on the URL
                e.preventDefault()

                const panel = $(this).closest('.collection-item-panel')
                panel.find('input._ems_internal_deleted').val('deleted')
                panel.hide()

                dispatchChangeEvent(this)
            })
    }

    addCollapsibleListeners(target) {
        $(target)
            .find('.collapsible-collection')
            .on('click', '.button-collapse', function () {
                const $isExpanded = $(this).attr('aria-expanded') === 'true'
                $(this).parent().find('button').attr('aria-expanded', !$isExpanded)

                const panel = $(this).closest('.card')
                const collapse = panel.find('.collapse').first().get(0)
                if (collapse) {
                    Collapse.getOrCreateInstance(collapse, { toggle: false }).toggle()
                }
            })
            .on('click', '.button-collapse-all', function () {
                const $isExpanded = $(this).attr('aria-expanded') === 'true'
                $(this).parent().find('button').attr('aria-expanded', !$isExpanded)

                const panel = $(this).closest('.card')
                panel.find('.button-collapse').attr('aria-expanded', !$isExpanded)
                panel.find('.button-collapse-all').attr('aria-expanded', !$isExpanded)

                panel.find('.collapse').each(function () {
                    const collapse = Collapse.getOrCreateInstance(this, { toggle: false })
                    if ($isExpanded) {
                        collapse.hide()
                    } else {
                        collapse.show()
                    }
                })
            })
    }
}

export default Collection
