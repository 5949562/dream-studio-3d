import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const OWNER = '5949562';
const REPO = 'dream-studio-3d';
const BRANCH = 'gh-pages';

const projectRoot = process.cwd();
const distDir = path.join(projectRoot, 'dist');

function resolveGhCmd() {
  const pluginGh = path.join(
    os.homedir(),
    '.gemini',
    'config',
    'plugins',
    'github',
    'skills',
    'github',
    'scripts',
    process.platform === 'win32' ? 'gh.cmd' : 'gh'
  );
  if (fs.existsSync(pluginGh)) return pluginGh;
  return 'gh';
}

const ghCmd = resolveGhCmd();

function runGh(args, { allowFail = false } = {}) {
  const env = { ...process.env };
  if (process.platform === 'win32' && env.ANTIGRAVITY_APP_DATA_DIR) {
    env.ANTIGRAVITY_APP_DATA_DIR = env.ANTIGRAVITY_APP_DATA_DIR.replace(/\//g, '\\');
  }
  const res =
    process.platform === 'win32'
      ? spawnSync('cmd.exe', ['/c', ghCmd, ...args], {
          encoding: 'utf8',
          env,
          maxBuffer: 32 * 1024 * 1024,
        })
      : spawnSync(ghCmd, args, {
          encoding: 'utf8',
          env,
          maxBuffer: 32 * 1024 * 1024,
        });

  if (res.status !== 0 && !allowFail) {
    throw new Error(`gh ${args.join(' ')} failed (exit ${res.status}): ${(res.stderr || res.stdout || '').trim()}`);
  }
  return {
    ok: res.status === 0,
    status: res.status,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

function ghApiWithJson(method, endpoint, bodyObj, jqExpr = null, { allowFail = false } = {}) {
  const tmpFile = path.join(os.tmpdir(), `ds3d-gh-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify(bodyObj), 'utf8');
  try {
    const args = ['api', '-X', method, endpoint, '--input', tmpFile];
    if (jqExpr) args.push('--jq', jqExpr);
    return runGh(args, { allowFail });
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

function walkFiles(dir, baseDir = dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, baseDir, list);
    } else if (entry.isFile()) {
      if (entry.name.endsWith('-standalone.html') || entry.name.endsWith('-offline-full.html')) {
        continue;
      }
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      list.push({ full, rel });
    }
  }
  return list;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html not found. Run `npm run build` first.');
  }

  console.log(`🔍 Checking repository ${OWNER}/${REPO}...`);
  const repoCheck = runGh(['api', `repos/${OWNER}/${REPO}`, '--jq', '.full_name'], { allowFail: true });
  if (!repoCheck.ok) {
    console.log(`🆕 Creating public repository ${OWNER}/${REPO}...`);
    ghApiWithJson(
      'POST',
      'user/repos',
      {
        name: REPO,
        description: 'Dream Studio 3D Pro v3.0.1 — Interactive 3D Studio & Audio/Gaming Simulator',
        private: false,
        auto_init: true,
      },
      '.html_url'
    );
    await sleep(3000);
  } else {
    console.log(`  ✔ Found repository ${repoCheck.stdout}`);
  }

  const files = walkFiles(distDir);
  console.log(`📤 Uploading ${files.length} built assets (+ .nojekyll) to ${OWNER}/${REPO}@${BRANCH}...`);

  const treeEntries = [];
  for (const f of files) {
    const raw = fs.readFileSync(f.full);
    const b64 = raw.toString('base64');
    const blobRes = ghApiWithJson(
      'POST',
      `repos/${OWNER}/${REPO}/git/blobs`,
      { content: b64, encoding: 'base64' },
      '.sha'
    );
    treeEntries.push({
      path: f.rel,
      mode: '100644',
      type: 'blob',
      sha: blobRes.stdout,
    });
    console.log(`  ✔ ${f.rel} (${(raw.length / 1024).toFixed(1)} KB)`);
  }

  // Add .nojekyll so GitHub Pages serves all assets as-is
  const noJekyllBlob = ghApiWithJson(
    'POST',
    `repos/${OWNER}/${REPO}/git/blobs`,
    { content: '', encoding: 'utf-8' },
    '.sha'
  );
  treeEntries.push({
    path: '.nojekyll',
    mode: '100644',
    type: 'blob',
    sha: noJekyllBlob.stdout,
  });

  const treeRes = ghApiWithJson(
    'POST',
    `repos/${OWNER}/${REPO}/git/trees`,
    { tree: treeEntries },
    '.sha'
  );

  const refCheck = runGh(['api', `repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`, '--jq', '.object.sha'], {
    allowFail: true,
  });
  const parents = refCheck.ok && refCheck.stdout ? [refCheck.stdout] : [];

  const commitRes = ghApiWithJson(
    'POST',
    `repos/${OWNER}/${REPO}/git/commits`,
    {
      message: `deploy: Dream Studio 3D v3.0.1 static build (${new Date().toISOString()})`,
      tree: treeRes.stdout,
      parents,
    },
    '.sha'
  );

  if (refCheck.ok) {
    ghApiWithJson('PATCH', `repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
      sha: commitRes.stdout,
      force: true,
    });
  } else {
    ghApiWithJson('POST', `repos/${OWNER}/${REPO}/git/refs`, {
      ref: `refs/heads/${BRANCH}`,
      sha: commitRes.stdout,
    });
  }
  console.log(`✅ Branch ${BRANCH} updated to commit ${commitRes.stdout.slice(0, 7)}`);

  // Enable or update GitHub Pages
  const pagesCheck = runGh(['api', `repos/${OWNER}/${REPO}/pages`, '--jq', '.html_url'], { allowFail: true });
  const pagesBody = {
    build_type: 'legacy',
    source: {
      branch: BRANCH,
      path: '/',
    },
  };
  if (!pagesCheck.ok) {
    console.log('🌐 Enabling GitHub Pages...');
    ghApiWithJson('POST', `repos/${OWNER}/${REPO}/pages`, pagesBody);
  } else {
    console.log('🌐 Ensuring GitHub Pages points to gh-pages /...');
    ghApiWithJson('PUT', `repos/${OWNER}/${REPO}/pages`, pagesBody, null, { allowFail: true });
  }

  let liveUrl = `https://${OWNER}.github.io/${REPO}/`;
  for (let i = 0; i < 18; i++) {
    await sleep(5000);
    const st = runGh(['api', `repos/${OWNER}/${REPO}/pages`, '--jq', '.status + "|" + .html_url'], {
      allowFail: true,
    });
    if (st.ok && st.stdout) {
      const [status, url] = st.stdout.split('|');
      if (url) liveUrl = url;
      console.log(`  ⏳ Pages status: ${status || 'building'} (${liveUrl})`);
      if (status === 'built') break;
    }
  }

  console.log(`🚀 GitHub Pages URL: ${liveUrl}`);
}

main().catch(err => {
  console.error('❌ Deployment failed:', err.message || err);
  process.exit(1);
});
