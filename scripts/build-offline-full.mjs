import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const tmpDir = path.join(projectRoot, 'dist-offline');
const outDir = path.join(projectRoot, 'release');
const outFile = path.join(outDir, 'dream-studio-3d-v3.0.1-offline-full.html');

async function run() {
  console.log('📦 Building full offline single-file HTML (with embedded GLBs + Draco WASM)...');
  await build({
    configFile: false,
    base: './',
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 2500,
      outDir: 'dist-offline',
      emptyOutDir: true,
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  const htmlPath = path.join(tmpDir, 'index.html');
  const assetsDir = path.join(tmpDir, 'assets');
  let html = fs.readFileSync(htmlPath, 'utf8');

  const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  const cssFile = files.find(f => f.endsWith('.css'));
  const jsFile = files.find(f => f.endsWith('.js'));

  if (!jsFile) {
    throw new Error('Expected a single JS bundle in dist-offline/assets/ but none was found.');
  }

  // Gather manifest.json, Draco WASM decoder, and all enabled GLB files
  const modelsDir = path.join(projectRoot, 'public', 'models');
  const dracoDir = path.join(projectRoot, 'public', 'draco');
  const manifestPath = path.join(modelsDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const neededFiles = new Set();
  for (const entry of Object.values(manifest.slots || {})) {
    if (entry && entry.enabled && entry.file) {
      neededFiles.add(entry.file.replace(/^\.?\//, ''));
    }
  }
  for (const entry of Object.values(manifest.props || {})) {
    if (entry && entry.enabled && entry.file) {
      neededFiles.add(entry.file.replace(/^\.?\//, ''));
    }
  }

  const modelsB64 = {};
  for (const fname of neededFiles) {
    const fpath = path.join(modelsDir, fname);
    if (!fs.existsSync(fpath)) {
      throw new Error(`Enabled GLB asset not found: ${fpath}`);
    }
    const raw = fs.readFileSync(fpath);
    modelsB64[fname] = raw.toString('base64');
    console.log(`  ✔ Embedded GLB: ${fname} (${(raw.length / (1024 * 1024)).toFixed(2)} MB raw)`);
  }

  const dracoWasmWrapperJs = fs.readFileSync(path.join(dracoDir, 'draco_wasm_wrapper.js'), 'utf8');
  const dracoDecoderWasmB64 = fs.readFileSync(path.join(dracoDir, 'draco_decoder.wasm')).toString('base64');
  console.log('  ✔ Embedded Draco WASM decoder (draco_wasm_wrapper.js + draco_decoder.wasm)');

  const embeddedPayload = {
    manifest,
    dracoWasmWrapperJs,
    dracoDecoderWasmB64,
    modelsB64,
  };
  const safePayloadJson = JSON.stringify(embeddedPayload).replace(/<\/script/gi, '<\\/script');

  // Inline CSS safely
  if (cssFile) {
    const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
    const cssLinkRe = new RegExp(`<link[^>]*href=["']\\.?/?assets/${cssFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`, 'i');
    if (cssLinkRe.test(html)) {
      html = html.replace(cssLinkRe, () => `<style>\n${css}\n</style>`);
    } else {
      html = html.replace('</head>', () => `<style>\n${css}\n</style>\n</head>`);
    }
  }

  // Inline embedded assets + JS bundle safely
  const rawJs = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');
  const jsScriptRe = new RegExp(`<script[^>]*src=["']\\.?/?assets/${jsFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>\\s*</script>`, 'i');
  if (jsScriptRe.test(html)) {
    html = html.replace(
      jsScriptRe,
      () => `<script>window.__DS3D_EMBEDDED_ASSETS__ = ${safePayloadJson};</script>\n<script type="module">\n${safeJs}\n</script>`
    );
  } else {
    throw new Error(`Could not locate <script> tag referencing ${jsFile} in dist-offline/index.html.`);
  }

  // Strip leftover modulepreload links
  html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '');

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const sizeMB = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
  console.log(`✅ Offline Full HTML generated: ${outFile} (${sizeMB} MB, ${neededFiles.size} GLBs embedded)`);
}

run().catch(err => {
  console.error('❌ Offline full build failed:', err);
  process.exit(1);
});
