import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile('.env');
const backendPort = Number(process.env.PORT || 4000);
if (
  !Number.isInteger(backendPort) ||
  backendPort < 1 ||
  backendPort > 65535 ||
  backendPort === 3000
)
  throw new Error('Set PORT in .env to a valid backend port other than frontend port 3000.');
for (const port of [3000, backendPort])
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () =>
      reject(
        new Error(
          `Port ${port} is already in use. Stop the previous CollabCanvas dev session before starting another.`,
        ),
      ),
    );
    probe.listen(port, () => probe.close(resolve));
  });
const commands = [
  ['run', 'dev:client'],
  ['run', 'dev:server'],
];
const children = commands.map((args) =>
  spawn(process.execPath, [process.env.npm_execpath, ...args], { stdio: 'inherit' }),
);
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32')
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
}
for (const child of children) {
  child.on('error', (error) => {
    console.error('Unable to start a development process:', error.message);
    process.exitCode = 1;
    stop();
  });
  child.on('exit', (code) => {
    if (!stopping) {
      process.exitCode = code ?? 1;
      stop();
    }
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
