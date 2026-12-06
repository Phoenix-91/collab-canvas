import { readFile, writeFile, access } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
for (const [target, example] of [['.env', '.env.example']]) {
  const destination = new URL(target, root);
  try {
    await access(destination);
    console.log(`${target} already exists; preserved.`);
  } catch {
    const content = (await readFile(new URL(example, root), 'utf8')).replace(
      'replace-with-at-least-32-random-characters',
      randomBytes(48).toString('hex'),
    );
    await writeFile(destination, content, { flag: 'wx' });
    console.log(`Created ${fileURLToPath(destination)} (secrets not printed).`);
  }
}
console.log('Set MONGODB_URI to your Atlas connection string in .env, then run npm run db:check.');
