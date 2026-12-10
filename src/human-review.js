// PR conversation comments have no commit_id. Keep an immutable snapshot of the head when
// each command version is processed; redelivery must never refresh an old approval.

export function reviewCommand(body) {
	const text = (body ?? '').trim();
	if (text === '/approved') return { state: 'APPROVED' };
	const changes = /^\/request-changes[ \t]+(\S[\s\S]*)$/.exec(text);
	return changes ? { state: 'CHANGES_REQUESTED', reason: changes[1] } : null;
}

async function version(comment) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(comment.body));
	return `${comment.id}:${comment.updated_at}:${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Only the comment's author may issue a command; editing somebody else's comment can't approve. */
export async function recordCommand(db, request, repo, payload, sha) {
	if (!db || payload.action === 'deleted') return;
	const comment = payload.comment;
	if (comment.user?.type !== 'User' || payload.sender?.id !== comment.user.id || !reviewCommand(comment.body)) return;
	// A delayed delivery of an old version must not be attached to today's head.
	const current = await request('GET', `/repos/${repo}/issues/comments/${comment.id}`).catch((e) => {
		if (e.status === 404) return null;
		throw e;
	});
	if (!current || current.user?.id !== comment.user.id || await version(current) !== await version(comment)) return;
	await db.prepare(`INSERT OR IGNORE INTO human_reviews (repo, pull_number, version, user_id, sha)
		VALUES (?1, ?2, ?3, ?4, ?5)`).bind(repo, payload.issue.number, await version(comment), comment.user.id, sha).run();
}

/** Read live comments on every evaluation, so deleting or editing a command revokes its old vote. */
export async function commentReviews(db, repo, number, comments) {
	if (!db) return [];
	const { results } = await db.prepare('SELECT version, user_id, sha FROM human_reviews WHERE repo = ?1 AND pull_number = ?2').bind(repo, number).all();
	if (!results.length) return [];
	const snapshots = new Map(results.map((r) => [r.version, r]));
	const reviews = [];
	for (const comment of comments) {
		const command = reviewCommand(comment.body);
		if (!command || comment.user?.type !== 'User') continue;
		const snapshot = snapshots.get(await version(comment));
		if (!snapshot || snapshot.user_id !== comment.user.id) continue;
		reviews.push({ ...command, user: comment.user, commit_id: snapshot.sha, submitted_at: comment.updated_at });
	}
	return reviews;
}

/** Authors and repository writers can opt a PR into human review. Labels are managed by GitHub. */
export async function needsHuman(request, repo, pr, comments) {
	if (pr.labels?.some((label) => label.name.toLowerCase() === 'needs-human')) return true;
	const checked = new Set();
	for (const comment of comments) {
		if (comment.body?.trim() !== '/needs-human' || comment.user?.type !== 'User') continue;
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
