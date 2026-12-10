// HTP contribution Worker: sanitizes a report and commits it to GitHub.
// Env: GITHUB_TOKEN (secret), GITHUB_REPO, ALLOWED_ORIGINS, GITHUB_BRANCH (optional, default "main")

const MAX_BYTES = 10 * 1024 * 1024;
const PER_HOUR = 20;
const hits = new Map();

function markdown(r) {
  const o = (r.structured && r.structured.overall) || {};
  const dims = (r.structured && r.structured.dimensions) || [];
  return [
    `# HTP contribution ${r.id}`, '',
    `Date: ${r.date} | Level: ${o.risk_level_label || r.risk_level || '-'}`, '',
    r.image_file ? `![drawing](${r.image_file})\n` : '',
    o.headline ? `> ${o.headline}\n` : '',
    dims.length ? ['| Dimension | Score |', '|---|---|', ...dims.map((d) => `| ${d.label} | ${d.score} |`), ''].join('\n') : '',
    '## Report', '', r.reply || '-', '', '---',
    'Voluntarily contributed. For research only, not a clinical diagnosis.', '',
  ].join('\n');
}

async function gh(env, path, method = 'GET', body) {
  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/git/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'htp-contribute',
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) {
    const err = new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// Commit all files in one commit. files: [{ path, content }] (text) or [{ path, base64 }] (binary)
async function commitFiles(env, files, message) {
  const ref = `heads/${env.GITHUB_BRANCH || 'main'}`;
  const tree = await Promise.all(files.map(async (f) => f.base64
    ? { path: f.path, mode: '100644', type: 'blob', sha: (await gh(env, 'blobs', 'POST', { content: f.base64, encoding: 'base64' })).sha }
    : { path: f.path, mode: '100644', type: 'blob', content: f.content }));
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = (await gh(env, `ref/${ref}`)).object.sha;
    const base = (await gh(env, `commits/${head}`)).tree.sha;
    const newTree = (await gh(env, 'trees', 'POST', { base_tree: base, tree })).sha;
    const commit = (await gh(env, 'commits', 'POST', { message, tree: newTree, parents: [head] })).sha;
    try {
      return await gh(env, `refs/${ref}`, 'PATCH', { sha: commit, force: false });
    } catch (e) {
      if (e.status !== 422 || attempt === 2) throw e; // branch moved meanwhile: retry on the new head
    }
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const ok = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': ok ? origin : 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers: cors });

    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: cors });
    if (req.method !== 'POST') return reply({ success: false, error: 'Method not allowed' }, 405);
    if (!ok) return reply({ success: false, error: 'Origin not allowed' }, 403);

    const key = `${req.headers.get('CF-Connecting-IP')}:${Math.floor(Date.now() / 3.6e6)}`;
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    if (hits.size > 5000) hits.clear();
    if (n > PER_HOUR) return reply({ success: false, error: 'Too many requests, try later' }, 429);

    const text = await req.text();
    if (text.length > MAX_BYTES) return reply({ success: false, error: 'Payload too large' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ success: false, error: 'Invalid JSON' }, 400); }
    if (!data || (!String(data.reply || '').trim() && !data.structured)) {
      return reply({ success: false, error: 'Missing report' }, 400);
    }

    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const id = `${now.replace(/\D/g, '').slice(0, 14)}-${crypto.randomUUID().slice(0, 8)}`;
    const dir = `contributions/${date}/${id}`;

    try {
      const files = [];
      let image_file = '';
      const m = String(data.image_base64 || '').match(/^data:image\/(png|jpe?g);base64,(.+)$/);
      if (m) {
        image_file = m[1] === 'png' ? 'drawing.png' : 'drawing.jpg';
        files.push({ path: `${dir}/${image_file}`, base64: m[2] });
      }
      const meta = data.meta || {};
      const record = {
        id, date, image_file,
        risk_level: String(meta.risk_level || ''),
        pipeline: String(meta.pipeline || ''),
        structured: data.structured || null,
        stages: data.stages || null,
        reply: String(data.reply || ''),
      };
      files.push({ path: `${dir}/report.json`, content: JSON.stringify(record, null, 2) });
      files.push({ path: `${dir}/README.md`, content: markdown(record) });
      await commitFiles(env, files, `contribution: ${id}`);
    } catch (e) {
      console.error(e);
      return reply({ success: false, error: 'Save failed, try later' }, 502);
    }
    return reply({ success: true, message: 'Thanks for your contribution!', id });
  },
};
