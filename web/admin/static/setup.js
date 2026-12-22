const error = document.getElementById('error');
const codeForm = document.getElementById('codeForm');
const box = document.getElementById('provider');

function fail(text) {
    error.textContent = text;
    error.hidden = !text;
}

async function call(method, body) {
    const response = await fetch('/setup/api/provider', {
        method,
        headers: { 'X-Aurora-Request': '1', 'X-Setup-Code': document.getElementById('code').value.trim(), 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Eingabe ungültig');
    return data;
}

codeForm.addEventListener('submit', async event => {
    event.preventDefault();
    fail('');
    try {
        const values = await call('GET');
        box.replaceChildren(providerForm(values, async body => {
            fail('');
            try {
                await call('PUT', body);
                location.href = '/auth/login?next=/admin';
            } catch (e) { fail(e.message); }
        }));
        codeForm.hidden = true;
        box.hidden = false;
        document.getElementById('clientSecret').focus();
    } catch (e) { fail(e.message); }
});
