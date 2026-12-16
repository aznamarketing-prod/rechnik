# Repository privacy-cleanup plan

This is a proposed, separately gated operation, not a record of completed privacy remediation. No administrator identity, database permissions, authentication settings or existing Git history have been changed by the documentation cleanup.

## Confirmed local evidence

- The public feedback address in `src/lib/notifications.ts` is the official business address. The privacy page uses the operator contact from `src/content/operator.ts`.
- The former personal administrator email appears in historical migration files `drizzle/migrations/0002_admin_email_trigger.sql` and `0003_admin_role_requires_confirmed_email.sql`. Their source grants the role on an email match; the later migration also requires email confirmation and revokes the role when the identity no longer matches. These files do not establish which trigger definition is currently deployed.
- Commit `5b02316` contains a personal Gmail author address. Changing current application files does not change that metadata.
- `.env` is tracked. The earlier review found public connection configuration, not a private server credential. This is not proof that every reachable commit, binary, branch or remote artifact is free of secrets.
- The active operator route renders an inactive notice. The preserved console checks `has_role()` separately; its source is not evidence of live database grants or authentication settings.
- `.lovable/` retains platform metadata, north-star content, archived plans and generated reviews. The ordinary reactivation handover has moved to `docs/operations/` without changing its contents.

The local checkout was inspected. Remote repository visibility, additional branches, pull requests, forks, caches, Actions logs and artifacts have not been audited. Do not call this repository a complete clean bill of health.

## 1. Establish scope and prevent additional exposure

1. Decide whether the objective is removing personal data from the current tree, historical commits, or both. Cleaning the current tree alone leaves old revisions retrievable.
2. Use the exact GitHub-provided private/noreply author address for future developer commits; verify the author and committer metadata of the next commit. Do not invent the numeric address and do not overwrite unrelated contributors' attribution.
3. Check commit-attribution settings for future platform commits. Disabling attribution does not remove existing addresses.
4. Inventory all remotely reachable branches and tags, pull-request references, release assets, Actions artifacts and logs. Run a redacting secret scanner against the current tree and reachable history, and manually inspect relevant PDFs, XML fixtures and screenshots for real invoice data. Keep raw reports private and print paths/types, not credential values.
5. Inspect `.env` by variable name and sensitivity class, without logging values. Public browser keys do not require rotation merely because they are public. If a real secret is discovered, revoke or rotate it at its provider before any repository cleanup; removing a commit does not revoke a credential.
6. Query live row-level policies, grants and relevant function definitions before claiming public connection configuration cannot expose private records. No public key is a substitute for access control.

## 2. Administrator identity: verify before changing

Do not replace the email string in old migrations. They are platform-managed migration history, and rewriting them neither safely migrates the live account nor cleans Git history.

Before proposing a new migration:

1. Read Lovable Cloud health and current authentication settings, including whether public signup is disabled. Never resume or change Cloud lifecycle without a separately approved operation.
2. Inspect the actual deployed role-assignment trigger, `has_role()` function, policies and grants. Query only the intended operator's account and role state; do not export all account records.
3. Have the owner choose whether to keep their current login or move to a confirmed business login. Changing a public contact address did not authorize a login migration.
4. Record the verified operator user ID privately. Never grant privileges solely because somebody submits a business email address.

Proposed implementation after that review:

- Prefer a protected, server-only operator-identity configuration keyed by the verified account ID instead of embedding a personal email in source. Its exact schema and policies depend on the live findings; do not add it speculatively.
- Apply a new platform migration, retaining `user_roles` and `has_role()` as the authorization boundary. Replace the old email-based assignment only when verified role retention and revocation behavior are specified.
- Do not silently create accounts, confirm emails by editing account rows, enable public signup or restore the inactive console as a side effect.
- Test the intended administrator, an ordinary authenticated account, an anonymous caller, an unconfirmed account and an account that only claims the target email. Confirm only the intended verified identity can obtain the role, and that private records remain inaccessible otherwise.
- Prepare a rollback that restores the exact verified prior role/trigger state. Never lock out the operator before the replacement access path is exercised.

Leaving historical migration files intact means the personal email remains in source history until the separate publication cleanup below.

## 3. Historical privacy: preserve the synced project

The project's `AGENTS.md` explicitly warns against rewriting published history on the synced repository. Do not force-push, rebase, amend, squash or filter the synced history from this agent session.

Two distinct options require an owner decision:

### A. Preserve the connected repository

Keep the existing history, tidy current documents and stop future personal-email attribution. This preserves the development workflow but does not remove historical personal information. A later platform-supported history-cleanup operation can be evaluated if one is actually offered; its availability has not been confirmed.

### B. Publish a sanitized source-only repository separately

If removing historical personal information is essential, prepare a separate public release repository from reviewed current source, with a new history, rather than rewriting the connected project's history.

1. Agree the destination, audience and continued location of the synced development repository before uploading anything. Creating another repository does not erase an already-public original or its forks.
2. Stage a source copy privately outside the project, excluding `.git` at every depth, generated output, dependencies, logs, private reports and credential files. Do not overwrite this project's repository metadata.
3. Decide how consumers reproduce database setup. Omit platform-managed historical migrations only if a separately reviewed, sanitized bootstrap preserves necessary schema and access controls; omission without replacement is not a reproducible release.
4. Preserve MIT licensing, third-party notices and third-party attribution. Do not redistribute bundled components under MIT alone.
5. Review removal of `.lovable` records from that source-only export separately from the connected project. No claim is made that renaming the connected project's metadata directory is supported.
6. Test a fresh checkout: dependency installation, build, unit tests, public pages, invoice read/create/check flows, validation asset loading and PDF conformance gates. Explicitly document features that need hosting configuration, including the optional feedback relay.
7. Scan the staged tree and inspect fixtures for private content. Verify the new initial commit uses approved public attribution.
8. Upload only after explicit destination/audience approval. Lovable Git sync creates a new repository on connection; it cannot simply attach this project to an existing sanitized repository.
9. The owner decides what happens to the original repository and its visibility. Changing visibility, deleting a repository or disrupting sync is not part of this documentation task. Historical copies retained by others may remain available.

Do not promise that a sanitized release erases previously published information.

## 4. Verification and completion criteria

- Current public contact links use the business address; administrator access changes, if separately approved, pass the access tests above.
- Redacting scans cover the agreed current source and reachable history; binary/fixture review is recorded with explicit coverage limits.
- Fresh-checkout checks pass for any source-only release; no private data or credentials appear in sample documents or artifacts.
- The owner explicitly accepts any remaining historical exposure and workflow implications.
- Record current-tree cleanup, identity migration and historical cleanup as three separate outcomes. None is inferred from the others.

## Still awaiting decisions

- Keep the current administrator login, or migrate to a confirmed business login?
- Accept history retention, or prepare a separate sanitized public release?
- What remote branches/artifacts and external copies are within scope?

No database change, history rewrite, repository visibility change or external upload is authorized by this plan alone.
