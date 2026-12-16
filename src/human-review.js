// Human-review state lives in GitHub labels, comments, and reviews. No external storage.

export function reviewCommand(body) {
	// Integrations such as CodeRabbit append attribution after a blank line.
	// Require a leading command paragraph, so quoted or embedded examples don't execute.
	const text = (body ?? '').trim().split(/\r?\n[ \t]*\r?\n/, 1)[0];
	if (text === '/needs-human') return { state: 'NEEDS_HUMAN' };
	if (text === '/approve' || text === '/approved') return { state: 'APPROVED' };
	const changes = /^\/request-changes[ \t]+(\S[\s\S]*)$/.exec(text);
	return changes ? { state: 'CHANGES_REQUESTED', reason: changes[1] } : null;
}

/** Commands are PR-level verdicts and remain valid across pushes. */
export function commentReviews(comments) {
	return comments.flatMap((comment) => {
		const command = reviewCommand(comment.body);
		if (!command || command.state === 'NEEDS_HUMAN' || comment.user?.type !== 'User') return [];
		return [{ ...command, user: comment.user, submitted_at: comment.updated_at }];
	});
}

/**
 * Authors and repository writers can opt a PR in. File rules are handled by the caller.
 * `states` are the commands that count as opting in.
 */
export async function needsHuman(request, repo, pr, comments, states = ['NEEDS_HUMAN', 'CHANGES_REQUESTED']) {
	if (pr.labels?.some((label) => ['ownergate', 'needs-human'].includes(label.name.toLowerCase()))) return true;
	const checked = new Set();
	for (const comment of comments) {
		const activate = states.includes(reviewCommand(comment.body)?.state);
		if (!activate || comment.user?.type !== 'User') continue;
		const login = comment.user.login.toLowerCase();
		if (login === pr.user.login.toLowerCase()) return true;
		if (checked.has(login)) continue;
		checked.add(login);
		const access = await request('GET', `/repos/${repo}/collaborators/${encodeURIComponent(login)}/permission`).catch((e) => {
			if (e.status === 404) return null;
			throw e;
		});
		if (['admin', 'maintain', 'write'].includes(access?.permission)) return true;
	}
	return false;
}

/** Provision and add one label without replacing unrelated labels. */
async function addLabel(request, repo, pr, name, color, description) {
	if (pr.labels?.some((label) => label.name.toLowerCase() === name)) return;
	const labelPath = `/repos/${repo}/labels/${name}`;
	await request('GET', labelPath).catch(async (e) => {
		if (e.status !== 404) throw e;
		await request('POST', `/repos/${repo}/labels`, { name, color, description }).catch(async (createError) => {
			if (createError.status !== 422) throw createError;
			// A concurrent delivery may have created it.
			await request('GET', labelPath);
		});
	});
	await request('POST', `/repos/${repo}/issues/${pr.number}/labels`, { labels: [name] });
}

/** Persist opt-in before clearing a legacy needs-human marker. */
export async function labelOwnergate(request, repo, pr) {
	await addLabel(request, repo, pr, 'ownergate', '99caff', 'Ownergate requires explicit human review for this PR');
}

const reviewLabels = {
	'needs-human': ['fbca04', 'Waiting for explicit human approval'],
	'needs-changes': ['d93f0b', 'A code owner requested changes']
};

/** Add the replacement first so Labelgate stays blocked throughout a transition. */
export async function syncReviewLabels(request, repo, pr, pending) {
	if (pending) await addLabel(request, repo, pr, pending, ...reviewLabels[pending]);
	for (const { name } of pr.labels ?? []) {
		const key = name.toLowerCase();
		if (key === pending || !Object.hasOwn(reviewLabels, key)) continue;
		await request('DELETE', `/repos/${repo}/issues/${pr.number}/labels/${encodeURIComponent(name)}`).catch((e) => {
			if (e.status !== 404) throw e;
		});
	}
}
