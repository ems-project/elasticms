import $ from 'jquery'
import ajaxRequest from '../components/ajaxRequest'
import { dispatchChangeEvent, dispatchEmsElementEvent } from '../helpers/events'

class Form {
    load(target) {
        this.initAjaxSave(target)
        this.initFormChangeEvent(target)
    }

    initAjaxSave(target) {
        $(target)
            .find('button[data-ajax-save-url]')
            .each(function () {
                const button = $(this)
                const form = button.closest('form')

                const ajaxSave = function (event) {
                    event.preventDefault()

                    const formContent = form.serialize()
                    ajaxRequest
                        .post(button.data('ajax-save-url'), formContent)
                        .success(function (message) {
                            let response = message
                            if (!(response instanceof Object)) {
                                response = $.parseJSON(message)
                            }

                            form.find('.has-error').removeClass('has-error')

                            $(response.errors).each(function (index, item) {
                                $('#' + item.propertyPath)
                                    .parent()
                                    .addClass('has-error')
                            })
                        })
                        .fail(function (response) {
                            dispatchEmsElementEvent(form.get(0), 'ems:form-fail', {
                                form: form.get(0),
                                response
                            })
                        })
                }

                button.on('click', ajaxSave)
                document.addEventListener('ems:ctrl-save', (event) =>
                    ajaxSave(event.detail.parentEvent)
                )
            })
    }

    initFormChangeEvent(target) {
        const inputs = target.querySelectorAll('input,textarea,select')
        for (let i = 0; i < inputs.length; ++i) {
            if (
                inputs[i].classList.contains('ignore-ems-update') ||
                inputs[i].classList.contains('datetime-picker')
            ) {
                continue
            }
            inputs[i].addEventListener('keyup', function () {
                dispatchChangeEvent(inputs[i])
            })
        }
    }
}

export default Form
