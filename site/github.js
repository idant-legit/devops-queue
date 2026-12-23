import { IN_PROGRESS_LABEL } from './queue.js';

const PAGE_SIZE = 100;
const LABEL_COLOR = 'F2A918';
const REJECTED_STATUSES = new Set([401, 403, 404]);

export class GitHubError extends Error {
  constructor(action, status) {
    super(`${action} failed with HTTP ${status}`);
    this.status = status;
  }
}

export const isRejected = (error) => REJECTED_STATUSES.has(error.status);

export function createGitHub({ apiUrl, repo, token }) {
  async function send(path, method = 'GET', body = undefined) {
    const headers = { Accept: 'application/vnd.github+json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${apiUrl}/repos/${repo}${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
      cache: 'no-store',
    });
  }

  async function read(action, response) {
    if (!response.ok) throw new GitHubError(action, response.status);
    return response.json();
  }

  return {
    async listOpenIssues() {
      const issues = [];
      for (let page = 1; ; page += 1) {
        const path = `/issues?state=open&sort=created&direction=asc&per_page=${PAGE_SIZE}&page=${page}`;
        const batch = await read('Listing issues', await send(path));
        issues.push(...batch);
        if (batch.length < PAGE_SIZE) return issues;
      }
    },

    async readIssue(number) {
      return read(`Reading issue ${number}`, await send(`/issues/${number}`));
    },

    async addIssue(issue) {
      return read('Adding the request', await send('/issues', 'POST', issue));
    },

    async checkAccess() {
      const response = await send('/labels', 'POST', { name: IN_PROGRESS_LABEL, color: LABEL_COLOR });
      if (response.status === 422) {
        const { errors = [] } = await response.json();
        if (errors.some((error) => error.code === 'already_exists')) return;
      }
      if (!response.ok) throw new GitHubError('Checking the token', response.status);
    },

    async take(number) {
      return read(`Pulling ${number}`, await send(`/issues/${number}/labels`, 'POST', { labels: [IN_PROGRESS_LABEL] }));
    },

    async finish(number) {
      return read(`Finishing ${number}`, await send(`/issues/${number}`, 'PATCH', { state: 'closed', state_reason: 'completed' }));
    },
  };
}
