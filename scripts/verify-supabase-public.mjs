import { loadEnv } from 'vite';

const root = process.cwd();
const env = { ...loadEnv('production', root, ''), ...process.env };
const supabaseUrl = env.VITE_SUPABASE_URL?.trim() ?? '';
const anonKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || env.VITE_SUPABASE_ANON_KEY?.trim() || '';

if (!supabaseUrl || !anonKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY.');
  process.exit(1);
}

const headers = {
  apikey: anonKey,
  Authorization: `Bearer ${anonKey}`,
};

async function checkEndpoint(label, path, { expectBlocked = false } = {}) {
  const url = new URL(path, supabaseUrl);
  const response = await fetch(url, { headers });
  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  if (expectBlocked) {
    if (response.ok) {
      console.error(`[FAIL] ${label}: expected anonymous read to be blocked, got HTTP ${response.status}`);
      return false;
    }
    console.log(`[PASS] ${label}: anonymous read blocked (HTTP ${response.status})`);
    return true;
  }

  if (!response.ok) {
    console.error(`[FAIL] ${label}: HTTP ${response.status} — ${typeof body === 'object' ? JSON.stringify(body) : body}`);
    return false;
  }

  const count = Array.isArray(body) ? body.length : 0;
  console.log(`[PASS] ${label}: HTTP ${response.status} (${count} row${count === 1 ? '' : 's'} sampled)`);
  return true;
}

const checks = [
  ['Published creators', '/rest/v1/creators?select=id,name,slug,bio,country_name,follower_count&status=eq.published&limit=1'],
  ['Draft creators (expect 0)', '/rest/v1/creators?select=id&status=eq.draft&limit=1'],
  ['Published products + type', '/rest/v1/products?select=id,name,slug,description,image_url,product_types(name)&status=eq.published&limit=1'],
  ['Draft products (expect 0)', '/rest/v1/products?select=id&status=eq.draft&limit=1'],
  ['Active creator_gear + evidence', '/rest/v1/creator_gear?select=product_id,verification_status,source_id,last_verified_at&status=eq.active&limit=1'],
  ['Active affiliate_links', '/rest/v1/affiliate_links?select=id,product_id,retailer_id,affiliate_url&status=eq.active&limit=1'],
  ['Retailers', '/rest/v1/retailers?select=id,name&limit=1'],
];

let allPassed = true;
for (const [label, path] of checks) {
  const ok = await checkEndpoint(label, path);
  if (!ok) allPassed = false;
}

const feedbackBlocked = await checkEndpoint('Public feedback SELECT blocked', '/rest/v1/creatorgear_public_feedback?select=id&limit=1', {
  expectBlocked: true,
});
if (!feedbackBlocked) allPassed = false;

if (!allPassed) {
  process.exit(1);
}
