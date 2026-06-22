function switchTab(event, panelId) {
    document.querySelectorAll('.tab-trigger').forEach(tab => tab.classList.remove('active-tab'));
    document.querySelectorAll('.tab-content-panel').forEach(panel => panel.classList.remove('active-panel'));
    event.target.classList.add('active-tab');
    document.getElementById(panelId).classList.add('active-panel');
}
