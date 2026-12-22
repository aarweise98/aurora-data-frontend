const panel = document.getElementById('panel');
const notice = document.getElementById('notice');
let active = 'overview';

// Baut DOM-Knoten; Text läuft immer über textContent, nie über innerHTML.
function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(c => c !== null && c !== undefined));
    return node;
}

async function api(path, method = 'GET', body) {
    const response = await fetch('/admin/api/' + path, {
        method,
        headers: { 'X-Aurora-Request': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body && JSON.stringify(body),
    });
    if (response.status === 401) { location.href = '/login?next=/admin'; throw new Error('Nicht angemeldet'); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Eingabe ungültig');
    return data;
}

function say(text, isError = false) {
    notice.textContent = text;
    notice.classList.toggle('error', isError);
    notice.hidden = !text;
}

const date = ts => new Date(ts * 1000).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const pill = (text, kind = '') => el('span', { className: `pill ${kind}`, textContent: text });

function duration(seconds) {
    const d = Math.floor(seconds / 86400), h = Math.floor(seconds % 86400 / 3600), m = Math.floor(seconds % 3600 / 60);
    return d ? `${d} T ${h} Std` : h ? `${h} Std ${m} Min` : `${m} Min`;
}

function browser(ua) {
    const name = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([k]) => ua.includes(k));
    const os = [['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Android', 'Android'], ['Mac OS', 'macOS'], ['Windows', 'Windows'], ['Linux', 'Linux']].find(([k]) => ua.includes(k));
    return [name?.[1], os?.[1]].filter(Boolean).join(' auf ') || 'Unbekannt';
}

function table(headers, rows, empty) {
    if (!rows.length) return el('p', { className: 'empty', textContent: empty });
    return el('div', { className: 'table-wrap' }, el('table', { className: 'catalog-table' },
        el('thead', {}, el('tr', {}, ...headers.map(h => el('th', { textContent: h })))),
        el('tbody', {}, ...rows)));
}

const cell = (...content) => el('td', {}, ...content);

function action(label, run, question) {
    const button = el('button', { className: 'btn', type: 'button', textContent: label });
    button.addEventListener('click', async () => {
        if (question && !confirm(question)) return;
        button.disabled = true;
        try { say(await run()); await show(active, true); }
        catch (error) { say(error.message, true); button.disabled = false; }
    });
    return button;
}

const views = {
    async overview() {
        const d = await api('overview');
        const stat = (label, value, sub) => el('div', { className: 'metric-card' },
            el('div', { className: 'metric-label', textContent: label }),
            el('div', { className: 'metric-value', textContent: value }),
            el('div', { className: 'metric-subtext', textContent: sub }));
        const fact = (label, value) => [el('dt', { textContent: label }), el('dd', {}, value)];
        const s = d.system;
        return [
            el('div', { className: 'stats' },
                stat('Nutzer', d.users, `${d.admins} Admin, ${d.blocked} gesperrt`),
                stat('Aktive Sitzungen', d.sessions, 'gerade gültig'),
                stat('Anmeldungen', d.logins_24h, 'letzte 24 Stunden'),
                stat('Fehlgeschlagen', d.failed_24h, 'letzte 24 Stunden')),
            el('h2', { textContent: 'System' }),
            el('dl', { className: 'facts' },
                ...fact('PocketID', s.issuer_ok ? pill(`Erreichbar, ${s.issuer_ms} ms`, 'ok') : pill('Nicht erreichbar', 'bad')),
                ...fact('Adresse', s.issuer),
                ...fact('Admin-Gruppe', s.admin_group),
                ...fact('Frontend', d.public_access ? pill('Öffentlich', 'info') : pill('Nur mit Anmeldung')),
                ...fact('Laufzeit', duration(s.uptime)),
                ...fact('Datenbank', `${Math.max(1, Math.round(s.db_bytes / 1024))} KB`),
                ...fact('Version', s.version.slice(0, 12))),
        ];
    },

    async users() {
        const rows = (await api('users')).map(u => el('tr', {},
            cell(el('strong', { textContent: u.name }), el('small', { textContent: u.email })),
            cell(u.is_admin ? pill('Admin', 'info') : pill('Nutzer')),
            cell(u.blocked ? pill('Gesperrt', 'bad') : pill('Aktiv', 'ok')),
            cell(String(u.sessions)),
            cell(date(u.last_login)),
            el('td', { className: 'actions' }, u.is_self ? 'Du' : action(u.blocked ? 'Entsperren' : 'Sperren', async () => {
                await api(`users/${encodeURIComponent(u.sub)}/block`, 'POST', { blocked: !u.blocked });
                return u.blocked ? `${u.name} ist entsperrt.` : `${u.name} ist gesperrt und abgemeldet.`;
            }, u.blocked ? null : `${u.name} sperren und überall abmelden?`))));
        return [table(['Nutzer', 'Rolle', 'Status', 'Sitzungen', 'Letzte Anmeldung', ''], rows, 'Noch keine Nutzer.')];
    },

    async sessions() {
        const rows = (await api('sessions')).map(s => el('tr', {},
            cell(el('strong', { textContent: s.name })),
            cell(browser(s.user_agent), el('small', { textContent: s.ip })),
            cell(date(s.last_seen)),
            cell(date(s.expires)),
            el('td', { className: 'actions' }, s.is_current ? 'Diese Sitzung' : action('Beenden', async () => {
                await api(`sessions/${s.id}`, 'DELETE');
                return `Sitzung von ${s.name} ist beendet.`;
            }))));
        return [table(['Nutzer', 'Gerät', 'Zuletzt aktiv', 'Läuft ab', ''], rows, 'Keine aktiven Sitzungen.')];
    },

    async audit() {
        const labels = {
            login: ['Angemeldet', 'ok'], logout: ['Abgemeldet', ''], login_failed: ['Anmeldung fehlgeschlagen', 'bad'],
            user_blocked: ['Nutzer gesperrt', 'bad'], user_unblocked: ['Nutzer entsperrt', 'ok'],
            session_ended: ['Sitzung beendet', ''], setting_changed: ['Einstellung geändert', 'info'],
        };
        const rows = (await api('audit')).map(a => el('tr', {},
            cell(date(a.ts)), cell(pill(...(labels[a.action] || [a.action]))), cell(a.actor), cell(a.detail), cell(a.ip)));
        return [table(['Zeit', 'Ereignis', 'Wer', 'Details', 'IP'], rows, 'Noch keine Einträge.')];
    },

    async settings() {
        const [s, provider] = await Promise.all([api('settings'), api('provider')]);
        const access = el('input', { type: 'checkbox', id: 'public', checked: s.public_access });
        const hours = el('input', { type: 'number', id: 'hours', min: 1, max: 720, required: true, value: s.session_hours });
        const days = el('input', { type: 'number', id: 'days', min: 1, max: 3650, required: true, value: s.audit_days });
        const name = el('input', { type: 'text', id: 'providerName', maxLength: 40, required: true, value: s.provider_name });
        const row = (input, label, text) => el('div', { className: 'setting' },
            el('div', {}, el('label', { htmlFor: input.id, textContent: label }), el('p', { textContent: text })), input);
        const form = el('form', { className: 'settings' },
            row(name, 'Name der Anmeldung', 'Steht auf der Login-Seite, zum Beispiel im Button „Mit … anmelden“.'),
            row(access, 'Frontend öffentlich zeigen', 'Jeder kann die Seiten ohne Anmeldung ansehen. Das Admin-Panel bleibt geschützt.'),
            row(hours, 'Sitzungsdauer in Stunden', 'Gilt für neue Anmeldungen. Geänderte Admin-Rechte aus PocketID greifen ebenfalls erst bei der nächsten Anmeldung.'),
            row(days, 'Protokoll aufbewahren in Tagen', 'Ältere Einträge werden automatisch gelöscht.'),
            el('button', { className: 'btn primary', type: 'submit', textContent: 'Speichern' }));
        form.addEventListener('submit', async event => {
            event.preventDefault();
            try {
                await api('settings', 'PUT', { public_access: access.checked, session_hours: Number(hours.value), audit_days: Number(days.value), provider_name: name.value });
                say('Einstellungen gespeichert.');
            } catch (error) { say(error.message, true); }
        });
        const login = providerForm(provider, async body => {
            try {
                const { changed } = await api('provider', 'PUT', body);
                if (changed) await show('settings', true);
                say(changed ? 'Gespeichert. Bleib angemeldet und teste den Login zuerst in einem privaten Fenster.' : 'Verbindung geprüft, es hat sich nichts geändert.');
            } catch (error) { say(error.message, true); }
        });
        return [
            el('h2', { textContent: 'Zugriff' }), form,
            el('h2', { textContent: 'Anmeldung über PocketID' }),
            el('p', { className: 'hint', textContent: 'Beim Speichern prüft Aurora die Werte direkt bei PocketID. Nach einer Änderung müssen sich alle anderen neu anmelden.' }),
            login,
        ];
    },
};

async function show(name, keepNotice = false) {
    active = name in views ? name : 'overview';
    if (!keepNotice) say('');
    document.querySelectorAll('[data-tab]').forEach(tab => {
        const on = tab.dataset.tab === active;
        tab.classList.toggle('active-tab', on);
        tab.setAttribute('aria-selected', on);
    });
    const requested = active;
    try {
        const content = await views[requested]();
        if (requested === active) panel.replaceChildren(...content);
    } catch (error) {
        if (requested === active) { panel.replaceChildren(); say(error.message, true); }
    }
}

document.querySelectorAll('[data-tab]').forEach(tab => tab.addEventListener('click', () => { location.hash = tab.dataset.tab; }));
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
document.getElementById('reload').addEventListener('click', () => show(active));
document.getElementById('themeBtn').addEventListener('click', () => {
    const theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = theme;
    try { localStorage.setItem('aurora-theme', theme); } catch { /* Speicher gesperrt */ }
});
show(location.hash.slice(1));
