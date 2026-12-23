import { createGitHub, isRejected } from './github.js';
import { isTrusted, toIssue } from './queue.js';
import { forgetTeamToken, saveTeamToken, savedTeamToken, savedToken } from './storage.js';

const TOKEN_REJECTED = 'This token doesn’t work. Check it and try again.';
const SUBMIT_FAILED = 'Your request was not added. Check your connection and try again.';

const byId = (id) => document.getElementById(id);
const form = byId('request-form');
const choices = byId('choices');
const submit = form.querySelector('button');

let source = null;
let isSubmitting = false;
let onSubmitted = () => {};

function showStatus(text, isFailure = false) {
  byId('form-status').textContent = text;
  byId('form-status').classList.toggle('failed', isFailure);
}

function updateTicketField() {
  const hasTicket = new FormData(choices).get('has-ticket') === 'Yes';
  byId('ticket-field').hidden = !hasTicket;
  byId('ticket').disabled = !hasTicket;
  byId('ticket').required = hasTicket;
}

function checkIssue() {
  const isBlank = byId('issue').value.trim() === '';
  byId('issue').setCustomValidity(isBlank ? 'Describe the issue' : '');
}

function updateButton() {
  submit.disabled = !source || isSubmitting;
  submit.textContent = isSubmitting ? 'Submitting…' : 'Submit';
}

export function updateTokenField() {
  const isNeeded = !savedTeamToken() && !savedToken();
  byId('team-token-field').hidden = !isNeeded;
  byId('team-token').disabled = !isNeeded;
  byId('team-token').required = isNeeded;
}

function clearRequest() {
  const name = byId('name').value;
  form.reset();
  choices.reset();
  byId('name').value = name;
  updateTicketField();
  checkIssue();
}

function readRequest() {
  return toIssue({
    name: byId('name').value.trim(),
    ticket: byId('ticket').disabled ? '' : byId('ticket').value.trim(),
    urgency: new FormData(choices).get('urgency'),
    text: byId('issue').value.trim(),
  });
}

async function send() {
  const typed = byId('team-token').disabled ? '' : byId('team-token').value.trim();
  const token = typed || savedTeamToken() || savedToken();
  const github = createGitHub({ apiUrl: source.apiUrl, repo: source.repo, token });
  isSubmitting = true;
  updateButton();
  showStatus('');
  try {
    const issue = await github.addIssue(readRequest());
    if (isTrusted(issue)) {
      if (typed) saveTeamToken(typed);
      clearRequest();
      showStatus(`You’re in the queue. Your number is #${issue.number}.`);
      onSubmitted(issue);
    } else {
      showStatus(TOKEN_REJECTED, true);
    }
  } catch (error) {
    console.error('Submitting failed', error);
    if (isRejected(error)) forgetTeamToken();
    showStatus(isRejected(error) ? TOKEN_REJECTED : SUBMIT_FAILED, true);
  }
  isSubmitting = false;
  updateButton();
  updateTokenField();
}

document.addEventListener('change', (event) => {
  if (event.target.name === 'has-ticket') updateTicketField();
});

byId('issue').addEventListener('input', checkIssue);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isSubmitting) send();
});

updateTicketField();
checkIssue();
updateTokenField();

export function enableSignup(loadedSource, submittedHandler) {
  source = loadedSource;
  onSubmitted = submittedHandler;
  updateButton();
}
