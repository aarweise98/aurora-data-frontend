const themeBtn = document.getElementById('themeBtn');
themeBtn.addEventListener('click', () => {
    document.body.setAttribute('data-theme', document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});
