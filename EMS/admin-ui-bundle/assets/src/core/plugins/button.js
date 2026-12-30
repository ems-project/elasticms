import $ from 'jquery'

export default class Button {
    load(target) {
        this.addRemoveButtonListeners(target)
        this.addPostButtonListeners(target)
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
}
