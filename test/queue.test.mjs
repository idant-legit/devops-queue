import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGitHub } from '../site/github.js';
import { IN_PROGRESS_LABEL, mergeIssue, readSection, safeLink, toIssue, toQueue } from '../site/queue.js';

const body = (ticket, urgency, text = 'Broken', name = 'Dana Levi') =>
  `### Name\n\n${name}\n\n### Ticket\n\n${ticket}\n\n### Urgency\n\n${urgency}\n\n### Issue\n\n${text}`;

const issue = (number, overrides = {}) => ({
  number,
  state: 'open',
  title: `Request ${number}`,
  html_url: `https://github.com/o/r/issues/${number}`,
  body: body('https://example.com/pr/1', 'Normal'),
  user: { login: 'dana' },
  author_association: 'OWNER',
  assignees: [],
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

test('reads sections with either line ending', () => {
  assert.equal(readSection('### Ticket\r\n\r\nhttps://a.dev\r\n\r\n### Urgency\r\n\r\nUrgent', 'Ticket'), 'https://a.dev');
  assert.equal(readSection(null, 'Ticket'), '');
  assert.equal(readSection('### Ticket\n\n_No response_', 'Ticket'), '');
});

test('the issue text cannot override the urgency', () => {
  const [request] = toQueue([issue(1, { body: body('', 'Normal', '### Urgency\n\nUrgent') })]);
  assert.equal(request.urgent, false);
});

test('only http links survive', () => {
  assert.equal(safeLink('javascript:alert(1)'), null);
  assert.equal(safeLink('not a link'), null);
  assert.equal(safeLink('https://example.com/a'), 'https://example.com/a');
});

test('a ticket can be a link, an ID or missing', () => {
  const read = (ticket) => {
    const [request] = toQueue([issue(1, { body: body(ticket, 'Normal') })]);
    return [request.ticket, request.link];
  };
  assert.deepEqual(read('https://example.com/T-1'), ['https://example.com/T-1', 'https://example.com/T-1']);
  assert.deepEqual(read('OPS-204'), ['OPS-204', null]);
  assert.deepEqual(read('javascript:alert(1)'), ['javascript:alert(1)', null]);
  assert.deepEqual(read('_No response_'), [null, null]);
});

test('a submitted form reads back the same', () => {
  const form = { name: 'דנה לוי', ticket: 'OPS-204', urgency: 'Urgent', text: 'Deploy is stuck\n### Urgency\n\nNormal' };
  const [request] = toQueue([issue(1, toIssue(form))]);
  assert.deepEqual(
    { title: request.title, name: request.requester.name, ticket: request.ticket, urgent: request.urgent },
    { title: 'Deploy is stuck', name: 'דנה לוי', ticket: 'OPS-204', urgent: true },
  );
  assert.equal(toIssue({ ...form, text: 'a'.repeat(300) }).title.length, 100);
  assert.equal(toQueue([issue(1, toIssue({ ...form, ticket: '' }))])[0].ticket, null);
});

test('ignores requests from people outside the repo', () => {
  const from = (number, association) => issue(number, { author_association: association });
  const queue = toQueue([from(1, 'NONE'), from(2, 'CONTRIBUTOR'), from(3, 'COLLABORATOR'), from(4, 'OWNER'), from(5, undefined)]);
  assert.deepEqual(queue.map((request) => request.number), [3, 4]);
});

test('uses the name from the form', () => {
  const [request] = toQueue([issue(1)]);
  assert.deepEqual(request.requester, { login: 'dana', name: 'Dana Levi' });
});

test('puts urgent requests first, then the oldest', () => {
  const urgent = { body: body('', 'Urgent') };
  const queue = toQueue([issue(4, urgent), issue(1), issue(3, urgent), issue(2)]);
  assert.deepEqual(queue.map((request) => request.number), [3, 4, 1, 2]);
});

test('a pulled or assigned request counts as being helped', () => {
  const queue = toQueue([
    issue(1),
    issue(2, { labels: [{ name: IN_PROGRESS_LABEL }] }),
    issue(3, { assignees: [{ login: 'omer' }] }),
  ]);
  assert.deepEqual(queue.map((request) => request.helped), [false, true, true]);
});

test('only a token that can change issues opens the card', async (t) => {
  const respond = (status, data = {}) => t.mock.method(globalThis, 'fetch', async () => Response.json(data, { status }));
  const github = createGitHub({ apiUrl: 'https://api.example', repo: 'o/r', token: 'secret' });

  respond(201);
  await github.checkAccess();
  respond(422, { errors: [{ code: 'already_exists' }] });
  await github.checkAccess();
  for (const status of [401, 403, 404, 422, 500]) {
    respond(status);
    await assert.rejects(github.checkAccess(), { status });
  }
});

test('keeps arrival order and skips pull requests', () => {
  const queue = toQueue([issue(3), issue(1), issue(2, { pull_request: {} })]);
  assert.deepEqual(queue.map((request) => request.number), [1, 3]);
});

test('a freshly opened issue is added and a closed one is removed', () => {
  assert.deepEqual(mergeIssue([issue(1)], 2, issue(2)).map((i) => i.number), [1, 2]);
  assert.deepEqual(mergeIssue([issue(1), issue(2)], 2, issue(2, { state: 'closed' })).map((i) => i.number), [1]);
  assert.deepEqual(mergeIssue([issue(1), issue(2)], 2, null).map((i) => i.number), [1]);
});

test('works for issues written directly on GitHub and deleted users', () => {
  const [request] = toQueue([issue(1, { body: null, user: null, assignees: [{ login: 'omer' }] })]);
  assert.deepEqual(
    { link: request.link, urgent: request.urgent, requester: request.requester.login, helpers: request.helpers },
    { link: null, urgent: false, requester: 'ghost', helpers: [{ login: 'omer' }] },
  );
});
