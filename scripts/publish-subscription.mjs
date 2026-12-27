import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
const directory = process.env.BUILD_DIR || '.build';
if (!repository || !token) throw new Error('GitHub Actions credentials are required');
const base = `https://api.github.com/repos/${repository}`;

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const isValidAge = bytes => Buffer.isBuffer(bytes) && bytes.subarray(0, 35).toString().startsWith('-----BEGIN AGE ENCRYPTED FILE-----');

async function api(route, method = 'GET', body, optional = false) {
  const response = await fetch(base + route, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
    cache: 'no-store'
  });
  if (optional && response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub publish API failed: HTTP ${response.status}`);
  return response.json();
}

async function readLocalChannel(ageName, metaNames) {
  const ciphertext = await fs.readFile(path.join(directory, ageName)).catch(() => null);
  if (!ciphertext) return null;
  if (!isValidAge(ciphertext)) {
    throw new Error(`Refusing to publish a non-age file: ${ageName}`);
  }
  let meta = null;
  for (const name of metaNames) {
    const raw = await fs.readFile(path.join(directory, name), 'utf8').catch(() => null);
    if (raw) {
      meta = JSON.parse(raw);
      break;
    }
  }
  if (!meta) throw new Error(`Missing metadata for ${ageName}`);
  return { ciphertext, meta };
}

async function readRemoteFile(refSha, fileName) {
  const item = await api(`/contents/${fileName}?ref=${refSha}`, 'GET', undefined, true);
  if (!item?.content) return null;
  return Buffer.from(item.content, 'base64');
}

async function main() {
  const names = ['config', 'ikuuu', 'cc'];
  const local = {};
  for (const name of names) {
    const metadataFiles = [`version.${name}.json`];
    if (name === 'config') metadataFiles.push('version.json');
    local[name] = await readLocalChannel(`${name}.yaml.age`, metadataFiles);
  }
  const first = names.find(name => local[name]);
  if (!first) throw new Error('No encrypted subscription artifacts were generated');

  const ref = await api('/git/ref/heads/subscription', 'GET', undefined, true);
  const prevRaw = ref && await readRemoteFile(ref.object.sha, 'version.json');
  const oldMeta = prevRaw ? JSON.parse(prevRaw.toString('utf8')) : null;
  const channels = {};
  const files = [];
  let changed = false;
  for (const name of names) {
    const file = `${name}.yaml.age`;
    const fresh = local[name];
    const previous = oldMeta?.channels?.[name] || (name === 'config' ? oldMeta : null);
    // 加密每次使用新的随机数。明文相同时沿用原密文，避免无关客户端重载。
    const sameConfig = fresh && previous?.configSha256 === fresh.meta.configSha256;
    let bytes = fresh?.ciphertext;
    if (ref && (!fresh || sameConfig)) {
      const old = await readRemoteFile(ref.object.sha, file);
      if (old && isValidAge(old) && (!previous?.ageSha256 || sha256(old) === previous.ageSha256)) {
        bytes = old;
      } else if (!fresh && (old || previous)) {
        throw new Error(`Cannot preserve existing encrypted channel: ${name}`);
      }
    }
    if (!bytes) continue; // 该通道尚未首次发布
    if (!fresh) console.log(`Channel ${name} preserved from previous publish.`);
    const meta = fresh?.meta ?? previous;
    const ageSha256 = sha256(bytes);
    channels[name] = {
      status: fresh ? 'updated' : 'preserved',
      sourceSha256: meta?.sourceSha256 ?? null,
      configSha256: meta?.configSha256 ?? null,
      ageSha256,
      counts: meta?.counts ?? null
    };
    if (fresh && (!sameConfig || previous?.sourceSha256 !== meta.sourceSha256 || previous?.ageSha256 !== ageSha256)) {
      changed = true;
    }
    files.push([file, bytes]);
  }
  if (!changed) {
    console.log('Published configurations are already current; no commit needed.');
    return;
  }

  const metadata = {
    schemaVersion: 1,
    sourceCommit: local[first].meta.sourceCommit || process.env.GITHUB_SHA || null,
    sourceSha256: local[first].meta.sourceSha256,
    configSha256: channels.config?.configSha256 ?? null,
    ikuuuConfigSha256: channels.ikuuu?.configSha256 ?? null,
    ccConfigSha256: channels.cc?.configSha256 ?? null,
    generatedAt: new Date().toISOString(),
    encryption: 'age-X25519',
    counts: channels.config?.counts || channels.ikuuu?.counts || channels.cc?.counts || null,
    channels
  };
  files.push(['version.json', Buffer.from(JSON.stringify(metadata, null, 2) + '\n')]);

  const tree = [];
  for (const [name, bytes] of files) {
    const blob = await api('/git/blobs', 'POST', { encoding: 'base64', content: bytes.toString('base64') });
    tree.push({ path: name, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const root = await api('/git/trees', 'POST', { tree });
  const commit = await api('/git/commits', 'POST', {
    message: `Publish encrypted subscription from ${metadata.sourceCommit?.slice(0, 7) || 'manual build'}`,
    tree: root.sha,
    parents: ref ? [ref.object.sha] : [],
    author: { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' }
  });
  if (ref) {
    await api('/git/refs/heads/subscription', 'PATCH', { sha: commit.sha, force: false });
  } else {
    await api('/git/refs', 'POST', { ref: 'refs/heads/subscription', sha: commit.sha });
  }
  // A branch-name GET may briefly return its previous value after a successful PATCH.
  // Retry a cache-busted read, then verify every published file at the immutable commit.
  let verified = false;
  for (const [attempt, milliseconds] of [0, 1000, 2000, 4000, 8000].entries()) {
    if (milliseconds) await delay(milliseconds);
    const exact = await api(`/git/ref/heads/subscription?verify=${commit.sha}&attempt=${attempt}`);
    if (exact.object.sha === commit.sha) {
      verified = true;
      break;
    }
  }
  if (!verified) throw new Error('Published branch verification failed after retries');
  for (const [name, expected] of files) {
    const actual = await api(`/contents/${name}?ref=${commit.sha}`);
    if (!Buffer.from(actual.content, 'base64').equals(expected)) {
      throw new Error(`Published file verification failed: ${name}`);
    }
  }
  console.log(`Encrypted subscription published and verified: ${commit.sha}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
