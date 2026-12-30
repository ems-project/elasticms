import $ from 'jquery'

export default class Button {
    load(target) {
        this.addRemoveButtonListeners(target)
        this.addPostButtonListeners(target)
        this.addToggleButtonListeners(target)
    }

    addRemoveButtonListeners(target) {
        $(target)
            .find('.remove-item')
            .on('click', function (event) {
                event.preventDefault()
                $(this).closest('li').remove()
            })
    }

    addPostButtonListeners(target) {
        const buttons = target.querySelectorAll('.core-post-button')
        for (let i = 0; i < buttons.length; ++i) {
            buttons[i].addEventListener('click', function (e) {
                e.preventDefault()

                const button = e.target
                const postSettings = JSON.parse(button.dataset.postSettings)
                const url = button.href
                const f = Object.hasOwn(postSettings, 'form')
                    ? document.getElementById(postSettings.form)
                    : document.createElement('form')

                if (Object.hasOwn(postSettings, 'form')) {
                    const inputField = document.createElement('INPUT')
                    inputField.style.display = 'none'
                    inputField.type = 'TEXT'
                    inputField.name = 'source_url'
                    inputField.value = url
                    f.appendChild(inputField)

                    if (postSettings.action) {
                        f.action = JSON.parse(postSettings.action)
                    }
                } else {
                    f.style.display = 'none'
                    f.method = 'post'
                    f.action = url
                    button.parentNode.appendChild(f)
                }

                if (Object.hasOwn(postSettings, 'value') && Object.hasOwn(postSettings, 'name')) {
                    const inputField = document.createElement('INPUT')
                    inputField.style.display = 'none'
                    inputField.type = 'TEXT'
                    inputField.name = JSON.parse(postSettings.name)
                    inputField.value = JSON.parse(postSettings.value)
                    f.appendChild(inputField)
                }

                f.submit()
            })
        }
    }

    addToggleButtonListeners(target) {
        const buttons = target.querySelectorAll('[data-bs-toggle-contain].toggle-button')
        for (let i = 0; i < buttons.length; ++i) {
            const button = buttons[i]
            button.addEventListener('click', function () {
                const toggleText = button.dataset.bsToggleContain
                const previousText = button.innerHTML
                button.innerHTML = toggleText
                button.dataset.bsToggleContain = previousText
            })
        }
    }
}
