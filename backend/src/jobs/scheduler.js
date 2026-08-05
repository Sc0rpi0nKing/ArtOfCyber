import cron from 'node-cron';
import { prisma } from '../db/prisma.js';
import { publishPost } from '../services/publisher.service.js';

// Runs every minute, publishing any SCHEDULED post whose time has arrived.
export function startScheduler() {
  cron.schedule('* * * * *', async () => {
    const duePosts = await prisma.post.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } },
    });

    for (const post of duePosts) {
      try {
        await publishPost(post.id);
        console.log(`[scheduler] Published post ${post.id}`);
      } catch (err) {
        console.error(`[scheduler] Failed to publish post ${post.id}:`, err.message);
      }
    }
  });

  console.log('[scheduler] Scheduled post publisher started (runs every minute).');
}
