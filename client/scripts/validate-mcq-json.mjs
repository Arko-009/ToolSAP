import fs from 'node:fs';
import path from 'node:path';

const clientDir = path.resolve(import.meta.dirname, '..');
const publicDir = path.join(clientDir, 'public');
const manifestPath = path.join(clientDir, 'src/data/mcqManifest.ts');

const VALID_DIFFICULTIES = new Set([
  'easy',
  'medium',
  'hardcore',
  'professionals',
  'beginner',
  'intermediate',
  'advanced',
]);

function fail(message) {
  console.error(`[validate-mcq-json] ERROR: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) {
  fail(`Manifest not found at ${manifestPath}`);
}

const manifestText = fs.readFileSync(manifestPath, 'utf-8');

// Extract manifest entries from mcqPackManifests array in mcqManifest.ts
const packBlockMatch = manifestText.match(/export const mcqPackManifests:[\s\S]*?=\s*\[([\s\S]*?)\];/);
if (!packBlockMatch) {
  fail('Could not locate mcqPackManifests array in src/data/mcqManifest.ts');
}

const entryRegex =
  /id:\s*'([^']+)'[\s\S]*?questionCount:\s*(\d+)[\s\S]*?jsonPaths:\s*\[\s*'([^']+)'\s*\]/g;

const entries = [];
let match;
while ((match = entryRegex.exec(packBlockMatch[1])) !== null) {
  entries.push({
    id: match[1],
    declaredCount: Number(match[2]),
    jsonPath: match[3],
  });
}

if (entries.length === 0) {
  fail('No pack entries parsed from mcqPackManifests');
}

const seenQuestionIds = new Set();
let totalQuestions = 0;

for (const entry of entries) {
  const diskPath = path.join(publicDir, entry.jsonPath.replace(/^\//, ''));
  if (!fs.existsSync(diskPath)) {
    fail(`Missing JSON shard for pack "${entry.id}": ${diskPath}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(diskPath, 'utf-8'));
  } catch (err) {
    fail(`Invalid JSON syntax in ${entry.jsonPath}: ${err.message}`);
  }

  if (!Array.isArray(parsed)) {
    fail(`${entry.jsonPath} must export a top-level JSON array of questions`);
  }

  if (parsed.length !== entry.declaredCount) {
    fail(
      `Count mismatch for "${entry.id}": mcqManifest.ts declares questionCount=${entry.declaredCount}, but ${entry.jsonPath} contains ${parsed.length} questions.`
    );
  }

  parsed.forEach((q, idx) => {
    const loc = `${entry.jsonPath}[${idx}]`;
    if (!q || typeof q !== 'object') fail(`${loc} must be an object`);
    if (typeof q.id !== 'string' || !q.id.trim()) fail(`${loc} missing valid string id`);
    if (seenQuestionIds.has(q.id)) fail(`Duplicate question id "${q.id}" found at ${loc}`);
    seenQuestionIds.add(q.id);

    if (typeof q.domainSlug !== 'string' || !q.domainSlug.trim()) fail(`${loc} (${q.id}) missing domainSlug`);
    if (typeof q.topic !== 'string' || !q.topic.trim()) fail(`${loc} (${q.id}) missing topic`);
    if (!VALID_DIFFICULTIES.has(q.difficulty)) {
      fail(`${loc} (${q.id}) invalid difficulty "${q.difficulty}"`);
    }
    if (typeof q.question !== 'string' || !q.question.trim()) fail(`${loc} (${q.id}) missing question text`);
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => typeof o !== 'string' || !o.trim())) {
      fail(`${loc} (${q.id}) options must be an array of 4 non-empty strings`);
    }
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      fail(`${loc} (${q.id}) correctIndex must be an integer between 0 and 3`);
    }
    if (typeof q.explanation !== 'string' || !q.explanation.trim()) {
      fail(`${loc} (${q.id}) missing explanation`);
    }
  });

  totalQuestions += parsed.length;
}

console.log(`[validate-mcq-json] OK: ${entries.length} shards validated, ${totalQuestions} unique questions verified.`);

