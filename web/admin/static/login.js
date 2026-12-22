const params = new URLSearchParams(location.search);
const provider = document.getElementById('signin').dataset.provider;
const messages = {
    provider: `${provider} hat die Anmeldung nicht bestätigt. Versuche es noch einmal.`,
    state: 'Die Anmeldung ist abgelaufen. Starte sie bitte neu.',
    denied: `${provider} hat die Anmeldung abgelehnt oder du hast sie abgebrochen.`,
    blocked: 'Dein Konto ist für Aurora gesperrt.',
};
const text = messages[params.get('error')];
if (text) {
    const box = document.getElementById('error');
    box.textContent = text;
    box.hidden = false;
}
if (params.get('next')) {
    document.getElementById('signin').href = '/auth/login?next=' + encodeURIComponent(params.get('next'));
}

// Nur sichtbar, solange sich noch kein Admin mit den aktuellen Werten angemeldet hat.
fetch('/setup/api/state').then(r => r.json()).then(s => { document.getElementById('setup').hidden = !s.open; });
