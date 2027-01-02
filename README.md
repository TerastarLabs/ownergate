# TerastarLabs Ownergate

**Code owner approval that doesn't make you review your own work.**

Ownergate is a GitHub App hosted on Cloudflare Workers. It reads your CODEOWNERS file and publishes a **Code owner approval** commit status on pull requests. Files you own need no second reviewer on your own PRs; changes to other owners' files still need their approval.

[Install the app](https://github.com/apps/terastarlabs-ownergate/installations/new) · [Product and setup](https://ownergate.terastar.net/) · [Source](https://github.com/TerastarLabs/ownergate) · [Privacy](https://terastar.net/ownergate/privacy)

Repositories using the hosted app need no workflow files, webhook configuration, or repository secrets. The app uses a single shared webhook and never runs code from a pull request or stores repository data. Labels, comments, and reviews in GitHub hold all review state; there is no database to configure.

## Working with coding agents

**Your agent's PRs are your PRs. Merge them without an admin bypass.**

When an agent works as you, its PRs arrive under your name. GitHub won't let you approve your own PR, so with code owner review required, every agent PR ends in an admin merge, which skips your other required checks too. Ownergate counts you as the approval for files you own, so **Code owner approval** passes alongside your tests and other checks, and auto-merge can land the PR once they're all green. Changes to files someone else owns still wait for them, and a change to CODEOWNERS always needs an owner. Rules come from the base branch, so a PR can't rewrite the rules it is checked against.

To gate the agent instead, give it its own GitHub account. Its PRs then wait for an owner like anyone else's, and `#: trust @your-bot[bot]` lets a specific bot through on chosen files only when every commit is signature-verified, authored by the bot, and committed by it or GitHub (see [Extensions](#extensions)).

To require an explicit human review while keeping the agent on your account, opt a PR in with an `ownergate` label or `/needs-human`, or add `#: require human` before a CODEOWNERS rule. You can then comment `/approve` or `/approved` on your own PR. See [Human review](#human-review).

For agent instruction and spec files, pair it with [Linegate](https://linegate.terastar.net/), which keeps them on a line budget.

## Add a repo

1. **Install [TerastarLabs Ownergate](https://github.com/apps/terastarlabs-ownergate/installations/new)** on the account and select the repositories to protect. Private repositories are supported; enforcement depends on your GitHub plan.
2. **Add or confirm CODEOWNERS on the default branch.** For example, `.github/CODEOWNERS` containing `* @your-login`. Without CODEOWNERS, the app publishes no status unless a PR is opted into human review, which then fails until CODEOWNERS is added.
3. **Require the app's status.** In the default branch's ruleset or branch protection, require **Code owner approval**, selecting **TerastarLabs Ownergate** as the source. If the status is not yet available to select, open or reopen a PR first. Turn off **Require review from Code Owners** and set required review approvals to 0 if Ownergate should be the only review gate; other review requirements remain independent.
4. **Open a PR**, or close and reopen an existing one, to trigger evaluation. Find **Code owner approval** in the checks summary near the merge button on the **Conversation** tab. It is a commit status, with no separate check run or logs in the Checks tab.

The post-install page shows this checklist. **Installation does not create CODEOWNERS or configure repository rules automatically.**

### Moving from the old GitHub Action

Install and configure the app before removing the old approval gate. Preserve or add CODEOWNERS, then delete the legacy `code-owner-approval.yml` / `code-owner-review.yml` workflow (or the equivalent job in another workflow). Replace required checks from that workflow with **Code owner approval** sourced from **TerastarLabs Ownergate**. Keep unrelated CI jobs and checks.

The app replaces the old `pull_request_target` action. No repository-level webhook is needed.

## What it checks

The `Code owner approval` status on a PR's head commit. It follows GitHub's code owner rules:

- CODEOWNERS is read from the base branch (`.github/CODEOWNERS`, `CODEOWNERS` or `docs/CODEOWNERS`, whichever comes first).
- For each changed file the last matching pattern wins. A rename counts as both paths.
- Any one listed owner of a file is enough. Unowned files need no approval.
- Owners can be users or `@org/team`. Email owners can't be matched to a reviewer, so their files can't be approved.

With these differences:

- **Your own files need no review by default.** An author who owns a file counts as its approval, unless human review is enabled.
- **Approvals persist across pushes.** Ownergate does not invalidate or dismiss approvals when files change. A newer explicit verdict replaces the previous one; GitHub review dismissals still take effect.
- A changes-requested review from an owner of any changed file blocks.
- A change to CODEOWNERS always needs an owner, even if no pattern matches it.

## Extensions

Lines starting `#:` apply to the next rule only. GitHub reads them as comments, so the file stays a valid CODEOWNERS.

```
#: require 2
/infra/            @org/platform

#: require each
/db/               @org/security @org/dba

#: trust @dependabot[bot]
package-lock.json  @DTTerastar
```

| Directive | Meaning |
|---|---|
| `#: require N` | N different owners must approve. An owning author counts as one. |
| `#: require each` | Every listed owner needs an approval: one person from each team. |
| `#: require human` | When a changed path matches, add the persistent `ownergate` PR label and require explicit human approval. |
| `#: trust @login …` | PRs by these authors need no approval for these files, **only if every commit is signature-verified, authored by them, and committed by them or by GitHub**. Never applies to CODEOWNERS itself. |

A misspelled or misplaced directive fails the check and names the line. The file is read from the base branch, so fixing a broken one takes an admin bypass.

## Human review

Human review is opt-in. Rules without it keep the automatic owning-author approval described above. Turn it on in either place:

- **Automatically when a file matches** — add `#: require human` immediately before a CODEOWNERS rule on the base branch. A matching changed path (including either side of a rename) adds `ownergate` to the PR. That opt-in stays even if a later push reverts the file.
- **Manually for a PR** — apply `ownergate`, or have the author or someone with repository write access comment `/needs-human` or `/request-changes reason`. Applying the older `needs-human` label still opts in and adds `ownergate` automatically. An owner's explicit change request blocks even when human review wasn't already enabled, including on their own PR.

If the base branch has no CODEOWNERS, an `ownergate` or `needs-human` label, or a `/needs-human`, `/approve`, `/approved` or `/request-changes reason` command from the author or someone with write access, still opts the PR in. Ownergate adds `ownergate` and fails **Code owner approval** until CODEOWNERS exists on the base branch, because nobody can approve without owners. The newest command also sets the review label: `/needs-human` adds `needs-human`, `/request-changes` adds `needs-changes`, and `/approve` leaves only `ownergate`.

On an opted-in PR, the labels show whose turn it is.

| Label | Meaning | After approval |
|---|---|---|
| `ownergate` | This PR is opted into explicit human review. | Kept |
| `needs-human` | An owner needs to review the PR. | Removed |
| `needs-changes` | A code owner requested changes. The author needs to respond. | Removed |

An active change request takes priority over missing approvals. A blocking
`/request-changes reason` or native GitHub change request replaces `needs-human`
with `needs-changes`. Pushing a fix preserves that verdict. Once all change
requests are withdrawn, dismissed or superseded by their owners, `needs-human`
returns if reviews are still missing. When all requirements pass, only the
`ownergate` marker remains among these three labels.

This keeps Labelgate's `needs-*` convention intact. Require both apps' statuses so human approval and other unfinished work are enforced independently. No Labelgate exception is needed.

Existing PRs carrying only `needs-human` gain `ownergate` before that old marker can be cleared. Labels are reconciled on the next relevant webhook, with no scheduled sweep. Existing repository label colors and descriptions are preserved.

To opt out manually, remove the `ownergate` marker and any pending review label together and remove any opt-in commands. A currently matching human-review file rule will enable it again on the next evaluation. Removing only the pending label while `ownergate` remains does not disable the requirement.

```text
#: require human
/src/ @DTTerastar

#: require human
#: require each
/infra/ @org/platform @org/security
```

Owners use PR **conversation comments** or submit a **Comment review** starting with one of these commands. Both approval spellings have the same effect.

```text
/approve
```

```text
/approved
```

```text
/request-changes Fix the failing tests before merging
```

The leading paragraph must be the command. Additional context or integration attribution (such as CodeRabbit Change Stack's footer) may follow a blank line. Quoted commands, code blocks, and approvals embedded in prose do not count. `/request-changes` requires a reason. `/needs-human` also works in a Comment review. Only owners of affected files count, including team members and the PR author. Native GitHub approvals and changes-requested reviews also count; pending and dismissed reviews cannot issue commands. The latest verdict per person wins across native reviews and commands; unrelated comments do not replace it. Deleting or editing away a command withdraws that command, so an earlier verdict may become effective again.

Approvals apply to the PR and survive normal pushes, force pushes, and later file edits. There are no commit snapshots or comparison requests. The latest explicit verdict from each reviewer remains effective until replaced, dismissed in GitHub, or its command is withdrawn. Human review disables both the owning-author exemption and trusted-author bypass for the PR. Otherwise unowned files require approval from an owner listed anywhere in CODEOWNERS.

Commands and native approvals for human-required paths must come from a GitHub `User` account; bot accounts cannot satisfy them. This is an explicit attestation, not proof that a person operated the account: an agent using your credentials can post the same command.

**Instance setup:** enable the Issue comment event. Grant the app read and write access to **Issues** for repository labels and **Pull requests** for applying labels to PRs. Ownergate creates the `ownergate`, `needs-human` and `needs-changes` labels automatically in each repository on first use and preserves other labels. Existing app installations must accept the permission update. No database, migration, per-repository workflow, or repository secret is needed.

## Host your own instance

The public hosted instance is at **https://ownergate.terastar.net/**, with its webhook at **https://ownergate.terastar.net/webhook**. To run a separate instance:

1. [Register a GitHub App](https://github.com/settings/apps/new):
   - Homepage and optional post-install Setup URL: your Worker's root URL.
   - Webhook URL: your Worker's `/webhook` URL (use a placeholder until deployed), with a random webhook secret generated using `openssl rand -hex 32` and saved outside the repository.
   - Repository permissions: **Commit statuses**, **Pull requests** and **Issues** read and write, **Contents** read.
   - Organization permissions: **Members** read, to resolve teams.
   - Events: **Pull request**, **Pull request review**, and **Issue comment** (created, edited, and deleted comments). Pull request label events enable label opt-in.
   - Leave OAuth callback, installation user authorization, and device flow disabled.
   - Where it can be installed: **Any account** if your repos span more than one user or organization. Others could then install it too, and their events would use your Worker.
2. Generate a private key and convert it to PKCS#8, which WebCrypto needs. Keep both files outside the repository with permissions restricted to your user:
   ```bash
   openssl pkcs8 -topk8 -nocrypt -in downloaded.pem -out app.pkcs8.pem
   ```
3. Run `npx wrangler@4 login` and edit `wrangler.jsonc` with **your** account ID, Worker name, and custom domain. The checked-in configuration targets TerastarLabs; replace it for a separate instance. The custom domain must be in the same Cloudflare account. Alternatively, remove `routes` and enable `workers_dev` to use a `workers.dev` URL. Update the app/install/documentation links in `src/homepage.tsx` for your instance.
4. Deploy and set all three Worker secrets. `APP_ID` is the numeric GitHub App ID; `PRIVATE_KEY` is the PKCS#8 PEM; `WEBHOOK_SECRET` must match the app's webhook secret:
   ```bash
   npm run deploy
   npx wrangler@4 secret put APP_ID
   npx wrangler@4 secret put PRIVATE_KEY < app.pkcs8.pem
   npx wrangler@4 secret put WEBHOOK_SECRET
   ```

5. Set the app's webhook URL to your deployed `/webhook` endpoint, with SSL verification enabled. Install on a test repository, complete [Add a repo](#add-a-repo), and confirm a real delivery returns HTTP 200 in the app's **Advanced** settings.

Never commit keys, webhook secrets, or local credential files. Retain a secured backup or remove local key files after storing them in Cloudflare, according to your backup policy.

A small PR takes about a dozen API calls, but large PRs, many open PRs and many teams take more. Account for your Workers plan's subrequest limit when evaluating large deliveries.

Set a `STATUS_CONTEXT` variable to change the status name.

## Limits

- Requiring the status from the App is what stops a collaborator's own workflow from forging it. Without that source selected, anyone with write access can.
- A status belongs to a commit. When open PRs share a head commit, the strictest result is published, but a new PR shows the earlier status until its delivery is handled.
- There is no scheduled re-check. If a delivery fails, redeliver it from the App's **Advanced** page. CODEOWNERS and team membership changes apply at a PR's next push, review, comment, or label event.
- PRs with more files than GitHub's API lists fail.
- Team rules require the installation's organization-members read permission and access to the named team. Trust rules fail closed when GitHub's commit identity or signature verification does not match.

## Troubleshooting

- **Human review was requested, but the base branch has no CODEOWNERS** — Add CODEOWNERS to the base branch, then push or comment to trigger a new check. A CODEOWNERS file added by the PR itself does not count.
- **No status:** confirm the app is installed for this repository and CODEOWNERS exists on the PR's base branch, then reopen the PR. Check the app's **Advanced** page for failed webhook deliveries.
- **GitHub 403 when adding a PR label** — A maintainer can add the label named in the status manually. This triggers a new evaluation of existing commands and reviews. Keep `ownergate` and use `needs-human` for pending approval or `needs-changes` for requested edits. The app owner should check **Pull requests** and **Issues** read and write access under **Permissions & events**. The account or organization owner must also [review the installation](https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps) and approve pending changes. A grant of Issues write access alone can still fail on PRs.
- **Other errors** — Read the operation and GitHub response code on the status. **Details** opens recovery steps for that error. If the status reports a rate limit, wait for it to reset before retrying. A push or review triggers a new evaluation. For support, share the time and `Ref` code with the app owner, who can search the Worker logs for that reference. Keep private repository data out of public reports.
- **Expected or pending** — When authentication or status publication fails, GitHub may have no new status. The app owner can inspect the webhook response under **Advanced → Recent Deliveries** for the diagnostic and reference, then redeliver after fixing the problem.
- **Status passes but merging is blocked:** inspect the ruleset's selected source and any independent review or CI requirements.
- **Delivery failed:** fix the deployment, credentials, or API limit issue, then redeliver from **Advanced**. There is no automatic scheduled retry.
- **Newly installed app, existing PR:** installation alone does not evaluate old PRs; close and reopen them.

## Development

Use Node.js 24 or later. The only runtime dependency is Hono, which routes `GET /` to the product page and `POST /webhook` to the GitHub App.

```bash
npm test
npx wrangler@4 deploy --dry-run
```

`src/index.tsx` routes the product page, status help and signed webhooks. `src/homepage.tsx` renders the pages. `src/status.js` maps failures to public diagnostics without exposing request paths, response bodies or exception text. `src/codeowners.js`, `src/decide.js`, and `src/evaluate.js` implement ownership and review evaluation. Tests fake GitHub. Verify review, team and trusted-bot behavior on real PRs too.
