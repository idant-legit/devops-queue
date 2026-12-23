# DevOps queue

A GitHub Pages site where the team asks DevOps for help. Every open issue in this repo is one request in the queue.

## Asking for help

Open the site, fill in the form and choose **Submit**. The first time, enter the team token too. The browser remembers it.

Requests count only when they come from the repo owner or a collaborator, which includes everything sent with the team token. Issues opened by anyone else are ignored.

## Working the queue (DevOps)

1. Choose the lock at the top right and enter the DevOps token. The browser remembers it until you choose **Lock**.
2. **Pull** takes the next request: urgent first, then oldest. It also finishes the request you pulled before.
3. **Done** next to a request finishes it without taking another one.

Pulling adds the `in progress` label to the issue, and finishing closes it. Changes made directly on GitHub count too. If two people pull in the same second, they can get the same request.

## The tokens

The repo owner creates two fine-grained tokens at **GitHub → Settings → Developer settings → Fine-grained tokens**: one for the team and one for DevOps. Both use the same settings:

- **Repository access:** only this repo
- **Permissions:** Issues, read and write

GitHub has no permission for adding requests only, so the team token could also pull and finish requests. Two tokens let you cancel one without the other: delete it on GitHub and share a new one.

GitHub checks the tokens, and they are never stored in the repo or the site. Every change shows up under the owner's account.

## Setup

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Make sure **Issues** is turned on in **Settings → General**.
3. Push to `main`, or run the **Publish queue** workflow by hand.

## Local run

```sh
npm test
npm run preview
```

The preview uses sample data. Its team and DevOps token is `demo`.
