'use strict'
import $ from 'jquery'
import ajaxRequest from './core/components/ajaxRequest'

let waitingResponse = false
let synch = true

const primaryBox = $('#revision-primary-box')
const updateMode = primaryBox.data('update-mode')

function createInvalidFeedback(message) {
    const invalidFeedback = document.createElement('DIV')
    invalidFeedback.textContent = message
    invalidFeedback.classList.add('d-block')
    invalidFeedback.classList.add('invalid-feedback')
    return invalidFeedback
}

function onChange(allowAutoPublish = false) {
    if (updateMode === 'disabled') {
        // console.log('No way to save a finalized revision!');
        return
    } else if (updateMode === 'autoPublish' && !allowAutoPublish) {
        // console.log('The auto-save is disabled in auto-publish mode!');
        return
    }

    synch = false

    updateChoiceFieldTypes()
    updateCollectionLabel()

    if (waitingResponse) {
        return
        // abort the request might be an option, but it overloads the server
        // waitingResponse.abort();
    }

    synch = true
    if (typeof CKEDITOR !== 'undefined') {
        // update ckeditor's text areas
        for (let i in CKEDITOR.instances) {
            if (Object.hasOwn(CKEDITOR.instances, i)) {
                CKEDITOR.instances[i].updateElement()
            }
        }
    }

    waitingResponse = ajaxRequest
        .post(primaryBox.data('ajax-update'), $('form[name=revision]').serialize())
        .success(function (response) {
            $('.is-invalid').removeClass('is-invalid')
            $('.has-error').removeClass('has-error')
            $('.invalid-feedback').remove()
            $(response.formErrors).each(function (index, item) {
                let target = item.propertyPath
                let targetElement = document.getElementById(`${target}_value`)
                if (targetElement === null) {
                    targetElement = document.getElementById(target)
                } else {
                    target = `${target}_value`
                }
                if (targetElement !== null) {
                    switch (targetElement.nodeName) {
                        case 'DIV': {
                            const previousElement = targetElement.previousElementSibling
                            targetElement.classList.add('has-error')
                            if (
                                previousElement !== null &&
                                previousElement.classList.contains('invalid-feedback') &&
                                item.message
                            ) {
                                $(previousElement).html(item.message)
                            } else {
                                const invalidFeedback = createInvalidFeedback(item.message)
                                targetElement.parentNode.insertBefore(
                                    invalidFeedback,
                                    targetElement
                                )
                            }
                            break
                        }
                        case 'TEXTAREA':
                        case 'INPUT': {
                            targetElement.classList.add('is-invalid')
                            const label = document.querySelector(`label[for=${target}]`)
                            if (label !== null) {
                                let parent = label.parentElement
                                if (parent.classList.contains('input-group')) {
                                    parent = parent.parentElement
                                }
                                const invalidFeedback =
                                    label.parentElement.querySelector('.invalid-feedback')
                                if (invalidFeedback !== null) {
                                    invalidFeedback.textContent = item.message
                                } else {
                                    const invalidFeedback = createInvalidFeedback(item.message)
                                    parent.appendChild(invalidFeedback)
                                }
                            } else {
                                console.log(targetElement)
                            }
                            break
                        }
                        default: {
                            console.log(targetElement)
                            console.log(item)
                        }
                    }
                } else {
                    console.log(item)
                }
            })
        })
        .always(function () {
            waitingResponse = false
            if (!synch) {
                onChange(allowAutoPublish)
            }
        })
}

$('form[name=revision]').submit(function () {
    // disable all pending auto-save
    waitingResponse = true
    synch = true
    $('#data-out-of-sync').remove()
})

window.onload = function () {
    const form = document.querySelector('form[name=revision]')
    form.addEventListener('ems:change', () => onChange())
    document.addEventListener('ems:ctrl-save', (event) => {
        event.detail.parentEvent.preventDefault()
        onChange(true)
    })
}
