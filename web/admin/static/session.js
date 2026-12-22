// Nutzermenü im Admin-Panel.
(() => {
    const menu = document.getElementById('userDropdown');
    document.getElementById('userMenuBtn').addEventListener('click', event => {
        event.stopPropagation();
        menu.classList.toggle('show');
    });
    document.addEventListener('click', () => menu.classList.remove('show'));
    document.getElementById('logout').addEventListener('click', async () => {
        await fetch('/auth/logout', { method: 'POST', headers: { 'X-Aurora-Request': '1' } });
        location.href = '/login';
    });
    fetch('/auth/me').then(r => r.json()).then(user => {
        const parts = (user.name || '?').trim().split(/\s+/);
        document.getElementById('userAvatar').textContent = (parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase();
        document.getElementById('userName').textContent = user.name || 'Nicht angemeldet';
    });
})();
