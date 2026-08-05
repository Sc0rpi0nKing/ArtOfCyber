import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../db/prisma.js';
import { getValidAccessToken } from './token.service.js';
import { registerImageUpload, uploadImageBinary, createPost } from './linkedin.service.js';

// Publishes a single Post record to LinkedIn and updates its status accordingly.
// Shared by the "publish now" route and the scheduled-post cron job so both paths
// stay in sync.
export async function publishPost(postId) {
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    include: { user: true },
  });

  if (post.status === 'PUBLISHED') {
    return post;
  }

  try {
    const accessToken = await getValidAccessToken(post.userId);
    const authorUrn = `urn:li:person:${post.user.linkedInSub}`;

    let imageUrn;
    if (post.imagePath) {
      const absolutePath = path.resolve(post.imagePath);
      const buffer = await fs.readFile(absolutePath);
      const { uploadUrl, image } = await registerImageUpload(accessToken, authorUrn);
      await uploadImageBinary(uploadUrl, accessToken, buffer);
      imageUrn = image;
    }

    const linkedInPostUrn = await createPost(accessToken, {
      authorUrn,
      commentary: post.content,
      imageUrn,
      linkUrl: imageUrn ? undefined : post.linkUrl,
      visibility: post.visibility,
    });

    return prisma.post.update({
      where: { id: post.id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        linkedInPostUrn,
        errorMessage: null,
      },
    });
  } catch (err) {
    const message = err.response?.data?.message ?? err.message ?? 'Unknown error publishing to LinkedIn';
    await prisma.post.update({
      where: { id: post.id },
      data: { status: 'FAILED', errorMessage: message },
    });
    throw err;
  }
}
