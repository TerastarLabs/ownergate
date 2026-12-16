// Gathers what decide() needs from the API and publishes the status for a head commit.
// Nothing from the pull request is ever run.

import { CODEOWNERS_PATHS, CodeownersError, parseCodeowners } from './codeowners.js';
import { decide, latestVerdicts, requirements } from './decide.js';
import { commentReviews, needsHuman, labelOwnergate, ownerlessOptIn, syncReviewLabels } from './human-review.js';

export function publishStatus(request, repo, sha, context, result) {
	return request('POST', `/repos/${repo}/statuses/${sha}`, {
		target_url: 'https://ownergate.terastar.net/#status-help', ...result, context
	});
}

/** Every page of a list endpoint. */
async function list(request, path) {
	const all = [];
	for (let page = 1; ; page++) {
		const batch = await request('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
		all.push(...batch);
		if (batch.length < 100) return all;
	}
}

/** Remembers answers that can't change while one delivery is handled. */
function memo(load) {
	const cache = new Map();
	return (key) => {
		if (!cache.has(key)) cache.set(key, load(key));
		return cache.get(key);
	};
}

const orNull = (statuses) => (e) => {
	if (statuses.includes(e.status)) return null;
	throw e;
};

function reader(request, repo) {
	/** Rules from the base branch, or null if it has no CODEOWNERS. */
	const rules = memo(async (ref) => {
		for (const path of CODEOWNERS_PATHS) {
			const file = await request('GET', `/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`).catch(orNull([404]));
			if (!file) continue;
			const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
			return parseCodeowners(new TextDecoder().decode(bytes));
		}
		return null;
	});

	const team = memo(async (name) => {
		const [org, slug] = name.split('/');
		const members = await list(request, `/orgs/${org}/teams/${slug}/members`).catch(orNull([404]));
		return new Set((members ?? []).map((m) => m.login.toLowerCase()));
	});

	// Labels can change while a delivery is running, so refresh details with every verdict.
	const details = (number) => request('GET', `/repos/${repo}/pulls/${number}`);
	const files = memo((number) => list(request, `/repos/${repo}/pulls/${number}/files`));

	const commits = memo((number) => list(request, `/repos/${repo}/pulls/${number}/commits`));

	return { rules, team, details, files, commits };
}

/**
 * Whether every commit is the author's own and signed. The signature belongs to the committer, so
 * that must be the author too, or GitHub itself; otherwise anyone could sign a commit naming a
 * trusted author.
 */
export function ownCommits(commits, total, author) {
	const me = author.toLowerCase();
	// The API lists at most 250 commits
	if (!commits.length || commits.length < total) return false;
	return commits.every(
		(c) => c.commit.verification?.verified && c.author?.login.toLowerCase() === me && [me, 'web-flow'].includes(c.committer?.login.toLowerCase())
	);
}

export const NO_CODEOWNERS = {
	state: 'failure',
	description: 'Human review was requested, but the base branch has no CODEOWNERS. Add one that names the owners.',
	target_url: 'https://ownergate.terastar.net/status/codeowners'
};

/** Comments and Comment reviews that may carry a command, plus the reviews themselves. */
async function discussion(request, repo, number) {
	const comments = await list(request, `/repos/${repo}/issues/${number}/comments`);
	const reviews = await list(request, `/repos/${repo}/pulls/${number}/reviews`);
	// GitHub sends a Comment review as pull_request_review, not issue_comment.
	// Reuse the reviews we already fetch, excluding pending and dismissed review commands.
	const commandSources = [...comments, ...reviews.filter((r) => r.state === 'COMMENTED').map((r) => ({ ...r, updated_at: r.submitted_at }))];
	return { reviews, commandSources };
}

/**
 * One PR's verdict, or null if its base has no CODEOWNERS and nobody asked for Ownergate.
 * Reviews are always read afresh.
 */
async function judge(request, repo, read, number, onStart) {
	const pr = await read.details(number);
	let rules;
	try {
		rules = await read.rules(pr.base.ref);
	} catch (e) {
		if (e instanceof CodeownersError) return { state: 'failure', description: e.message.slice(0, 140) };
		throw e;
	}
	if (!rules) {
		// Without owners nobody can approve. Any command or review label still shows the PR was meant
		// to be gated, so mark it and block until the repository names its owners.
		const { commandSources } = await discussion(request, repo, number);
		const optIn = await ownerlessOptIn(request, repo, pr, commandSources);
		if (!optIn) return null;
		await onStart();
		await labelOwnergate(request, repo, pr);
		// An approval asks for no further review, so it leaves only the marker.
		if (optIn.pending !== undefined) await syncReviewLabels(request, repo, pr, optIn.pending || null);
		return NO_CODEOWNERS;
	}
	await onStart();
	if (!rules.some((r) => r.owners.length)) return { state: 'failure', description: 'No owners found in CODEOWNERS' };

	const files = await read.files(number);
	if (files.length < pr.changed_files) return { state: 'failure', description: 'Too many changed files to check' };
	const renames = new Map(files.filter((f) => f.previous_filename).map((f) => [f.previous_filename, f.filename]));
	const { reviews, commandSources } = await discussion(request, repo, number);
	const paths = [...files.map((f) => f.filename), ...renames.keys()];
	const matchedHumanRule = requirements(rules, paths).some((n) => n.human);
	const humanReview = matchedHumanRule || await needsHuman(request, repo, pr, commandSources);
	if (humanReview) await labelOwnergate(request, repo, pr);
	const needs = requirements(rules, paths, humanReview);

	const teams = new Map();
	for (const owner of new Set(needs.flatMap((n) => n.owners))) {
		if (owner.includes('/')) teams.set(owner, await read.team(owner));
	}

	const verdicts = latestVerdicts([
		...reviews,
		...commentReviews(commandSources)
	]);
	const trusted = async (logins) =>
		logins.includes(pr.user.login.toLowerCase()) && ownCommits(await read.commits(number), pr.commits, pr.user.login);
	const { changesRequested, ...result } = await decide({ author: pr.user.login, needs, teams, verdicts, trusted });
	if (humanReview) {
		const pending = changesRequested ? 'needs-changes' : result.state === 'success' ? null : 'needs-human';
		await syncReviewLabels(request, repo, pr, pending);
	}
	return result;
}

/**
 * A status belongs to a commit, not a PR, so every open PR with this head is judged and the
 * strictest result is published. Otherwise a second PR with another base could turn the first green.
 */
export async function evaluate(request, repo, sha, statusContext) {
	const read = reader(request, repo);
	let started = false;
	const onStart = async () => {
		if (started) return;
		started = true;
		await publishStatus(request, repo, sha, statusContext, {
			state: 'pending', description: 'Checking code owner approvals. See Details if this stays pending.'
		});
	};
	const verdict = async () => {
		const open = await list(request, `/repos/${repo}/pulls?state=open`);
		const results = [];
		for (const pr of open.filter((p) => p.head.sha === sha)) {
			const r = await judge(request, repo, read, pr.number, onStart);
			if (r) results.push(r);
		}
		return results.find((r) => r.state === 'failure') ?? results[0] ?? null;
	};

	let next = await verdict();
	// Deliveries are handled concurrently, so look again after publishing: an older evaluation
	// must not be the last word
	for (let attempt = 0; next && attempt < 3; attempt++) {
		const published = next;
		await publishStatus(request, repo, sha, statusContext, published);
		next = await verdict();
		if (next?.state === published.state && next?.description === published.description) return published;
	}
	if (next) throw new Error(`${repo}@${sha}: reviews kept changing`);
	return null;
}
