// Human-review state lives in GitHub labels, comments, and reviews. No external storage.

export function reviewCommand(body) {
	// Integrations such as CodeRabbit append attribution after a blank line.
	// Require a leading command paragraph, so quoted or embedded examples don't execute.
	const text = (body ?? '').trim().split(/\r?\n[ \t]*\r?\n/, 1)[0];
	if (text === '/needs-human') return { state: 'NEEDS_HUMAN' };
	if (text === '/approved') return { state: 'APPROVED' };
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

/** Authors and repository writers can opt a PR in. File rules are handled by the caller. */
export async function needsHuman(request, repo, pr, comments) {
	if (pr.labels?.some((label) => label.name.toLowerCase() === 'needs-human')) return true;
	const checked = new Set();
	for (const comment of comments) {
		const activate = ['NEEDS_HUMAN', 'CHANGES_REQUESTED'].includes(reviewCommand(comment.body)?.state);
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

/** Provision the label for new installations, then add without replacing other labels. */
export async function labelNeedsHuman(request, repo, pr) {
	if (pr.labels?.some((label) => label.name.toLowerCase() === 'needs-human')) return;
	const labelPath = `/repos/${repo}/labels/needs-human`;
	await request('GET', labelPath).catch(async (e) => {
		if (e.status !== 404) throw e;
		await request('POST', `/repos/${repo}/labels`, {
			name: 'needs-human', color: 'fbca04', description: 'Explicit human review is required'
		}).catch(async (createError) => {
			if (createError.status !== 422) throw createError;
			// Another delivery may have just created it. Verify that it exists before proceeding.
			await request('GET', labelPath);
		});
	});
	await request('POST', `/repos/${repo}/issues/${pr.number}/labels`, { labels: ['needs-human'] });
}
