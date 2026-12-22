const params = new URLSearchParams(location.search);
const messages = {
    config: 'PocketID ist noch nicht verbunden: Es fehlt die Client-ID in den Container-Variablen.',
    provider: 'PocketID hat die Anmeldung nicht bestätigt. Versuche es noch einmal.',
    state: 'Die Anmeldung ist abgelaufen. Starte sie bitte neu.',
    denied: 'PocketID hat die Anmeldung abgelehnt oder du hast sie abgebrochen.',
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
