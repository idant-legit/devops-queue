const TITLE_LENGTH = 100;

const byId = (id) => document.getElementById(id);
const form = byId('request-form');
const choices = byId('choices');

function toTitle(issue) {
  const firstLine = [...issue.split('\n')[0].trim()];
  return firstLine.length > TITLE_LENGTH ? `${firstLine.slice(0, TITLE_LENGTH - 1).join('')}…` : firstLine.join('');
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

document.addEventListener('change', (event) => {
  if (event.target.name === 'has-ticket') updateTicketField();
});

byId('issue').addEventListener('input', checkIssue);

form.addEventListener('submit', () => {
  const issue = byId('issue').value.trim();
  const ticket = byId('ticket').disabled ? '' : byId('ticket').value.trim();
  form.elements.title.value = toTitle(issue);
  form.elements.body.value = [
    `### Name\n\n${byId('name').value.trim()}`,
    `### Ticket\n\n${ticket || '_No response_'}`,
    `### Urgency\n\n${new FormData(choices).get('urgency')}`,
    `### Issue\n\n${issue}`,
  ].join('\n\n');
  byId('form-status').textContent = 'Finish on GitHub. Your request shows up here a minute or two after you create the issue.';
});

updateTicketField();
checkIssue();

export function enableSignup(repoUrl) {
  form.action = `${repoUrl}/issues/new`;
  form.querySelector('button').disabled = false;
}
