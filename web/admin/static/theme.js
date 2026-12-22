// Gleiche Wahl wie im Frontend (src/context/ThemeContext.jsx).
try { document.body.dataset.theme = localStorage.getItem('aurora-theme') === 'dark' ? 'dark' : 'light'; } catch { /* Speicher gesperrt */ }
