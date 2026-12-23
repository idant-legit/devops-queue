import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createGitHub } from '../site/github.js';
import { mergeIssue, toQueue } from '../site/queue.js';

const { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: token, GITHUB_EVENT_PATH: eventPath } = process.env;
const apiUrl = process.env.GITHUB_API_URL ?? 'https://api.github.com';
const serverUrl = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
const REMOVED_ACTIONS = new Set(['deleted', 'transferred']);
const MISSING_STATUSES = new Set([404, 410]);

if (!repo) throw new Error('GITHUB_REPOSITORY is required, for example owner/devops-queue');

const github = createGitHub({ apiUrl, repo, token });

async function readFreshIssue(number) {
  try {
    return await github.readIssue(number);
  } catch (error) {
    if (MISSING_STATUSES.has(error.status)) return null;
    throw error;
  }
}

async function applyEvent(issues) {
  if (!eventPath) return issues;
  const event = JSON.parse(await readFile(eventPath, 'utf8'));
  if (!event.issue) return issues;
  const { number } = event.issue;
  const fresh = REMOVED_ACTIONS.has(event.action) ? null : await readFreshIssue(number);
  return mergeIssue(issues, number, fresh);
}

const requests = toQueue(await applyEvent(await github.listOpenIssues()));
const queue = { apiUrl, repo, repoUrl: `${serverUrl}/${repo}`, updatedAt: new Date().toISOString(), requests };

await rm('_site', { recursive: true, force: true });
await mkdir('_site');
await cp('site', '_site', { recursive: true });
await writeFile('_site/queue.json', JSON.stringify(queue));
console.log(`Built the queue page with ${requests.length} open request(s)`);
