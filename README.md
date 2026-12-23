# DevOps queue

A GitHub Pages site where the team asks DevOps for help. Every open issue in this repo is one request in the queue.

## Asking for help

Open the site, fill in your name, the issue, the ticket if there is one, and the urgency. Then choose **Continue on GitHub**. Create the issue there. The site updates a minute or two later.

## Working the queue (DevOps)

1. Choose the lock at the top right and enter the DevOps token. The browser remembers it until you choose **Lock**.
2. **Pull** takes the next request: urgent first, then oldest. It also finishes the request you pulled before.
3. **Done** next to a request finishes it without taking another one.

Pulling adds the `in progress` label to the issue, and finishing closes it. Changes made directly on GitHub count too. If two people pull in the same second, they can get the same request.

## The DevOps token

The repo owner creates one fine-grained token at **GitHub → Settings → Developer settings → Fine-grained tokens**:

- **Repository access:** only this repo
- **Permissions:** Issues, read and write

GitHub checks the token, and it is never stored in the repo or the site. Anyone holding it can edit and close requests, and every change shows up under the owner's account. To cut off access, delete the token on GitHub and share a new one.

## Setup

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Make sure **Issues** is turned on in **Settings → General**.
3. Push to `main`, or run the **Publish queue** workflow by hand.

## Local run

```sh
npm test
npm run preview
```

The preview uses sample data. Its DevOps token is `demo`.
