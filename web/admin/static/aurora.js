// Polarlicht aus Datensäulen: Jede Säule ist ein Messwert, zusammen ergeben sie den Vorhang.
(() => {
    const canvas = document.getElementById('aurora');
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const STEP = 10, BAR = 6;

    // Farbverlauf einmal vorbereiten und pro Säule nur strecken.
    function strip(stops) {
        const c = Object.assign(document.createElement('canvas'), { width: 1, height: 256 });
        const g = c.getContext('2d'), fill = g.createLinearGradient(0, 0, 0, 256);
        stops.forEach(([at, color]) => fill.addColorStop(at, color));
        g.fillStyle = fill;
        g.fillRect(0, 0, 1, 256);
        return c;
    }
    const curtains = [
        { base: .47, sway: .07, tall: .40, speed: .10, phase: 2.1, alpha: .5,
          strip: strip([[0, 'rgba(112,0,255,0)'], [.45, 'rgba(98,76,240,.45)'], [.85, 'rgba(0,120,212,.7)'], [1, 'rgba(0,200,240,.9)']]) },
        { base: .60, sway: .09, tall: .46, speed: .16, phase: 0, alpha: .95,
          strip: strip([[0, 'rgba(0,120,212,0)'], [.4, 'rgba(0,150,220,.3)'], [.8, 'rgba(60,205,205,.7)'], [1, 'rgba(143,227,192,1)']]) },
    ];

    let width, height;
    function resize() {
        const ratio = Math.min(devicePixelRatio || 1, 2);
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw(12);
    }

    function draw(t) {
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = '#2d5573';
        ctx.setLineDash([1, 7]);
        ctx.beginPath();
        for (let i = 1; i < 6; i++) { const y = Math.round(height * i * .125) + .5; ctx.moveTo(0, y); ctx.lineTo(width, y); }
        ctx.stroke();

        for (const c of curtains) {
            const s = t * c.speed;
            for (let x = 2; x < width; x += STEP) {
                const u = x / Math.max(width, 700) * 6;
                const y = height * (c.base + c.sway * (Math.sin(u * .9 + c.phase + s) + .5 * Math.sin(u * 2.1 - s * 1.4 + c.phase)) );
                const ripple = .5 + .5 * Math.sin(u * 7.3 + s * 3 + c.phase) * Math.sin(u * 3.1 - s * 2);
                const tall = height * c.tall * (.35 + .65 * ripple);
                ctx.globalAlpha = c.alpha * (.35 + .65 * (.5 + .5 * Math.sin(u * 1.3 - s * 1.7 + c.phase)));
                ctx.drawImage(c.strip, x, y - tall, BAR, tall);
            }
        }
        ctx.globalAlpha = 1;
    }

    let last = 0;
    function loop(now) {
        if (still.matches) return;
        if (now - last > 33) { last = now; draw(12 + now / 1000); }
        requestAnimationFrame(loop);
    }
    addEventListener('resize', resize);
    still.addEventListener('change', () => requestAnimationFrame(loop));
    resize();
    requestAnimationFrame(loop);
})();
