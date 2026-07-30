# Security Policy

## Supported version

Security fixes are applied to the latest code on the default branch. There are no separately supported release branches yet.

## Reporting a vulnerability

Please do not open a public issue for a suspected vulnerability. Use GitHub's private vulnerability-reporting option on this repository if it is available. Otherwise, contact the repository owner through the [maintainer's GitHub profile](https://github.com/sytelus) and ask for a private reporting channel without including sensitive exploit details in the first message.

Include:

- the affected browser, operating system, and revision
- steps to reproduce and expected versus observed behavior
- the impact, especially any cross-origin data access or script execution
- a minimal proof of concept, if safe to share

Reports involving stored-text injection, same-origin data exposure, unsafe downloads, dependency or workflow compromise, and bypasses of local-only data expectations are in scope. Please allow time for triage and a coordinated fix before public disclosure.

## Deployment notes

The app has no server component, but a hosted copy inherits the security of its origin. Serve it over HTTPS, avoid mixing unrelated applications on the same origin, and review any future third-party scripts because same-origin JavaScript can access the app's unencrypted localStorage, IndexedDB, recovery, and draft data.

Backup files are treated as untrusted input. Collection records, references, finite numbers, and the complete nested renderer model are normalized before use; user text is rendered as text rather than executable HTML. These controls reduce application risk but do not make a backup safe to open in unrelated software.
