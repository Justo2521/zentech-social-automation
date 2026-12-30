import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execFileSync } from 'child_process';
import { OAuth2Client } from 'google-auth-library';
import { fetchWithAuth as fetchGbpWithAuth, GBP_CONFIG } from '../gbp_client.mjs';
import { isR2Configured, loadXTokensFromR2, saveXTokensToR2 } from './r2_storage.mjs';

const FAILED_DIR = path.resolve('social_ops/queue/failed');
const PUBLISH_LOG = path.resolve('social_ops/state/publish_log.json');
const X_CADENCE_STATE = path.resolve('social_ops/state/x_cadence_state.json');
fs.mkdirSync(FAILED_DIR, { recursive: true });
fs.mkdirSync(path.dirname(PUBLISH_LOG), { recursive: true });

export const BUFFER_CHANNELS = {
  linkedin: '6b2c398b01be4a856cd002ff', // LinkedIn Personal (Zentech Electronics Kenya)
  tiktok: '6b2bdf5801be4a856cc8e0de',   // TikTok (@zentechelectronicskenya)
  substack: '6b2c3c3001be4a856cd02986', // Substack (Zentech Electronics Kenya)
  pinterest: '6b339b1eff36e1dda227a4a2', // Pinterest (@Zentechelectronics)
};

function appendPublishLog(entry) {
  const log = fs.existsSync(PUBLISH_LOG) ? JSON.parse(fs.readFileSync(PUBLISH_LOG, 'utf8')) : { posts: [] };
  log.posts.push(entry);
  fs.writeFileSync(PUBLISH_LOG, JSON.stringify(log, null, 2));
}

function recordFailure(channel, refCode, errorMsg, payload = {}) {
  const file = path.join(FAILED_DIR, `failed_${Date.now()}_${channel}.json`);
  fs.writeFileSync(file, JSON.stringify({ failedAt: new Date().toISOString(), channel, refCode, error: errorMsg, payload }, null, 2));
  return file;
}

// 1. BUFFER API (LinkedIn Personal, TikTok, Substack, Pinterest)
export async function publishToBufferChannel({ channel, text, imageUrl, imageUrls, altText, firstComment, pinterestMeta, tiktokMeta, schedulingType = 'automatic', refCode, trendAngle, format }, { dryRun = true } = {}) {
  const channelId = BUFFER_CHANNELS[channel];
  if (!channelId) return { ok: false, error: `Unknown Buffer channel: ${channel}` };
  const resolvedImages = Array.isArray(imageUrls) && imageUrls.length > 0
    ? imageUrls.slice(0, 10)
    : imageUrl
      ? [imageUrl]
      : [];
  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel,
      id: `dry_${channel}`,
      assetCount: resolvedImages.length,
      hasFirstComment: Boolean(firstComment),
      pinterestMeta: pinterestMeta || null,
      tiktokMeta: tiktokMeta || null,
    };
  }

  try {
    const token = process.env.BUFFER_API_KEY;
    if (!token) throw new Error('BUFFER_API_KEY missing in .env');

    const input = {
      channelId,
      text,
      schedulingType,
      mode: 'shareNow',
    };
    if (resolvedImages.length > 0) {
      input.assets = resolvedImages.map((url, idx) => ({
        image: {
          url,
          metadata: {
            altText: (Array.isArray(altText) ? altText[idx] : altText || text || '').slice(0, 120),
          },
        },
      }));
    }
    if (channel === 'linkedin' && firstComment) {
      input.metadata = { linkedin: { firstComment } };
    }
    if (channel === 'pinterest' && pinterestMeta) {
      input.metadata = {
        pinterest: {
          boardServiceId: pinterestMeta.boardServiceId,
          title: String(pinterestMeta.title || '').slice(0, 100),
          url: pinterestMeta.url,
        },
      };
    }
    if (channel === 'tiktok' && tiktokMeta) {
      const tt = {
        isAiGenerated: Boolean(tiktokMeta.isAiGenerated ?? false),
      };
      if (tiktokMeta.title) {
        tt.title = String(tiktokMeta.title).slice(0, 90);
      }
      input.metadata = { ...(input.metadata || {}), tiktok: tt };
    }

    const mutation = `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id status schedulingType externalLink } }
        ... on MutationError { message }
      }
    }`;

    const sendMutation = async (payloadInput) => {
      const res = await fetch('https://api.buffer.com/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: mutation, variables: { input: payloadInput } }),
        signal: AbortSignal.timeout(25000),
      });
      return res.json();
    };

    let json = await sendMutation(input);
    let post = json?.data?.createPost?.post;
    let errMsg = json?.data?.createPost?.message || json?.errors?.[0]?.message;

    // Buffer Free plan blocks LinkedIn firstComment — auto-retry cleanly without firstComment
    if (!post?.id && channel === 'linkedin' && /first comment requires a paid plan/i.test(errMsg || '') && input.metadata?.linkedin?.firstComment) {
      const fallbackInput = { ...input };
      delete fallbackInput.metadata;
      json = await sendMutation(fallbackInput);
      post = json?.data?.createPost?.post;
      errMsg = json?.data?.createPost?.message || json?.errors?.[0]?.message;
    }
    if (!post?.id) throw new Error(errMsg || JSON.stringify(json));

    const entry = { publishedAt: new Date().toISOString(), channel, refCode, trendAngle, format, id: post.id, schedulingType: post.schedulingType, externalLink: post.externalLink || null };
    appendPublishLog(entry);
    return { ok: true, entry, needsPhoneTap: post.schedulingType === 'notification' };
  } catch (err) {
    const failedFile = recordFailure(channel, refCode, err.message, { text });
    return { ok: false, error: err.message, failedFile };
  }
}

// 2. FACEBOOK PAGE (Direct Permanent Meta System User Token — Single Photo, Multi-Photo, Text, Auto First Comment)
async function uploadFacebookPhoto({ pageId, pageToken, filePath = null, imageUrl = null, published = true, caption = null }) {
  const endpoint = `https://graph.facebook.com/v22.0/${pageId}/photos`;
  if (filePath) {
    const abs = path.resolve(filePath);
    if (!fs.existsSync(abs)) throw new Error(`Facebook photo not found: ${abs}`);
    const form = new FormData();
    const buf = fs.readFileSync(abs);
    const ext = path.extname(abs).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    form.append('source', new Blob([buf], { type: mime }), path.basename(abs));
    form.append('published', published ? 'true' : 'false');
    if (caption && published) form.append('caption', caption);
    form.append('access_token', pageToken);
    const res = await fetch(endpoint, { method: 'POST', body: form });
    const data = await res.json();
    if (!data.id) throw new Error(`FB photo upload failed (${path.basename(abs)}): ${JSON.stringify(data)}`);
    return data;
  }
  const body = { url: imageUrl, published, access_token: pageToken };
  if (caption && published) body.caption = caption;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.id) throw new Error(`FB photo URL upload failed: ${JSON.stringify(data)}`);
  return data;
}

export async function publishToFacebookPage(
  { text, imageUrl = null, imagePath = null, imagePaths = null, imageUrls = null, firstComment = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  const multiLocal = Array.isArray(imagePaths) && imagePaths.length >= 2 ? imagePaths : null;
  const multiRemote = !multiLocal && Array.isArray(imageUrls) && imageUrls.length >= 2 ? imageUrls : null;
  const singleLocal = !multiLocal && (imagePath || (Array.isArray(imagePaths) && imagePaths.length === 1 ? imagePaths[0] : null));
  const singleRemote = !multiLocal && !multiRemote && !singleLocal && (imageUrl || (Array.isArray(imageUrls) && imageUrls.length === 1 ? imageUrls[0] : null));

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel: 'facebook',
      id: `dry_fb_${Date.now()}`,
      mediaMode: multiLocal ? `multi_local(${multiLocal.length})` : multiRemote ? `multi_url(${multiRemote.length})` : singleLocal ? 'single_local' : singleRemote ? 'single_url' : 'text_only',
      hasFirstComment: Boolean(firstComment),
    };
  }
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const pageId = process.env.FB_PAGE_ID;
    if (!token || !pageId) throw new Error('META_SYSTEM_USER_TOKEN or FB_PAGE_ID missing');

    // Exchange System User Token for the Page Access Token
    const ptRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`);
    const ptData = await ptRes.json();
    const pageToken = ptData.access_token || token;

    let postId = null;

    if (multiLocal || multiRemote) {
      const items = multiLocal || multiRemote;
      const mediaIds = [];
      for (const item of items.slice(0, 6)) {
        const up = await uploadFacebookPhoto({
          pageId,
          pageToken,
          filePath: multiLocal ? item : null,
          imageUrl: multiRemote ? item : null,
          published: false,
        });
        mediaIds.push({ media_fbid: up.id });
      }
      const res = await fetch(`https://graph.facebook.com/v22.0/${pageId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          attached_media: mediaIds,
          access_token: pageToken,
        }),
      });
      const data = await res.json();
      if (!data.id) throw new Error('FB multi-photo feed post failed: ' + JSON.stringify(data));
      postId = data.id;
    } else if (singleLocal || singleRemote) {
      const data = await uploadFacebookPhoto({
        pageId,
        pageToken,
        filePath: singleLocal || null,
        imageUrl: singleRemote || null,
        published: true,
        caption: text,
      });
      postId = data.post_id || data.id;
    } else {
      const res = await fetch(`https://graph.facebook.com/v22.0/${pageId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, access_token: pageToken }),
      });
      const data = await res.json();
      if (!data.id) throw new Error('FB text post failed: ' + JSON.stringify(data));
      postId = data.id;
    }

    // Auto First Comment (keeps main caption 100% link-free for max organic reach)
    let firstCommentId = null;
    let firstCommentError = null;
    if (firstComment && postId) {
      try {
        await new Promise(r => setTimeout(r, 2500));
        const cRes = await fetch(`https://graph.facebook.com/v22.0/${postId}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: firstComment, access_token: pageToken }),
        });
        const cData = await cRes.json();
        if (cData.id) firstCommentId = cData.id;
        else firstCommentError = JSON.stringify(cData);
      } catch (ce) {
        firstCommentError = ce.message;
      }
    }

    const permalink = `https://www.facebook.com/${postId}`;
    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'facebook',
      refCode,
      trendAngle,
      format,
      id: postId,
      permalink,
      firstCommentId,
      firstCommentError,
    };
    appendPublishLog(entry);
    return { ok: true, entry, permalink, firstCommentId, firstCommentError };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('facebook', refCode, err.message) };
  }
}

// 2b. FACEBOOK PAGE PHOTO STORY (2-Step: Unpublished Photo -> /{pageId}/photo_stories)
export async function publishToFacebookStory(
  { imagePath = null, imageUrl = null, refCode, trendAngle = 'story', format = 'photo-story-9x16' },
  { dryRun = true } = {}
) {
  if (dryRun) {
    return { ok: true, dryRun: true, channel: 'facebook_story', id: `dry_fb_story_${Date.now()}` };
  }
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const pageId = process.env.FB_PAGE_ID;
    if (!token || !pageId) throw new Error('META_SYSTEM_USER_TOKEN or FB_PAGE_ID missing');
    if (!imagePath && !imageUrl) throw new Error('Facebook Story requires imagePath or imageUrl');

    const ptRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`);
    const ptData = await ptRes.json();
    const pageToken = ptData.access_token || token;

    // Step 1: Upload fresh unpublished photo (single-use rule)
    const up = await uploadFacebookPhoto({
      pageId,
      pageToken,
      filePath: imagePath,
      imageUrl: imagePath ? null : imageUrl,
      published: false,
    });

    // Step 2: Publish as Page Photo Story
    const stRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}/photo_stories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photo_id: up.id, access_token: pageToken }),
    });
    const stData = await stRes.json();
    if (!stData.success && !stData.post_id && !stData.id) {
      throw new Error(`FB photo_stories failed: ${JSON.stringify(stData)}`);
    }

    const storyId = stData.post_id || stData.id || up.id;
    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'facebook_story',
      refCode,
      trendAngle,
      format,
      id: storyId,
      photoId: up.id,
    };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('facebook_story', refCode, err.message) };
  }
}

// 3. INSTAGRAM BUSINESS (Direct Permanent Meta System User Token — Single, Carousel, Stories + Auto First Comment)
async function waitForIgContainer(containerId, token, maxAttempts = 12) {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 2500));
    try {
      const sRes = await fetch(`https://graph.facebook.com/v22.0/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(token)}`);
      const sData = await sRes.json();
      if (sData.status_code === 'FINISHED') return true;
      if (sData.status_code === 'ERROR' || sData.status_code === 'EXPIRED') {
        throw new Error(`IG container ${containerId} failed: ${JSON.stringify(sData)}`);
      }
    } catch (e) {
      if (String(e.message).startsWith('IG container ')) throw e;
    }
  }
  return true;
}

export async function publishToInstagram(
  { text = '', imageUrl = null, imageUrls = null, altText = null, altTexts = null, firstComment = null, mediaType = 'FEED', refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  const isStory = mediaType === 'STORIES';
  const isCarousel = !isStory && Array.isArray(imageUrls) && imageUrls.length >= 2;
  const singleUrl = imageUrl || (Array.isArray(imageUrls) && imageUrls.length === 1 ? imageUrls[0] : null);

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel: 'instagram',
      id: `dry_ig_${Date.now()}`,
      mode: isStory ? 'STORIES' : isCarousel ? `CAROUSEL(${imageUrls.length})` : 'SINGLE',
      hasFirstComment: Boolean(firstComment && !isStory),
    };
  }
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const igId = process.env.IG_USER_ID;
    if (!token || !igId) throw new Error('META_SYSTEM_USER_TOKEN or IG_USER_ID missing');

    let creationId = null;

    if (isStory) {
      if (!singleUrl) throw new Error('Instagram Story requires imageUrl');
      const cRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: singleUrl, media_type: 'STORIES', access_token: token }),
      });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('IG story container failed: ' + JSON.stringify(cData));
      await waitForIgContainer(cData.id, token);
      creationId = cData.id;
    } else if (isCarousel) {
      const childIds = [];
      const slides = imageUrls.slice(0, 10);
      for (let i = 0; i < slides.length; i++) {
        const body = {
          image_url: slides[i],
          is_carousel_item: true,
          access_token: token,
        };
        const slideAlt = Array.isArray(altTexts) ? altTexts[i] : null;
        if (slideAlt) body.alt_text = String(slideAlt).slice(0, 900);
        const cr = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const cd = await cr.json();
        if (!cd.id) throw new Error(`IG carousel child ${i + 1} failed: ` + JSON.stringify(cd));
        await waitForIgContainer(cd.id, token);
        childIds.push(cd.id);
      }

      const parentRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'CAROUSEL',
          children: childIds.join(','),
          caption: text,
          access_token: token,
        }),
      });
      const parentData = await parentRes.json();
      if (!parentData.id) throw new Error('IG carousel parent failed: ' + JSON.stringify(parentData));
      await waitForIgContainer(parentData.id, token);
      creationId = parentData.id;
    } else {
      if (!singleUrl) throw new Error('Instagram requires an imageUrl');
      const body = { image_url: singleUrl, caption: text, access_token: token };
      if (altText) body.alt_text = String(altText).slice(0, 900);
      const cRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('IG container failed: ' + JSON.stringify(cData));
      await waitForIgContainer(cData.id, token);
      creationId = cData.id;
    }

    const pRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: creationId, access_token: token }),
    });
    const pData = await pRes.json();
    if (!pData.id) throw new Error('IG publish failed: ' + JSON.stringify(pData));

    // Fetch real permalink
    let permalink = null;
    try {
      const pmRes = await fetch(`https://graph.facebook.com/v22.0/${pData.id}?fields=permalink&access_token=${encodeURIComponent(token)}`);
      const pmData = await pmRes.json();
      if (pmData.permalink) permalink = pmData.permalink;
    } catch {}

    // Auto first comment on Feed posts
    let firstCommentId = null;
    let firstCommentError = null;
    if (firstComment && !isStory && pData.id) {
      try {
        await new Promise(r => setTimeout(r, 2500));
        const cmRes = await fetch(`https://graph.facebook.com/v22.0/${pData.id}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: firstComment, access_token: token }),
        });
        const cmData = await cmRes.json();
        if (cmData.id) firstCommentId = cmData.id;
        else firstCommentError = JSON.stringify(cmData);
      } catch (ce) {
        firstCommentError = ce.message;
      }
    }

    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'instagram',
      refCode,
      trendAngle,
      format,
      id: pData.id,
      permalink,
      firstCommentId,
      firstCommentError,
    };
    appendPublishLog(entry);
    return { ok: true, entry, permalink, firstCommentId, firstCommentError };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('instagram', refCode, err.message) };
  }
}

// 3b. INSTAGRAM REELS (Direct Meta Graph API — media_type=REELS + Auto First Comment)
export async function publishReelToInstagram(
  { videoUrl, text = '', shareToFeed = true, firstComment = null, refCode, trendAngle = 'fast-cut-reel', format = 'ig-reel-9x16' },
  { dryRun = true } = {}
) {
  if (dryRun) {
    return { ok: true, dryRun: true, channel: 'instagram_reel', id: `dry_ig_reel_${Date.now()}` };
  }
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const igId = process.env.IG_USER_ID;
    if (!token || !igId) throw new Error('META_SYSTEM_USER_TOKEN or IG_USER_ID missing');
    if (!videoUrl) throw new Error('Instagram Reel requires videoUrl');

    const cRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'REELS',
        video_url: videoUrl,
        caption: text,
        share_to_feed: shareToFeed,
        access_token: token,
      }),
    });
    const cData = await cRes.json();
    if (!cData.id) throw new Error('IG Reel container failed: ' + JSON.stringify(cData));

    // Poll until FINISHED (videos can take 15-45s)
    await waitForIgContainer(cData.id, token, 25);

    const pRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: cData.id, access_token: token }),
    });
    const pData = await pRes.json();
    if (!pData.id) throw new Error('IG Reel publish failed: ' + JSON.stringify(pData));

    let permalink = null;
    try {
      const pmRes = await fetch(`https://graph.facebook.com/v22.0/${pData.id}?fields=permalink&access_token=${encodeURIComponent(token)}`);
      const pmData = await pmRes.json();
      if (pmData.permalink) permalink = pmData.permalink;
    } catch {}

    let firstCommentId = null;
    let firstCommentError = null;
    if (firstComment && pData.id) {
      try {
        await new Promise(r => setTimeout(r, 2500));
        const cmRes = await fetch(`https://graph.facebook.com/v22.0/${pData.id}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: firstComment, access_token: token }),
        });
        const cmData = await cmRes.json();
        if (cmData.id) firstCommentId = cmData.id;
        else firstCommentError = JSON.stringify(cmData);
      } catch (ce) {
        firstCommentError = ce.message;
      }
    }

    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'instagram_reel',
      refCode,
      trendAngle,
      format,
      id: pData.id,
      permalink,
      firstCommentId,
      firstCommentError,
    };
    appendPublishLog(entry);
    return { ok: true, entry, permalink, firstCommentId, firstCommentError };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('instagram_reel', refCode, err.message) };
  }
}

// 4. META THREADS (Direct Threads API — Text, Single Image, Carousel, Poll, Topic Tag, Replies)
function sanitizeThreadsTopicTag(tag) {
  if (!tag) return null;
  const clean = String(tag).replace(/[.&\\r\\n#]/g, '').trim().slice(0, 50);
  return clean || null;
}

async function waitForThreadsContainer(containerId, token, maxAttempts = 8) {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 2500));
    try {
      const sRes = await fetch(`https://graph.threads.net/v1.0/${containerId}?fields=status,error_message&access_token=${encodeURIComponent(token)}`);
      const sData = await sRes.json();
      if (sData.status === 'FINISHED') return true;
      if (sData.status === 'ERROR') throw new Error(`Threads container error: ${sData.error_message || JSON.stringify(sData)}`);
    } catch (e) {
      if (String(e.message).startsWith('Threads container error:')) throw e;
    }
  }
  return true;
}

export async function publishToThreads(
  { text, imageUrl = null, imageUrls = null, pollOptions = null, topicTag = null, replyToId = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  const isCarousel = Array.isArray(imageUrls) && imageUrls.length >= 2;
  const isPoll = !imageUrl && !isCarousel && Array.isArray(pollOptions) && pollOptions.length >= 2;
  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel: 'threads',
      id: `dry_threads_${Date.now()}`,
      mediaType: isCarousel ? 'CAROUSEL' : (imageUrl ? 'IMAGE' : 'TEXT'),
      isPoll,
      topicTag: sanitizeThreadsTopicTag(topicTag),
      replyToId,
    };
  }
  try {
    const token = process.env.THREADS_TOKEN;
    const uid = process.env.THREADS_USER_ID;
    if (!token || !uid) throw new Error('THREADS_TOKEN or THREADS_USER_ID missing');

    const cleanTag = sanitizeThreadsTopicTag(topicTag);
    let containerId = null;

    if (isCarousel) {
      const childIds = [];
      for (const url of imageUrls.slice(0, 10)) {
        const childParams = new URLSearchParams({
          media_type: 'IMAGE',
          image_url: url,
          is_carousel_item: 'true',
          access_token: token,
        });
        const cr = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: childParams });
        const cd = await cr.json();
        if (!cd.id) throw new Error('Threads carousel child failed: ' + JSON.stringify(cd));
        childIds.push(cd.id);
      }
      await new Promise(r => setTimeout(r, 3000));
      const parentParams = new URLSearchParams({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        text: text.slice(0, 495),
        access_token: token,
      });
      if (cleanTag) parentParams.set('topic_tag', cleanTag);
      if (replyToId) parentParams.set('reply_to_id', replyToId);

      const cRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: parentParams });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('Threads carousel parent failed: ' + JSON.stringify(cData));
      containerId = cData.id;
    } else {
      const params = new URLSearchParams({
        media_type: imageUrl ? 'IMAGE' : 'TEXT',
        text: text.slice(0, 495),
        access_token: token,
      });
      if (imageUrl) params.set('image_url', imageUrl);
      if (cleanTag) params.set('topic_tag', cleanTag);
      if (replyToId) params.set('reply_to_id', replyToId);
      if (isPoll) {
        const keys = ['option_a', 'option_b', 'option_c', 'option_d'];
        const pollObj = {};
        pollOptions.slice(0, 4).forEach((opt, idx) => {
          pollObj[keys[idx]] = String(opt).trim().slice(0, 25);
        });
        params.set('poll_attachment', JSON.stringify(pollObj));
      }

      const cRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: params });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('Threads container failed: ' + JSON.stringify(cData));
      containerId = cData.id;
    }

    await waitForThreadsContainer(containerId, token, isCarousel ? 10 : 5);
    const pRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads_publish`, {
      method: 'POST',
      body: new URLSearchParams({ creation_id: containerId, access_token: token }),
    });
    const pData = await pRes.json();
    if (!pData.id) throw new Error('Threads publish failed: ' + JSON.stringify(pData));

    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'threads',
      refCode,
      trendAngle,
      format,
      id: pData.id,
      mediaType: isCarousel ? 'CAROUSEL' : (imageUrl ? 'IMAGE' : 'TEXT'),
      isPoll,
      topicTag: cleanTag,
      replyToId,
    };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('threads', refCode, err.message, { text }) };
  }
}

export async function publishThreadChainToThreads(
  { posts, imageUrl = null, imageUrls = null, pollOptions = null, topicTag = null, linkReply = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { ok: false, error: 'publishThreadChainToThreads requires non-empty posts array' };
  }
  const postedIds = [];
  let prevId = null;

  for (let i = 0; i < posts.length; i++) {
    const res = await publishToThreads(
      {
        text: posts[i],
        imageUrl: i === 0 ? imageUrl : null,
        imageUrls: i === 0 ? imageUrls : null,
        pollOptions: i === 0 ? pollOptions : null,
        topicTag: i === 0 ? topicTag : null,
        replyToId: prevId,
        refCode: `${refCode}_P${i + 1}`,
        trendAngle,
        format,
      },
      { dryRun }
    );
    if (!res.ok) return { ok: false, error: `Threads post ${i + 1} failed: ${res.error}`, postedIds };
    prevId = res.entry?.id || res.id;
    postedIds.push(prevId);
    if (!dryRun && i < posts.length - 1) await new Promise(r => setTimeout(r, 2000));
  }

  let linkReplyId = null;
  if (linkReply) {
    if (!dryRun) await new Promise(r => setTimeout(r, 2000));
    const linkRes = await publishToThreads(
      {
        text: linkReply,
        replyToId: prevId,
        refCode: `${refCode}_LINK`,
        trendAngle,
        format: `${format}_LINK_REPLY`,
      },
      { dryRun }
    );
    if (linkRes.ok) {
      linkReplyId = linkRes.entry?.id || linkRes.id;
      postedIds.push(linkReplyId);
    } else {
      console.warn(`[Threads Link Reply Warning] ${linkRes.error}`);
    }
  }

  return { ok: true, dryRun, postedIds, rootId: postedIds[0], linkReplyId };
}

// 5. BLUESKY (Direct AT Protocol — Rich Link Cards, Multi-Image + Alt Text, Auto Facets, Native Threads)
function buildBlueskyFacets(text, linkDisplay = null, linkUrl = null) {
  const enc = new TextEncoder();
  const facets = [];
  const usedRanges = [];

  const byteOffset = (charIdx) => enc.encode(text.slice(0, charIdx)).length;
  const overlaps = (s, e) => usedRanges.some(([rs, re]) => s < re && e > rs);

  if (linkDisplay && linkUrl && text.includes(linkDisplay)) {
    const idx = text.indexOf(linkDisplay);
    const byteStart = byteOffset(idx);
    const byteEnd = byteStart + enc.encode(linkDisplay).length;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: linkUrl }],
    });
    usedRanges.push([byteStart, byteEnd]);
  }

  // Auto-detect https:// URLs in text
  const urlRe = /https?:\/\/[^\s)>,]+/g;
  let m;
  while ((m = urlRe.exec(text)) !== null) {
    const raw = m[0].replace(/[.,;:!?]+$/, '');
    const byteStart = byteOffset(m.index);
    const byteEnd = byteStart + enc.encode(raw).length;
    if (!overlaps(byteStart, byteEnd)) {
      facets.push({
        index: { byteStart, byteEnd },
        features: [{ $type: 'app.bsky.richtext.facet#link', uri: raw }],
      });
      usedRanges.push([byteStart, byteEnd]);
    }
  }

  // Auto-detect #Hashtags (Bluesky Discovery & Custom Feeds)
  const tagRe = /(^|[\s(])#([A-Za-z][A-Za-z0-9_]{1,40})\b/g;
  while ((m = tagRe.exec(text)) !== null) {
    const hashIdx = m.index + m[1].length;
    const tagStr = `#${m[2]}`;
    const byteStart = byteOffset(hashIdx);
    const byteEnd = byteStart + enc.encode(tagStr).length;
    if (!overlaps(byteStart, byteEnd)) {
      facets.push({
        index: { byteStart, byteEnd },
        features: [{ $type: 'app.bsky.richtext.facet#tag', tag: m[2] }],
      });
      usedRanges.push([byteStart, byteEnd]);
    }
  }

  facets.sort((a, b) => a.index.byteStart - b.index.byteStart);
  return facets;
}

async function createBlueskySession() {
  const handle = (process.env.BSKY_HANDLE || '').replace(/^https?:\/\/bsky\.app\/profile\//i, '').replace(/^@/, '').trim();
  const pass = (process.env.BSKY_APP_PASSWORD || '').trim();
  if (!handle || !pass) throw new Error('BSKY_HANDLE or BSKY_APP_PASSWORD missing');

  const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: handle, password: pass }),
  });
  const sess = await sessRes.json();
  if (!sess.accessJwt) throw new Error('Bluesky login failed: ' + JSON.stringify(sess));
  return sess;
}

async function uploadBlueskyImageBlob(accessJwt, localPath, maxDim = 1400, quality = 85) {
  const abs = path.resolve(localPath);
  if (!fs.existsSync(abs)) throw new Error(`Bluesky image not found: ${abs}`);
  const { data, info } = await sharp(abs)
    .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  const bRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.uploadBlob', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessJwt}`, 'Content-Type': 'image/jpeg' },
    body: data,
  });
  const bJson = await bRes.json();
  if (!bJson.blob) throw new Error('Bluesky uploadBlob failed: ' + JSON.stringify(bJson));
  return { blob: bJson.blob, width: info.width, height: info.height };
}

export async function publishToBluesky(
  {
    text,
    linkDisplay = null,
    linkUrl = null,
    localImagePath = null,
    altText = null,
    localImages = null,
    linkCard = null,
    reply = null,
    session = null,
    refCode,
    trendAngle,
    format,
  },
  { dryRun = true } = {}
) {
  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel: 'bluesky',
      id: `dry_bsky_${Date.now()}`,
      uri: `at://did:plc:dry/app.bsky.feed.post/dry_${Date.now()}`,
      cid: `bafydry${Date.now()}`,
      hasLinkCard: Boolean(linkCard),
      imageCount: Array.isArray(localImages) ? localImages.length : (localImagePath ? 1 : 0),
    };
  }
  try {
    const sess = session || await createBlueskySession();

    let embed;
    const imgList = Array.isArray(localImages) && localImages.length > 0
      ? localImages
      : (localImagePath ? [{ path: localImagePath, alt: altText || text }] : []);

    if (imgList.length > 0) {
      const uploaded = [];
      for (const item of imgList.slice(0, 4)) {
        const imgPath = typeof item === 'string' ? item : item.path;
        const imgAlt = (typeof item === 'string' ? (altText || text) : (item.alt || altText || text)).slice(0, 1000);
        const up = await uploadBlueskyImageBlob(sess.accessJwt, imgPath, 1400, 85);
        uploaded.push({
          alt: imgAlt,
          image: up.blob,
          aspectRatio: { width: up.width, height: up.height },
        });
      }
      embed = { $type: 'app.bsky.embed.images', images: uploaded };
    } else if (linkCard && linkCard.uri) {
      const external = {
        uri: linkCard.uri,
        title: String(linkCard.title || 'Zentech Electronics Kenya').slice(0, 120),
        description: String(linkCard.description || 'Verified tech and electronics in Nairobi CBD.').slice(0, 240),
      };
      if (linkCard.thumbPath && fs.existsSync(path.resolve(linkCard.thumbPath))) {
        const upThumb = await uploadBlueskyImageBlob(sess.accessJwt, linkCard.thumbPath, 1000, 82);
        external.thumb = upThumb.blob;
      }
      embed = { $type: 'app.bsky.embed.external', external };
    }

    const cleanText = String(text).slice(0, 300);
    const facets = buildBlueskyFacets(cleanText, linkDisplay, linkUrl);

    const record = {
      $type: 'app.bsky.feed.post',
      text: cleanText,
      langs: ['en'],
      createdAt: new Date().toISOString(),
    };
    if (facets.length > 0) record.facets = facets;
    if (embed) record.embed = embed;
    if (reply && reply.root && reply.parent) record.reply = reply;

    const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sess.accessJwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: sess.did,
        collection: 'app.bsky.feed.post',
        record,
      }),
    });
    const postJson = await postRes.json();
    if (!postJson.uri || !postJson.cid) throw new Error('Bluesky post failed: ' + JSON.stringify(postJson));

    const rkey = postJson.uri.split('/').pop();
    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'bluesky',
      refCode,
      trendAngle,
      format,
      id: rkey,
      uri: postJson.uri,
      cid: postJson.cid,
      url: `https://bsky.app/profile/${sess.handle}/post/${rkey}`,
    };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('bluesky', refCode, err.message, { text }) };
  }
}

export async function publishThreadToBluesky(
  { posts, localImages = null, linkCard = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { ok: false, error: 'publishThreadToBluesky requires non-empty posts array' };
  }
  const sess = dryRun ? null : await createBlueskySession();
  const posted = [];
  let rootRef = null;
  let parentRef = null;

  for (let i = 0; i < posts.length; i++) {
    const isFirst = i === 0;
    const isLast = i === posts.length - 1;
    const itemImages = isFirst && Array.isArray(localImages) && localImages.length > 0 ? localImages : null;
    // Attach linkCard to the last post (or first post if single-post and no images)
    const itemCard = linkCard && ((posts.length === 1 && !itemImages) || (posts.length > 1 && isLast)) ? linkCard : null;

    const res = await publishToBluesky(
      {
        text: posts[i],
        localImages: itemImages,
        linkCard: itemCard,
        reply: rootRef && parentRef ? { root: rootRef, parent: parentRef } : null,
        session: sess,
        refCode: posts.length > 1 ? `${refCode}_P${i + 1}` : refCode,
        trendAngle,
        format,
      },
      { dryRun }
    );
    if (!res.ok) return { ok: false, error: `Bluesky post ${i + 1} failed: ${res.error}`, posted };

    const ref = { uri: res.entry?.uri || res.uri, cid: res.entry?.cid || res.cid };
    if (!rootRef) rootRef = ref;
    parentRef = ref;
    posted.push(res.entry || res);
    if (!dryRun && i < posts.length - 1) await new Promise(r => setTimeout(r, 1200));
  }

  return {
    ok: true,
    dryRun,
    posted,
    rootId: posted[0]?.id,
    rootUrl: posted[0]?.url || null,
  };
}

// 6. X / TWITTER (Direct OAuth 2.0 with auto-refresh + encrypted repo state persistence)
const X_ENC_TOKEN_PATH = path.resolve('social_ops/state/x_oauth_token.enc');

function loadEncryptedXToken() {
  const secret = (process.env.X_CLIENT_SECRET || '').trim();
  if (!secret || !fs.existsSync(X_ENC_TOKEN_PATH)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(X_ENC_TOKEN_PATH, 'utf8'));
    const key = crypto.createHash('sha256').update(secret).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(raw.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(raw.tag, 'base64'));
    const dec = Buffer.concat([decipher.update(Buffer.from(raw.data, 'base64')), decipher.final()]);
    return JSON.parse(dec.toString('utf8'));
  } catch (e) {
    console.warn('[X] Encrypted token decrypt failed:', e.message);
    return null;
  }
}

function saveEncryptedXToken(tok) {
  const secret = (process.env.X_CLIENT_SECRET || '').trim();
  if (!secret) return;
  const key = crypto.createHash('sha256').update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(tok), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  fs.mkdirSync(path.dirname(X_ENC_TOKEN_PATH), { recursive: true });
  fs.writeFileSync(X_ENC_TOKEN_PATH, JSON.stringify({
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: enc.toString('base64'),
  }, null, 2));
}

async function getValidXAccessToken() {
  const tokenPath = path.resolve('secrets/x_oauth_token.json');
  let tok = loadEncryptedXToken();

  if (!tok && isR2Configured()) {
    try {
      tok = await loadXTokensFromR2();
    } catch (e) {
      console.warn('[X] R2 token load failed, falling back to local token file:', e.message);
    }
  }
  if (!tok && fs.existsSync(tokenPath)) {
    tok = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  }
  if (!tok && process.env.X_ACCESS_TOKEN && process.env.X_REFRESH_TOKEN) {
    tok = {
      access_token: process.env.X_ACCESS_TOKEN,
      refresh_token: process.env.X_REFRESH_TOKEN,
      saved_at: new Date(0).toISOString(),
      expires_in: 7200,
    };
  }
  if (!tok) throw new Error('X OAuth token missing (neither encrypted state, R2, secrets/x_oauth_token.json, nor env found)');

  const savedAt = new Date(tok.saved_at || 0).getTime();
  const expiresMs = (tok.expires_in || 7200) * 1000;
  if (Date.now() - savedAt < expiresMs - 300000) return tok.access_token;

  const basic = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64');
  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }).toString(),
  });
  const fresh = await res.json();
  if (!fresh.access_token) throw new Error('X token refresh failed: ' + JSON.stringify(fresh));

  const updated = { ...fresh, saved_at: new Date().toISOString() };
  saveEncryptedXToken(updated);
  if (isR2Configured()) {
    try {
      await saveXTokensToR2(updated);
    } catch (e) {
      console.warn('[X] R2 token save failed (continuing with encrypted state):', e.message);
    }
  }
  if (fs.existsSync(path.dirname(tokenPath))) {
    fs.writeFileSync(tokenPath, JSON.stringify(updated, null, 2));
  }
  return fresh.access_token;
}

export function shouldIncludeLinkOnXToday() {
  const state = fs.existsSync(X_CADENCE_STATE) ? JSON.parse(fs.readFileSync(X_CADENCE_STATE, 'utf8')) : { lastLinkDate: null };
  if (!state.lastLinkDate) return true;
  const daysSince = (Date.now() - new Date(state.lastLinkDate).getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= 2.9; // 1 link post every 3 days (3/day X cadence)
}

async function uploadXMediaV2(accessToken, localImagePath) {
  if (!localImagePath || !fs.existsSync(localImagePath)) return null;
  const buf = fs.readFileSync(localImagePath);
  const ext = path.extname(localImagePath).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg';

  const initRes = await fetch('https://api.x.com/2/media/upload/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ media_type: mediaType, total_bytes: buf.length, media_category: 'tweet_image' }),
  });
  const initData = await initRes.json();
  const mediaId = initData?.data?.id || initData?.media_id_string;
  if (!initRes.ok || !mediaId) {
    throw new Error(`X media init HTTP ${initRes.status}: ${JSON.stringify(initData)}`);
  }

  const form = new FormData();
  form.append('segment_index', '0');
  form.append('media', new Blob([buf], { type: mediaType }), path.basename(localImagePath));
  const appRes = await fetch(`https://api.x.com/2/media/upload/${mediaId}/append`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!appRes.ok) {
    const errTxt = await appRes.text();
    throw new Error(`X media append HTTP ${appRes.status}: ${errTxt}`);
  }

  const finRes = await fetch(`https://api.x.com/2/media/upload/${mediaId}/finalize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const finData = await finRes.json();
  if (!finRes.ok) {
    throw new Error(`X media finalize HTTP ${finRes.status}: ${JSON.stringify(finData)}`);
  }
  return mediaId;
}

export async function publishToX({ text, localImagePath = null, localImagePaths = [], replyToId = null, hasLink = false, refCode, trendAngle, format }, { dryRun = true } = {}) {
  const allImgs = [...(localImagePaths || []), ...(localImagePath ? [localImagePath] : [])].filter((p) => p && fs.existsSync(p)).slice(0, 4);
  if (dryRun) return { ok: true, dryRun: true, channel: 'x', hasLink, hasImage: allImgs.length > 0, imageCount: allImgs.length, replyToId, id: `dry_x_${Date.now()}` };
  try {
    const accessToken = await getValidXAccessToken();
    const mediaIds = [];
    for (const imgPath of allImgs) {
      try {
        const mid = await uploadXMediaV2(accessToken, imgPath);
        if (mid) mediaIds.push(mid);
      } catch (mediaErr) {
        console.warn(`[X Media Warning] ${mediaErr.message} — skipping image ${path.basename(imgPath)}.`);
      }
    }

    const payload = { text: text.slice(0, 278) };
    if (mediaIds.length > 0) payload.media = { media_ids: mediaIds };
    if (replyToId) payload.reply = { in_reply_to_tweet_id: replyToId };

    const res = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data?.data?.id) throw new Error(`X HTTP ${res.status}: ${JSON.stringify(data)}`);

    if (hasLink) {
      fs.writeFileSync(X_CADENCE_STATE, JSON.stringify({ lastLinkDate: new Date().toISOString() }, null, 2));
    }
    const entry = { publishedAt: new Date().toISOString(), channel: 'x', hasLink, hasImage: mediaIds.length > 0, imageCount: mediaIds.length, replyToId, refCode, trendAngle, format, id: data.data.id };
    appendPublishLog(entry);
    return { ok: true, entry, mediaId: mediaIds[0] || null, mediaIds };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('x', refCode, err.message) };
  }
}

export async function publishThreadToX({ tweets, localImagePath = null, linkReply = null, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (!Array.isArray(tweets) || tweets.length === 0) {
    return { ok: false, error: 'publishThreadToX requires non-empty tweets array' };
  }
  const postedIds = [];
  let prevId = null;

  for (let i = 0; i < tweets.length; i++) {
    const res = await publishToX(
      {
        text: tweets[i],
        localImagePath: i === 0 ? localImagePath : null,
        replyToId: prevId,
        hasLink: false,
        refCode: `${refCode}_T${i + 1}`,
        trendAngle,
        format,
      },
      { dryRun }
    );
    if (!res.ok) return { ok: false, error: `Tweet ${i + 1} failed: ${res.error}`, postedIds };
    prevId = res.entry?.id || res.id;
    postedIds.push(prevId);
    if (!dryRun && i < tweets.length - 1) await new Promise(r => setTimeout(r, 1800));
  }

  let linkReplyId = null;
  if (linkReply) {
    if (!dryRun) await new Promise(r => setTimeout(r, 1800));
    const linkRes = await publishToX(
      {
        text: linkReply,
        replyToId: prevId,
        hasLink: true,
        refCode: `${refCode}_LINK`,
        trendAngle,
        format: `${format}_LINK_REPLY`,
      },
      { dryRun }
    );
    if (linkRes.ok) {
      linkReplyId = linkRes.entry?.id || linkRes.id;
      postedIds.push(linkReplyId);
    } else {
      console.warn(`[X Link Reply Warning] ${linkRes.error}`);
    }
  }

  return { ok: true, dryRun, postedIds, rootId: postedIds[0], linkReplyId };
}

// 7. GOOGLE BUSINESS PROFILE (Direct GBP API — Mon/Wed/Fri)
export async function publishToGbp({ summary, actionUrl, imageUrl, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'gbp', id: 'dry_gbp' };
  try {
    const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/localPosts`;
    const body = {
      languageCode: 'en',
      summary: summary.slice(0, 1450),
      callToAction: { actionType: 'SHOP', url: actionUrl },
      topicType: 'STANDARD',
      ...(imageUrl ? { media: [{ mediaFormat: 'PHOTO', sourceUrl: imageUrl }] } : {}),
    };
    const res = await fetchGbpWithAuth(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(`GBP HTTP ${res.status}: ${JSON.stringify(data)}`);

    const entry = { publishedAt: new Date().toISOString(), channel: 'gbp', refCode, trendAngle, format, id: data.name };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('gbp', refCode, err.message) };
  }
}

// 8. YOUTUBE SHORTS (Direct YouTube Data API v3 — real MP4 upload + auto first comment)
export async function publishToYouTubeShorts({ title, description, tags = [], firstComment = null, localVideoPath, localImagePath, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'youtube', id: 'dry_yt', title, hasFirstComment: Boolean(firstComment), localVideoPath: localVideoPath || localImagePath };
  try {
    let auth;
    if (process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_REFRESH_TOKEN) {
      auth = new OAuth2Client(process.env.YOUTUBE_CLIENT_ID, process.env.YOUTUBE_CLIENT_SECRET);
      auth.setCredentials({ refresh_token: process.env.YOUTUBE_REFRESH_TOKEN });
    } else {
      const secretPath = path.resolve('secrets/client_secret_563136987316-7o16u550bif34qlcgohg0ubm1a04ljdv.apps.googleusercontent.com.json');
      const tokenPath = path.resolve('secrets/youtube_oauth_token.json');
      if (fs.existsSync(tokenPath) && fs.existsSync(secretPath)) {
        const rawCreds = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
        const creds = rawCreds.installed || rawCreds.web;
        const tokens = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
        auth = new OAuth2Client(creds.client_id, creds.client_secret);
        auth.setCredentials(tokens);
      } else {
        const { loadYouTubeTokensFromR2 } = await import('./r2_storage.mjs');
        const r2Yt = await loadYouTubeTokensFromR2();
        if (!r2Yt?.client_id || !r2Yt?.client_secret || !r2Yt?.refresh_token) {
          throw new Error('YouTube OAuth credentials missing (env, local secrets, and R2 all empty)');
        }
        auth = new OAuth2Client(r2Yt.client_id, r2Yt.client_secret);
        auth.setCredentials({ refresh_token: r2Yt.refresh_token });
      }
    }
    const accessToken = (await auth.getAccessToken()).token;

    let mp4Path = null;
    if (localVideoPath) {
      mp4Path = path.resolve(localVideoPath);
      if (!fs.existsSync(mp4Path)) throw new Error(`YouTube video file not found: ${mp4Path}`);
    } else if (localImagePath) {
      // Legacy fallback: render 10-second 1080x1920 vertical MP4 Short from a flyer
      mp4Path = localImagePath.replace(/\.(png|jpg|jpeg|webp)$/i, '_short.mp4');
      const soundsDir = path.resolve('social_ops/assets/sounds');
      const mp3s = fs.existsSync(soundsDir) ? fs.readdirSync(soundsDir).filter(f => /\.(mp3|m4a|wav)$/i.test(f)) : [];
      const bgMusicPath = mp3s.length ? path.join(soundsDir, mp3s[Math.floor(Date.now() / 86400e3) % mp3s.length]) : null;
      const audioArgs = bgMusicPath && fs.existsSync(bgMusicPath)
        ? ['-i', bgMusicPath]
        : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];
      execFileSync('ffmpeg', [
        '-y', '-loop', '1', '-i', localImagePath,
        ...audioArgs,
        '-t', '10', '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', mp4Path,
      ], { stdio: 'ignore' });
    } else {
      throw new Error('publishToYouTubeShorts requires localVideoPath or localImagePath');
    }

    const videoBuf = fs.readFileSync(mp4Path);
    const cleanTitle = title.slice(0, 100);
    const meta = {
      snippet: {
        title: cleanTitle,
        description: description.slice(0, 4800),
        tags: Array.isArray(tags) && tags.length ? tags.slice(0, 15) : ['ZentechElectronics', 'KenyaTech', 'Nairobi'],
        categoryId: '28',
      },
      status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
    };

    const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBuf.length),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(meta),
    });
    const uploadUrl = initRes.headers.get('location');
    if (!uploadUrl) throw new Error('YouTube resumable init failed: ' + (await initRes.text()));

    const upRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(videoBuf.length) },
      body: videoBuf,
    });
    const upData = await upRes.json();
    if (!upData.id) throw new Error('YouTube upload failed: ' + JSON.stringify(upData));

    let firstCommentId = null;
    if (firstComment) {
      try {
        const cRes = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            snippet: {
              videoId: upData.id,
              topLevelComment: { snippet: { textOriginal: firstComment } },
            },
          }),
        });
        const cData = await cRes.json();
        if (cRes.ok && cData.id) firstCommentId = cData.id;
      } catch {}
    }

    const entry = { publishedAt: new Date().toISOString(), channel: 'youtube', refCode, trendAngle, format, id: upData.id, url: `https://youtube.com/shorts/${upData.id}`, firstCommentId };
    appendPublishLog(entry);
    return { ok: true, entry, firstCommentId };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('youtube', refCode, err.message) };
  }
}
