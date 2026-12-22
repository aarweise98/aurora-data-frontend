// Formular für die PocketID-Werte, genutzt von Einrichtung und Admin-Panel.
function providerForm(values, save) {
    const form = document.createElement('form');
    form.className = 'provider';
    const add = (id, label, props) => {
        const input = Object.assign(document.createElement('input'), { id, type: 'text', required: true, spellcheck: false, autocomplete: 'off' }, props);
        form.append(Object.assign(document.createElement('label'), { htmlFor: id, textContent: label }), input);
        return input;
    };
    const issuer = add('issuer', 'PocketID-Adresse', { type: 'url', value: values.issuer });
    const clientId = add('clientId', 'Client-ID', { value: values.client_id });
    const secret = add('clientSecret', 'Client-Secret', {
        type: 'password', required: false, autocomplete: 'new-password',
        placeholder: values.secret_set ? 'Gesetzt, leer lassen zum Behalten' : 'Aus PocketID kopieren',
    });
    const group = add('adminGroup', 'Admin-Gruppe', { value: values.admin_group });
    const callback = add('callback', 'Callback-URL für PocketID', { value: values.callback, readOnly: true, required: false });
    callback.addEventListener('focus', () => callback.select());
    const button = Object.assign(document.createElement('button'), { className: 'btn primary', type: 'submit', textContent: 'Prüfen und speichern' });
    form.append(button);
    form.addEventListener('submit', async event => {
        event.preventDefault();
        button.disabled = true;
        try {
            await save({ issuer: issuer.value, client_id: clientId.value, client_secret: secret.value, admin_group: group.value });
        } finally { button.disabled = false; }
    });
    return form;
}
