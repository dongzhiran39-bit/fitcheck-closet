import { spawn } from 'node:child_process';
const children = [spawn(process.execPath, ['--watch', 'server/index.js'], { stdio: 'inherit', env: process.env }), spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' })];
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { children.forEach(c => c.kill(signal)); process.exit(); });
children.forEach(c => c.on('exit', code => { children.forEach(other => other.kill()); process.exit(code || 0); }));
