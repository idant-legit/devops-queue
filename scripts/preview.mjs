import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { toQueue } from '../site/queue.js';

const PORT = Number(process.env.PORT ?? 4872);
const REPO = 'example/devops-queue';
const REPO_URL = `https://github.com/${REPO}`;
const API_PATH = `/api/repos/${REPO}`;
const TOKEN = 'demo';
const CONTENT_TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

const sample = (number, title, name, ticket, urgency, minutes) => ({
  number,
  title,
  state: 'open',
  html_url: `${REPO_URL}/issues/${number}`,
  body: `### Name\n\n${name}\n\n### Ticket\n\n${ticket}\n\n### Urgency\n\n${urgency}\n\n### Issue\n\n${title}`,
  user: { login: 'sample-owner' },
  author_association: 'OWNER',
  assignees: [],
  labels: [],
  created_at: minutesAgo(minutes),
});

let issues = [
  sample(11, 'Need a new S3 bucket for exports', 'Sample One', 'OPS-204', 'Normal', 95),
  sample(12, 'Helm chart fails lint', 'Sample Two', '_No response_', 'Normal', 60),
  sample(13, 'Staging deploy is stuck on image pull', 'Sample Three', 'https://example.com/tickets/OPS-198', 'Urgent', 42),
  sample(14, 'Pipeline can’t read a secret after the runner image was upgraded', 'Sample Four', 'https://example.com/tickets/OPS-211', 'Normal', 5),
];

let lastNumber = 14;

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
}

async function handleApi(request, path) {
  if (request.headers.authorization !== `Bearer ${TOKEN}`) return [401, { message: 'Bad credentials' }];
  const body = await readBody(request);
  if (path === '/labels') return [422, { errors: [{ code: 'already_exists' }] }];
  if (path === '/issues' && request.method === 'POST') {
    const number = (lastNumber += 1);
    const issue = { ...sample(number, body.title, '', '', '', 0), body: body.body };
    issues.push(issue);
    return [201, issue];
  }
  if (path === '/issues') return [200, issues];
  const [, number, action] = path.match(/^\/issues\/(\d+)(\/labels)?$/) ?? [];
  const issue = issues.find((candidate) => candidate.number === Number(number));
  if (!issue) return [404, { message: 'Not Found' }];
  if (action) {
    issue.labels = body.labels.map((name) => ({ name }));
    return [200, issue.labels];
  }
  issues = issues.filter((candidate) => candidate !== issue);
  return [200, { ...issue, state: body.state }];
}

async function readAsset(path) {
  const file = normalize(path === '/' ? '/index.html' : path);
  try {
    return [200, await readFile(join('site', file)), CONTENT_TYPES[extname(file)] ?? 'application/octet-stream'];
  } catch {
    return [404, 'Not found', 'text/plain'];
  }
}

async function respond(request) {
  const { pathname } = new URL(request.url, `http://${request.headers.host}`);
  if (pathname.startsWith(API_PATH)) {
    const [status, data] = await handleApi(request, pathname.slice(API_PATH.length));
    return [status, JSON.stringify(data), 'application/json'];
  }
  if (pathname === '/queue.json') {
    const queue = { apiUrl: '/api', repo: REPO, repoUrl: REPO_URL, updatedAt: new Date().toISOString(), requests: toQueue(issues) };
    return [200, JSON.stringify(queue), 'application/json'];
  }
  return readAsset(pathname);
}

createServer(async (request, response) => {
  const [status, body, type] = await respond(request);
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  response.end(body);
}).listen(PORT, '127.0.0.1', () => console.log(`Preview with sample data: http://127.0.0.1:${PORT} (team and DevOps token: ${TOKEN})`));
