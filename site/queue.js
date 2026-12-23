export const IN_PROGRESS_LABEL = 'in progress';

const EMPTY_FIELD = '_No response_';

export function readSection(body, heading) {
  const lines = (body ?? '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => line.trim() === `### ${heading}`);
  if (start === -1) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('### '));
  const value = (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();
  return value === EMPTY_FIELD ? '' : value;
}

export function safeLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function toPerson(user) {
  return { login: user?.login ?? 'ghost' };
}

export function toRequest(issue) {
  const ticket = readSection(issue.body, 'Ticket');
  const helpers = (issue.assignees ?? []).map(toPerson);
  const isPulled = (issue.labels ?? []).some((label) => label.name === IN_PROGRESS_LABEL);
  return {
    number: issue.number,
    title: issue.title,
    url: issue.html_url,
    ticket: ticket || null,
    link: safeLink(ticket),
    urgent: readSection(issue.body, 'Urgency').toLowerCase() === 'urgent',
    requester: { ...toPerson(issue.user), name: readSection(issue.body, 'Name') || null },
    helped: isPulled || helpers.length > 0,
    helpers,
    createdAt: issue.created_at,
  };
}

export function mergeIssue(issues, number, fresh) {
  const others = issues.filter((issue) => issue.number !== number);
  return fresh?.state === 'open' ? [...others, fresh] : others;
}

export function toQueue(issues) {
  return issues
    .filter((issue) => !issue.pull_request)
    .map(toRequest)
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.number - b.number);
}
