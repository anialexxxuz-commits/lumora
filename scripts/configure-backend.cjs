const { readFileSync, writeFileSync } = require('node:fs');

function configureBackend(html, env) {
  const { NUO_BACKEND: mode, NUO_LOCAL_SUPABASE_URL: url, NUO_LOCAL_SUPABASE_ANON_KEY: key } = env;
  if (!mode && !url && !key) return html;
  if (mode !== 'local' || !url || !key) {
    throw new Error('Local Nuo builds require NUO_BACKEND=local, NUO_LOCAL_SUPABASE_URL and NUO_LOCAL_SUPABASE_ANON_KEY');
  }
  let endpoint;
  try { endpoint = new URL(url); } catch { throw new Error('Invalid local Supabase URL'); }
  if (endpoint.protocol !== 'http:' || !['127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
      !endpoint.port || endpoint.username || endpoint.password || endpoint.pathname !== '/' ||
      endpoint.search || endpoint.hash) {
    throw new Error('Use a local Supabase origin such as http://127.0.0.1:54321');
  }
  const token = key.match(/^[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+$/);
  let role;
  if (token) {
    try { role = JSON.parse(Buffer.from(token[1], 'base64url').toString('utf8'))?.role; } catch {}
  }
  if (role !== 'anon' && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error('Use the local Supabase public/publishable key, never a server key');
  }
  const declaration = /^const SBURL='([^'\r\n]+)',SBKEY='([^'\r\n]+)';$/gm;
  const matches = [...html.matchAll(declaration)];
  if (matches.length !== 1) throw new Error('Expected exactly one Nuo backend declaration');
  const [, originalUrl, originalKey] = matches[0];
  if (key === originalKey) throw new Error('Use a local key, not the default Nuo key');
  const configured = html.replace(declaration, () =>
    'const SBURL=' + JSON.stringify(endpoint.origin) + ',SBKEY=' + JSON.stringify(key) + ';');
  if (configured.includes(new URL(originalUrl).hostname) || configured.includes(originalKey)) {
    throw new Error('The generated HTML still contains the original backend configuration');
  }
  return configured;
}

if (require.main === module) {
  try {
    const path = process.argv[2] || 'dist/index.html';
    const html = readFileSync(path, 'utf8');
    const configured = configureBackend(html, process.env);
    if (configured !== html) writeFileSync(path, configured);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { configureBackend };
