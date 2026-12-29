import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { shopify } from '../apple_shared.mjs';

export async function uploadImagesToShopifyCdn(filePaths, prefix = 'social-ig') {
  const inputs = filePaths.map((p, idx) => {
    const abs = path.resolve(p);
    const stat = fs.statSync(abs);
    const ext = path.extname(abs).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return {
      abs,
      filename: `${prefix}-${idx + 1}-${path.basename(abs)}`,
      mimeType,
      fileSize: String(stat.size),
    };
  });

  const stageRes = await shopify.throttledGraphql(
    `mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets {
          url
          resourceUrl
          parameters { name value }
        }
        userErrors { field message }
      }
    }`,
    {
      input: inputs.map(i => ({
        filename: i.filename,
        mimeType: i.mimeType,
        httpMethod: 'POST',
        resource: 'FILE',
        fileSize: i.fileSize,
      })),
    }
  );

  const targets = stageRes.stagedUploadsCreate?.stagedTargets;
  if (!targets || targets.length !== inputs.length) {
    throw new Error(`stagedUploadsCreate failed: ${JSON.stringify(stageRes)}`);
  }

  for (let i = 0; i < inputs.length; i++) {
    const t = targets[i];
    const form = new FormData();
    for (const param of t.parameters) {
      form.append(param.name, param.value);
    }
    const buf = fs.readFileSync(inputs[i].abs);
    form.append('file', new Blob([buf], { type: inputs[i].mimeType }), inputs[i].filename);
    const up = await fetch(t.url, { method: 'POST', body: form });
    if (!up.ok) {
      throw new Error(`Staged upload failed (${inputs[i].filename}): ${up.status} ${await up.text()}`);
    }
  }

  const createRes = await shopify.throttledGraphql(
    `mutation fileCreate($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files {
          id
          fileStatus
          ... on MediaImage { image { url } }
        }
        userErrors { field message }
      }
    }`,
    {
      files: targets.map((t, i) => ({
        alt: inputs[i].filename,
        contentType: 'IMAGE',
        originalSource: t.resourceUrl,
      })),
    }
  );

  const created = createRes.fileCreate?.files || [];
  if (created.length !== inputs.length) {
    throw new Error(`fileCreate failed: ${JSON.stringify(createRes)}`);
  }

  const ids = created.map(f => f.id);
  for (let attempt = 0; attempt < 15; attempt++) {
    const qRes = await shopify.throttledGraphql(
      `query($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on MediaImage {
            id
            fileStatus
            image { url }
          }
        }
      }`,
      { ids }
    );
    const nodes = qRes.nodes || [];
    const urls = nodes.map(n => n?.image?.url || null);
    if (urls.every(Boolean)) return urls;
    await new Promise(r => setTimeout(r, 2000));
  }

  throw new Error('Timed out waiting for Shopify CDN image URLs');
}

export async function uploadVideoToShopifyCdn(videoPath, prefix = 'social-reel') {
  const abs = path.resolve(videoPath);
  const stat = fs.statSync(abs);
  const filename = `${prefix}-${path.basename(abs)}`;

  const stageRes = await shopify.throttledGraphql(
    `mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets {
          url
          resourceUrl
          parameters { name value }
        }
        userErrors { field message }
      }
    }`,
    {
      input: [
        {
          filename,
          mimeType: 'video/mp4',
          httpMethod: 'POST',
          resource: 'VIDEO',
          fileSize: String(stat.size),
        },
      ],
    }
  );

  const target = stageRes.stagedUploadsCreate?.stagedTargets?.[0];
  if (!target) throw new Error(`stagedUploadsCreate(VIDEO) failed: ${JSON.stringify(stageRes)}`);

  const form = new FormData();
  for (const param of target.parameters) form.append(param.name, param.value);
  const buf = fs.readFileSync(abs);
  form.append('file', new Blob([buf], { type: 'video/mp4' }), filename);
  const up = await fetch(target.url, { method: 'POST', body: form });
  if (!up.ok) throw new Error(`Video staged upload failed: ${up.status} ${await up.text()}`);

  const createRes = await shopify.throttledGraphql(
    `mutation fileCreate($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files {
          id
          fileStatus
        }
        userErrors { field message }
      }
    }`,
    {
      files: [
        {
          alt: filename,
          contentType: 'VIDEO',
          originalSource: target.resourceUrl,
        },
      ],
    }
  );

  const fileId = createRes.fileCreate?.files?.[0]?.id;
  if (!fileId) throw new Error(`fileCreate(VIDEO) failed: ${JSON.stringify(createRes)}`);

  for (let attempt = 0; attempt < 30; attempt++) {
    const qRes = await shopify.throttledGraphql(
      `query($id: ID!) {
        node(id: $id) {
          ... on Video {
            id
            fileStatus
            sources { url format mimeType }
          }
        }
      }`,
      { id: fileId }
    );
    const node = qRes?.node;
    const mp4 = (node?.sources || []).find(s => /mp4/i.test(s.format || s.mimeType || s.url));
    if (mp4?.url) return mp4.url;
    if (node?.fileStatus === 'FAILED') throw new Error(`Shopify video processing failed: ${JSON.stringify(node)}`);
    await new Promise(r => setTimeout(r, 2500));
  }

  throw new Error('Timed out waiting for Shopify CDN video URL');
}
