import { createServer } from 'node:http';
import { setServers } from 'node:dns';
import { mkdir } from 'node:fs/promises';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { uploadDir } from './config/uploads.js';
import { createApp } from './app.js';
import { createRealtimeServer } from '../websocket/index.js';

const http = createServer();
const io = createRealtimeServer();
const app = createApp(io);
http.on('request', app);
// Attach after Express so Socket.IO can handle its own HTTP polling requests.
io.attach(http);
try {
  if (env.MONGODB_DNS_SERVERS?.trim()) {
    setServers(env.MONGODB_DNS_SERVERS.split(',').map((server) => server.trim()));
  }
  await mkdir(uploadDir, { recursive: true });
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(env.PORT, () => {
      http.off('error', reject);
      resolve();
    });
  });
  console.log(`CollabCanvas API listening on http://localhost:${env.PORT}`);
} catch (error) {
  console.error(
    error instanceof mongoose.Error.MongooseServerSelectionError
      ? 'Backend startup failed: cannot connect to MongoDB. Check MONGODB_URI, Atlas database credentials, and the Atlas IP access list.'
      : 'Backend startup failed. Check the port, configuration, and upload directory permissions.',
  );
  io.close();
  await mongoose.disconnect();
  process.exit(1);
}
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    const timeout = setTimeout(() => process.exit(1), 10000).unref();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    await mongoose.disconnect();
    clearTimeout(timeout);
    process.exit(0);
  });
