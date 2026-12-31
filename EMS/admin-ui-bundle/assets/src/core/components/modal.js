'use strict'
import queryString from '../helpers/queryString'
import ajaxModal from '../helpers/ajaxModal'
import { Modal as BootstrapModal } from 'bootstrap'

export default class Modal {
    constructor() {
        this.autoOpenModal()
        this.intAjaxModalLinks()
    }

    autoOpenModal() {
        const queryStringObject = queryString()
        if (queryStringObject.open) {
            const modalElement = document.getElementById(
                `content_type_structure_fieldType${queryStringObject.open}`
            )
            const modal = BootstrapModal.getOrCreateInstance(modalElement)
            modal.show()
        }
    }

    intAjaxModalLinks() {
        const ajaxModalLinks = document.querySelectorAll('a[data-ajax-modal-url]')
        ;[].forEach.call(ajaxModalLinks, function (link) {
            link.onclick = (event) => {
                ajaxModal.load(
                    {
                        url: event.target.dataset.ajaxModalUrl,
                        size: event.target.dataset.ajaxModalSize
                    },
                    (json) => {
                        if (Object.hasOwn(json, 'success') && json.success === true) {
                            location.reload()
                        }
                    }
                )
            }
        })
    }
}
