import { setBusy, showCard, showDesk, showLocked, showMessage } from './desk.js';
import { createGitHub, isRejected } from './github.js';
import { inQueueOrder, toQueue, toRequest } from './queue.js';
import { enableSignup, updateTokenField } from './signup.js';
import { currentNumber, forgetCurrent, forgetToken, saveCurrent, saveToken, savedToken } from './storage.js';

const REFRESH_MS = 30_000;
const PUBLISH_GRACE_MS = 20_000;
const UNITS = [['day', 86_400], ['hour', 3_600], ['minute', 60]];
const LOAD_FAILED = 'The queue could not be loaded. Trying again every 30 seconds.';
const ACTION_FAILED = 'GitHub did not accept that. Try again.';
const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

const byId = (id) => document.getElementById(id);
const rowTemplate = byId('row');
const personTemplate = byId('person');
const doneTemplate = byId('done-button');

let source = null;
let github = null;
let issues = [];
let submitted = [];
let revision = 0;
let isActing = false;
let shownRows = '';

function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date)) / 1000);
  const [unit, size] = UNITS.find(([, unitSize]) => seconds >= unitSize) ?? [];
  return unit ? relativeTime.format(-Math.floor(seconds / size), unit) : 'just now';
}

function initials(name) {
  const [first, second] = name.split(/[\s._-]+/).filter(Boolean);
  const letters = second ? [[...first][0], [...second][0]] : [...name].slice(0, 2);
  return letters.join('').toUpperCase();
}

function renderPerson({ name, login }) {
  const person = personTemplate.content.cloneNode(true);
  const label = name || login;
  person.querySelector('.avatar').textContent = initials(label);
  person.querySelector('.login').textContent = label;
  person.querySelector('.login').title = label;
  return person;
}

function renderHelpers(request) {
  const people = document.createElement('div');
  people.className = 'people';
  people.append(...(request.helpers.length > 0 ? request.helpers.map(renderPerson) : ['DevOps']));
  if (!github) return [people];

  const done = doneTemplate.content.cloneNode(true);
  const button = done.querySelector('button');
  button.dataset.number = request.number;
  button.setAttribute('aria-label', `Mark #${request.number} as done`);
  return [people, done];
}

function renderTime(request) {
  const time = document.createElement('time');
  time.dateTime = request.createdAt;
  return [time];
}

function renderRow(request) {
  const row = rowTemplate.content.cloneNode(true);
  const title = row.querySelector('.title a');
  const link = row.querySelector('.link');
  const ticketId = row.querySelector('.ticket-id');

  row.querySelector('.number').textContent = `#${request.number}`;
  title.textContent = request.title;
  title.href = request.url;
  row.querySelector('.urgent').hidden = !request.urgent;
  if (request.link) {
    link.href = request.link;
    link.textContent = request.link.replace(/^https?:\/\//, '');
    link.hidden = false;
  } else if (request.ticket) {
    ticketId.textContent = `Ticket ${request.ticket}`;
    ticketId.hidden = false;
  }
  row.querySelector('.person').append(renderPerson(request.requester));
  row.querySelector('.last-content').append(...(request.helped ? renderHelpers(request) : renderTime(request)));
  return row;
}

function renderRows(requests) {
  const rows = JSON.stringify([requests, Boolean(github)]);
  if (rows === shownRows) return;
  shownRows = rows;

  const waiting = requests.filter((request) => !request.helped);
  const helping = requests.filter((request) => request.helped);
  byId('waiting').replaceChildren(...waiting.map(renderRow));
  byId('helping').replaceChildren(...helping.map(renderRow));
  byId('waiting-count').textContent = waiting.length;
  byId('helping-count').textContent = helping.length;
  byId('waiting-table').hidden = waiting.length === 0;
  byId('waiting-empty').hidden = waiting.length > 0;
  byId('helping-section').hidden = helping.length === 0;
  byId('queue').hidden = false;
}

function render(requests, status) {
  renderRows(requests);
  for (const time of document.querySelectorAll('#waiting time')) time.textContent = timeAgo(time.dateTime);
  byId('summary').textContent = `Urgent first, then oldest. ${status}`;
  byId('summary').classList.remove('failed');
}

function renderLive() {
  const requests = toQueue(issues);
  if (!requests.some((request) => request.number === currentNumber())) forgetCurrent();
  render(requests, 'Live from GitHub.');
  showDesk(requests);
}

function isUnpublished(request) {
  const isListed = source.requests.some(({ number }) => number === request.number);
  return !isListed && new Date(source.updatedAt) - new Date(request.createdAt) < PUBLISH_GRACE_MS;
}

function renderPublished() {
  submitted = submitted.filter(isUnpublished);
  render(inQueueOrder([...source.requests, ...submitted]), `Last change ${timeAgo(source.updatedAt)}.`);
}

function lock(message = '', isFailure = false) {
  github = null;
  forgetToken();
  updateTokenField();
  showLocked();
  showMessage(message, isFailure);
  renderPublished();
}

function addSubmitted(issue) {
  if (github) {
    revision += 1;
    issues = [...issues, issue];
    renderLive();
    return;
  }
  submitted.push(toRequest(issue));
  renderPublished();
}

async function loadPublished() {
  const response = await fetch('queue.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  source = await response.json();
  enableSignup(source, addSubmitted);
  byId('done-link').href = `${source.repoUrl}/issues?q=is%3Aissue+is%3Aclosed`;
  byId('done-link').hidden = false;
  byId('open-card').disabled = false;
}

async function loadLive() {
  const startedAt = revision;
  const loaded = await github.listOpenIssues();
  if (startedAt !== revision || !github) return;
  issues = loaded;
  renderLive();
}

async function refresh() {
  if (isActing) return;
  try {
    if (github) {
      await loadLive();
      return;
    }
    await loadPublished();
    if (!github) renderPublished();
  } catch (error) {
    console.error('Loading the queue failed', error);
    if (github && error.status === 401) {
      lock('This token no longer works. Enter a new one.', true);
      return;
    }
    byId('summary').textContent = LOAD_FAILED;
    byId('summary').classList.add('failed');
  }
}

async function act(action) {
  if (isActing) return;
  isActing = true;
  revision += 1;
  setBusy(true);
  let failure = '';
  try {
    await action();
  } catch (error) {
    console.error('Updating the queue failed', error);
    failure = ACTION_FAILED;
  }
  isActing = false;
  setBusy(false);
  if (!github) return;
  renderLive();
  if (failure) showMessage(failure, true);
}

async function finish(number) {
  await github.finish(number);
  issues = issues.filter((issue) => issue.number !== number);
}

async function pull() {
  issues = await github.listOpenIssues();
  const next = toQueue(issues).find((request) => !request.helped);
  if (!next) return;

  const previous = currentNumber();
  const labels = await github.take(next.number);
  issues = issues.map((issue) => (issue.number === next.number ? { ...issue, labels } : issue));
  saveCurrent(next.number);
  if (issues.some((issue) => issue.number === previous)) await finish(previous);
}

async function unlock(token) {
  const candidate = createGitHub({ apiUrl: source.apiUrl, repo: source.repo, token });
  setBusy(true);
  showMessage('Checking the token…');
  try {
    await candidate.checkAccess();
    issues = await candidate.listOpenIssues();
    github = candidate;
    revision += 1;
    saveToken(token);
    updateTokenField();
    byId('unlock-form').reset();
  } catch (error) {
    console.error('Unlocking failed', error);
    if (isRejected(error)) forgetToken();
    showMessage(isRejected(error) ? 'This token doesn’t work here. Check it and try again.' : 'GitHub could not be reached. Try again.', true);
  }
  setBusy(false);
  if (github) renderLive();
}

byId('open-card').addEventListener('click', () => {
  showCard(true);
  byId('token').focus();
});

byId('unlock-form').addEventListener('submit', (event) => {
  event.preventDefault();
  unlock(byId('token').value.trim());
});

byId('pull').addEventListener('click', () => act(pull));

byId('lock').addEventListener('click', () => {
  lock();
  showCard(false);
  refresh();
});

byId('helping').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-number]');
  if (button) act(() => finish(Number(button.dataset.number)));
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});

setInterval(() => {
  if (!document.hidden) refresh();
}, REFRESH_MS);

await refresh();
if (source && savedToken()) {
  showCard(true);
  await unlock(savedToken());
}
