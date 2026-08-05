import fs from 'node:fs';
import path from 'node:path';
import { app } from './app.js';
import { env } from './config/env.js';
import { startScheduler } from './jobs/scheduler.js';

const uploadDir = path.resolve('uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.listen(env.port, () => {
  console.log(`ArtOfCyber backend listening on http://localhost:${env.port}`);
  startScheduler();
});
