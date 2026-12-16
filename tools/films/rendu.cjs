// Rend les films du jeu : node tools/films/rendu.cjs <adresse du dossier servi en http> <dossier de sortie> <noms…>
// noms : 3 … 19, 18b, rebirth, sept, pi, phi, expo, imag, treize, erreur. Il faut Playwright (Chromium) et ffmpeg.
const { chromium } = require('playwright'), fs = require('fs'), { spawn } = require('child_process');
const [, , BASE, OUT, ...names] = process.argv, FPS = 30, NUM = ['sept', 'pi', 'phi', 'expo', 'imag', 'treize', 'erreur'];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of names) {
    const big = NUM.includes(name) || parseInt(name) >= 15, [W, H] = big ? [720, 960] : [540, 720];
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(name, e.message));
    await p.goto(`${BASE}/play/manifest.webmanifest`); await p.setContent('<body></body>');
    const T = await p.evaluate(async ([base, name, W, H, num]) => { const m = await import(`${base}/tools/films/${num ? name : 'rituel'}.js`); window.F = new m.Film(W, H, name); await F.ready?.(); const e = await import(`${base}/tools/films/encre.js`); window.E = new e.Encre(W, H); window.ST = e.STYLE[name]; window.out = document.createElement('canvas'); out.width = W; out.height = H; return F.T || m.Film.T; }, [BASE, name, W, H, NUM.includes(name)]);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-profile:v', 'main', '-level', '3.1', '-preset', 'slow', '-crf', big ? '32' : '30', '-g', '60', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', `${OUT}/${name}.mp4`]); ff.stderr.on('data', (d) => console.log(String(d)));
    const N = Math.round(T.end * FPS); for (let k = 0; k < N; k += 15) { const L = await p.evaluate(([k, n, FPS]) => { const r = []; for (let i = k; i < n; i++) { const c = E.apply(F.frame(i / FPS), i / FPS, F.encre?.(i / FPS) || ST), x = out.getContext('2d'); x.drawImage(c, 0, 0); r.push(out.toDataURL('image/jpeg', 0.93).slice(23)); } return r; }, [k, Math.min(N, k + 15), FPS]); for (const d of L) if (!ff.stdin.write(Buffer.from(d, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close(); console.log(name, (fs.statSync(`${OUT}/${name}.mp4`).size / 1048576).toFixed(2), 'Mo');
  }
})();
