import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const tmpDir = path.join(projectRoot, 'dist-single');
const outDir = path.join(projectRoot, 'dist');
const outFile = path.join(outDir, 'dream-studio-3d-v3.0.1-standalone.html');

async function run() {
  console.log('📦 Building single-file standalone bundle...');
  await build({
    configFile: false,
    base: './',
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 2000,
      outDir: 'dist-single',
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
    throw new Error('Expected a single JS bundle in dist-single/assets/ but none was found.');
  }

  // Inline CSS using callback replacement to avoid $-pattern corruption
  if (cssFile) {
    const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
    const cssLinkRe = new RegExp(`<link[^>]*href=["']\\.?/?assets/${cssFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`, 'i');
    if (cssLinkRe.test(html)) {
      html = html.replace(cssLinkRe, () => `<style>\n${css}\n</style>`);
    } else {
      html = html.replace('</head>', () => `<style>\n${css}\n</style>\n</head>`);
    }
  }

  // Inline JS safely: escape </script and use callback replacement to protect $& / $' in Three.js
  const rawJs = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');
  const jsScriptRe = new RegExp(`<script[^>]*src=["']\\.?/?assets/${jsFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>\\s*</script>`, 'i');
  if (jsScriptRe.test(html)) {
    html = html.replace(jsScriptRe, () => `<script type="module">\n${safeJs}\n</script>`);
  } else {
    throw new Error(`Could not locate <script> tag referencing ${jsFile} in dist-single/index.html.`);
  }

  // Also strip any leftover modulepreload links pointing at local ./assets/
  html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '');

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, html, 'utf8');

  // Remove temporary build directory
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const sizeMB = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
  console.log(`✅ Standalone HTML generated: ${outFile} (${sizeMB} MB)`);
}

run().catch(err => {
  console.error('❌ Single-file build failed:', err);
  process.exit(1);
});
