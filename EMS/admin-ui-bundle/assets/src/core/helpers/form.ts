export function serializeForm(form: HTMLFormElement): string {
    const parameters = new URLSearchParams()
    new FormData(form).forEach((value, key) => {
        if (typeof value === 'string') {
            parameters.append(key, value)
        }
    })
    return parameters.toString()
}
