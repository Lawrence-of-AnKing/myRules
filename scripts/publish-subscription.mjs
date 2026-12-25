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
  return { ciphertext, meta, ageSha256: sha256(ciphertext) };
}

async function readRemoteFile(refSha, fileName) {
  const item = await api(`/contents/${fileName}?ref=${refSha}`, 'GET', undefined, true);
  if (!item?.content) return null;
  return Buffer.from(item.content, 'base64');
}

async function main() {
  const localConfig = await readLocalChannel('config.yaml.age', ['version.config.json', 'version.json']);
  const localIkuuu = await readLocalChannel('ikuuu.yaml.age', ['version.ikuuu.json']);
  if (!localConfig && !localIkuuu) {
    throw new Error('No encrypted subscription artifacts were generated');
  }

  const ref = await api('/git/ref/heads/subscription', 'GET', undefined, true);
  let oldMeta = null;
  let remoteConfigBytes = null;
  let remoteIkuuuBytes = null;
  if (ref) {
    const prevRaw = await readRemoteFile(ref.object.sha, 'version.json');
    if (prevRaw) oldMeta = JSON.parse(prevRaw.toString('utf8'));
    if (!localConfig) {
      remoteConfigBytes = await readRemoteFile(ref.object.sha, 'config.yaml.age');
      if (remoteConfigBytes && !isValidAge(remoteConfigBytes)) remoteConfigBytes = null;
    }
    if (!localIkuuu) {
      remoteIkuuuBytes = await readRemoteFile(ref.object.sha, 'ikuuu.yaml.age');
      if (remoteIkuuuBytes && !isValidAge(remoteIkuuuBytes)) remoteIkuuuBytes = null;
    }
  }

  const finalConfigBytes = localConfig?.ciphertext || remoteConfigBytes;
  const finalIkuuuBytes = localIkuuu?.ciphertext || remoteIkuuuBytes;
  if (!finalConfigBytes && !finalIkuuuBytes) {
    throw new Error('No valid encrypted files available to publish');
  }

  const primaryMeta = localConfig?.meta || null;
  const ikuuuMeta = localIkuuu?.meta || null;
  const oldConfigChannel = oldMeta?.channels?.config || null;
  const oldIkuuuChannel = oldMeta?.channels?.ikuuu || null;

  const configPlainSha = primaryMeta?.configSha256 ?? oldConfigChannel?.configSha256 ?? oldMeta?.configSha256 ?? null;
  const ikuuuPlainSha = ikuuuMeta?.configSha256 ?? oldIkuuuChannel?.configSha256 ?? null;
  const sourceSha256 = primaryMeta?.sourceSha256 || ikuuuMeta?.sourceSha256 || oldMeta?.sourceSha256 || null;
  const sourceCommit = primaryMeta?.sourceCommit || ikuuuMeta?.sourceCommit || process.env.GITHUB_SHA || null;

  // Incremental dedup: compare per-channel plaintext configSha256 + sourceSha256
  // so age random nonces do not trigger redundant commits when nothing changed.
  const configUnchanged = !localConfig || (
    Boolean(oldConfigChannel) &&
    oldConfigChannel.configSha256 === primaryMeta.configSha256 &&
    oldConfigChannel.sourceSha256 === primaryMeta.sourceSha256
  );
  const ikuuuUnchanged = !localIkuuu || (
    Boolean(oldIkuuuChannel) &&
    oldIkuuuChannel.configSha256 === ikuuuMeta.configSha256 &&
    oldIkuuuChannel.sourceSha256 === ikuuuMeta.sourceSha256
  );
  if (oldMeta && configUnchanged && ikuuuUnchanged) {
    console.log('Published configurations are already current; no commit needed.');
    return;
  }

  if (!localConfig && remoteConfigBytes) {
    console.log('Channel config (一枝红杏) preserved from previous publish.');
  }
  if (!localIkuuu && remoteIkuuuBytes) {
    console.log('Channel ikuuu preserved from previous publish.');
  }

  const channels = {};
  if (finalConfigBytes) {
    channels.config = localConfig
      ? {
          status: 'updated',
          sourceSha256: primaryMeta.sourceSha256,
          configSha256: primaryMeta.configSha256,
          ageSha256: localConfig.ageSha256,
          counts: primaryMeta.counts
        }
      : {
          status: 'preserved',
          sourceSha256: oldConfigChannel?.sourceSha256 ?? oldMeta?.sourceSha256 ?? null,
          configSha256: configPlainSha,
          ageSha256: sha256(finalConfigBytes),
          counts: oldConfigChannel?.counts || oldMeta?.counts || null
        };
  }
  if (finalIkuuuBytes) {
    channels.ikuuu = localIkuuu
      ? {
          status: 'updated',
          sourceSha256: ikuuuMeta.sourceSha256,
          configSha256: ikuuuMeta.configSha256,
          ageSha256: localIkuuu.ageSha256,
          counts: ikuuuMeta.counts
        }
      : {
          status: 'preserved',
          sourceSha256: oldIkuuuChannel?.sourceSha256 ?? oldMeta?.sourceSha256 ?? null,
          configSha256: ikuuuPlainSha,
          ageSha256: sha256(finalIkuuuBytes),
          counts: oldIkuuuChannel?.counts || null
        };
  }

  const metadata = {
    schemaVersion: 1,
    sourceCommit,
    sourceSha256,
    configSha256: configPlainSha,
    ikuuuConfigSha256: ikuuuPlainSha,
    generatedAt: new Date().toISOString(),
    encryption: 'age-X25519',
    counts: channels.config?.counts || channels.ikuuu?.counts || null,
    channels
  };

  const files = [];
  if (finalConfigBytes) files.push(['config.yaml.age', finalConfigBytes]);
  if (finalIkuuuBytes) files.push(['ikuuu.yaml.age', finalIkuuuBytes]);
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
