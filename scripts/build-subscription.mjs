import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import YAML from 'yaml';

const hash = data => createHash('sha256').update(data).digest('hex');
const root = process.cwd();
const output = process.env.BUILD_DIR || path.join(root, '.build');
const outputName = process.env.OUTPUT_NAME || 'config.yaml';
const metaName = process.env.META_NAME || 'version.json';
const maximum = 8 * 1024 * 1024;
const SUB_UA = 'FlClash/0.8.98';

function fetchViaSocks5(url, proxy) {
  return new Promise((resolve, reject) => {
    const child = spawn('curl', [
      '-sS', '-L', '--max-time', '60',
      '-w', '\n__HTTP_CODE__%{http_code}',
      '--config', '-'
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let total = 0;
    child.stdout.on('data', c => {
      total += c.length;
      if (total > maximum + 1024) {
        child.kill('SIGKILL');
        reject(new Error('Subscription exceeds size limit'));
        return;
      }
      chunks.push(c);
    });
    child.on('error', () => reject(new Error('Subscription download failed: proxy curl error')));
    child.on('close', code => {
      const out = Buffer.concat(chunks).toString('utf8');
      const idx = out.lastIndexOf('\n__HTTP_CODE__');
      const httpCode = idx >= 0 ? Number(out.slice(idx + 14).trim()) : 0;
      if (code !== 0 || httpCode < 200 || httpCode >= 300) {
        reject(new Error(`Subscription download failed: HTTP ${httpCode || 'proxy-err'}`));
        return;
      }
      resolve(out.slice(0, idx));
    });
    const esc = s => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const cfg = [
      `url = "${esc(url)}"`,
      `user-agent = "${esc(SUB_UA)}"`,
      `proxy = "socks5h://${esc(proxy.server)}:${proxy.port}"`,
      `proxy-user = "${esc(proxy.username)}:${esc(proxy.password)}"`,
      ''
    ].join('\n');
    child.stdin.end(cfg);
  });
}

async function main() {
  // Credentials are injected in memory, never checked into this public repository.
  const privateJson = process.env.IPROYAL_PROXY_JSON;
  if (!privateJson) throw new Error('Private IPRoyal proxy secret is required');
  let privateProxy;
  try { privateProxy = JSON.parse(privateJson); }
  catch { throw new Error('Private IPRoyal proxy secret is not valid JSON'); }

  let text;
  if (process.env.SUBSCRIPTION_INPUT) {
    text = await fs.readFile(process.env.SUBSCRIPTION_INPUT, 'utf8');
  } else {
    const url = process.env.AIRPORT_SUBSCRIPTION_URL;
    if (!url || new URL(url).protocol !== 'https:') {
      throw new Error('A valid HTTPS subscription secret is required');
    }
    const response = await fetch(url, {
      headers: { 'User-Agent': SUB_UA },
      signal: AbortSignal.timeout(60000)
    });
    if (response.ok) {
      text = await response.text();
    } else if (response.status === 403 && privateProxy?.server && privateProxy?.port && privateProxy?.username && privateProxy?.password) {
      text = await fetchViaSocks5(url, privateProxy);
    } else {
      throw new Error(`Subscription download failed: HTTP ${response.status}`);
    }
  }
  if (Buffer.byteLength(text) > maximum) throw new Error('Subscription exceeds size limit');
  const source = YAML.parse(text, { maxAliasCount: 100 });
  if (!source || typeof source !== 'object' || !Array.isArray(source.proxies) || !source.proxies.length) {
    throw new Error('Upstream must be a complete Clash/Mihomo YAML subscription with proxies');
  }
  const script = await fs.readFile(path.join(root, 'reWrite.js'), 'utf8');
  // 以完整显示名的摘要固定实测过的 CC 前置。订阅重新排序不影响选择，节点改名则保留旧版。
  const injections = { config: structuredClone(source), IPROYAL_PROXY_INJECT: privateProxy };
  if (outputName === 'cc.yaml') {
    const pin = 'e38cafe16acd16c1de59669f7db17070b4d4c7d94c13a7e611755ed51fa04c1d';
    const front = source.proxies.find(p => typeof p?.name === 'string' && hash(p.name) === pin);
    if (!front || front.type !== 'anytls' || front['dialer-proxy']) {
      throw new Error('Fixed IPRoyal front node is missing');
    }
    injections.CC_FRONT_INJECT = front.name;
  }
  const context = vm.createContext(injections);
  // This executes the repository owner's trusted script, not untrusted third-party JS.
  // node:vm is a compatibility boundary, not a security sandbox.
  vm.runInContext(script, context, { timeout: 5000, filename: 'reWrite.js' });
  vm.runInContext('result = main(config)', context, { timeout: 5000 });
  const result = JSON.parse(JSON.stringify(context.result));
  if (!Array.isArray(result.rules) || !result.rules.length || !Array.isArray(result['proxy-groups'])) {
    throw new Error('Override did not return a complete configuration');
  }
  const targets = new Set(['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE', 'GLOBAL']);
  for (const item of [...result.proxies, ...result['proxy-groups']]) {
    if (!item.name || targets.has(item.name)) throw new Error('Missing or duplicate proxy/group name');
    targets.add(item.name);
  }
  for (const group of result['proxy-groups']) {
    for (const name of group.proxies || []) {
      if (!targets.has(name)) throw new Error('A proxy group references a missing target');
    }
  }
  for (const rule of result.rules) {
    const fields = rule.split(',');
    const target = fields.at(-1) === 'no-resolve' ? fields.at(-2) : fields.at(-1);
    if (!targets.has(target)) throw new Error('A routing rule references a missing target');
    if (fields[0] === 'RULE-SET' && !result['rule-providers']?.[fields[1]]) {
      throw new Error('A routing rule references a missing rule provider');
    }
  }
  const manual = result['proxy-groups'].find(item => item.name === '🚀 手动切换');
  const available = new Set(result.proxies.map(item => item.name));
  const regional = ['💲 美国规则', '🇭🇰 香港固定', '🇭🇰 香港规则', '🇸🇬 WorkBuddy'];
  for (const name of regional) {
    const group = result['proxy-groups'].find(item => item.name === name);
    const choices = group?.proxies;
    const manualOnly = choices?.length === 1 && choices[0] === manual?.name;
    if (group?.type !== 'select' || !choices?.length ||
        !(manualOnly ? available.has(manual?.proxies?.[0]) : choices.every(node => available.has(node)))) {
      throw new Error('Regional groups must use proxy candidates or the shared manual selector');
    }
  }
  const fixedAI = result['proxy-groups'].find(item => item.name === '🔒 Claude');
  // 落地节点名与允许的前置节点白名单均以 reWrite.js 常量为唯一来源，避免两处不同步。
  const declaredName = vm.runInContext('IPROYAL_PROXY_NAME', context);
  const allowedFronts = vm.runInContext('ALLOWED_FRONT_NODES', context);
  const fixedNode = result.proxies.find(item => item.name === declaredName);
  if (fixedAI?.type !== 'select' || JSON.stringify(fixedAI.proxies) !== JSON.stringify([declaredName, 'REJECT']) ||
      fixedNode?.type !== 'socks5' || !Array.isArray(allowedFronts) || !allowedFronts.includes(fixedNode['dialer-proxy'])) {
    throw new Error('AI egress must contain only the explicitly approved private proxy and REJECT');
  }
  const aiNames = ['🔒 Claude', '🔒 ChatGPT', '♊ Gemini', '🤖 AI 固定', '🐳 DeepSeek'];
  const displayed = result['proxy-groups'].map(group => group.name);
  const firstAI = displayed.indexOf(aiNames[0]);
  if (JSON.stringify(displayed.slice(firstAI, firstAI + aiNames.length)) !== JSON.stringify(aiNames)) {
    throw new Error('AI groups must remain adjacent in the approved display order');
  }
  for (const name of [...aiNames.slice(1, 4), '🇸🇬 谷歌固定', '💬 社区']) {
    const group = result['proxy-groups'].find(item => item.name === name);
    if (group?.type !== 'select' || JSON.stringify(group.proxies) !== JSON.stringify([declaredName, 'REJECT', '🚀 手动切换'])) {
      throw new Error('ChatGPT, Gemini, Google and community must default to fixed Singapore and offer the shared manual selector');
    }
  }
  for (const node of result.proxies) {
    if (node['dialer-proxy'] && !targets.has(node['dialer-proxy'])) {
      throw new Error('A chained proxy references a missing front node');
    }
  }
  for (const listener of result.listeners || []) {
    if (listener.proxy && !targets.has(listener.proxy)) throw new Error('Listener references a missing proxy');
    if (listener.rule && !result['sub-rules']?.[listener.rule]) throw new Error('Listener references missing sub-rules');
  }
  for (const rules of Object.values(result['sub-rules'] || {})) {
    for (const rule of rules) {
      const fields = rule.split(',');
      const target = fields.at(-1) === 'no-resolve' ? fields.at(-2) : fields.at(-1);
      if (!targets.has(target)) throw new Error('A sub-rule references a missing target');
    }
  }
  // Complete config distribution must not publish an unauthenticated management listener.
  result['external-controller'] = '';
  for (const key of ['external-controller-tls', 'external-controller-pipe', 'external-controller-unix', 'secret']) {
    delete result[key];
  }
  result.profile = { ...result.profile, 'store-selected': true };
  await fs.mkdir(output, { recursive: true, mode: 0o700 });
  const content = YAML.stringify(result, { lineWidth: 0 });
  await fs.writeFile(path.join(output, outputName), content, { mode: 0o600 });
  const metadata = {
    schemaVersion: 1,
    sourceCommit: process.env.GITHUB_SHA || null,
    sourceSha256: hash(script),
    configSha256: hash(content),
    generatedAt: new Date().toISOString(),
    encryption: 'age-X25519',
    counts: { proxies: result.proxies.length, groups: result['proxy-groups'].length, rules: result.rules.length }
  };
  await fs.writeFile(path.join(output, metaName), JSON.stringify(metadata, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'generated', output: outputName, counts: metadata.counts, sourceSha256: metadata.sourceSha256 }));
}

const SAFE_ERROR_PREFIXES = [
  'Subscription download failed:',
  'Subscription exceeds size limit',
  'Upstream must be a complete',
  'Override did not return',
  'Missing or duplicate',
  'A proxy group references',
  'A routing rule references',
  'Regional groups must use',
  'AI egress must contain',
  'AI groups must remain',
  'ChatGPT, Gemini, Google',
  'A chained proxy references',
  'Listener references',
  'A sub-rule references',
  'Fixed IPRoyal front node is missing',
  'Invalid private IPRoyal proxy configuration',
  'Private IPRoyal proxy secret',
  'A valid HTTPS subscription secret'
];

main().catch(error => {
  // Do not dump response bodies, parsed configs or network errors containing the secret URL.
  const msg = typeof error?.message === 'string' ? error.message : '';
  const safe = SAFE_ERROR_PREFIXES.some(prefix => msg.startsWith(prefix));
  console.error(safe ? msg : 'Subscription generation failed; previous published config is unchanged.');
  process.exitCode = 1;
});
