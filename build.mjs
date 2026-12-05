import { execSync } from 'node:child_process';
import fs from 'node:fs';
execSync('npx esbuild src/main.jsx --bundle --minify --format=iife --target=es2019 --define:process.env.NODE_ENV=\\"production\\" --outfile=dist/app.js --log-level=warning', { stdio: 'inherit' });
execSync('npx tailwindcss -i src/in.css -o dist/app.css --minify', { stdio: 'pipe' });
const js = fs.readFileSync('dist/app.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('dist/app.css', 'utf8');
const html = fs.readFileSync('template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', html.length, 'bytes');
