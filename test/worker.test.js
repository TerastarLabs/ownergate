import test from 'node:test';
import assert from 'node:assert';
import { createHmac, generateKeyPairSync, verify } from 'node:crypto';
import worker from '../src/index.tsx';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
	modulusLength: 2048,
	privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
	publicKeyEncoding: { type: 'spki', format: 'pem' }
});
const env = { APP_ID: '42', PRIVATE_KEY: privateKey, WEBHOOK_SECRET: 'shh' };
const payload = () => ({
	action: 'opened',
	installation: { id: 9 },
	repository: { full_name: 'o/r' },
	pull_request: { number: 7, head: { sha: 'head' } }
});

const pull = ({ number = 7, author = 'contributor', base = 'main', labels = [], sha = 'head' } = {}) => ({
	number,
	changed_files: 1,
	commits: 1,
	user: { login: author },
	head: { sha },
	labels: labels.map((name) => ({ name })),
	base: { ref: base, sha: `${base}-sha` }
});

function delivery(body, { event = 'pull_request', secret = 'shh' } = {}) {
	const text = JSON.stringify(body);
	const signature = `sha256=${createHmac('sha256', secret).update(text).digest('hex')}`;
	return new Request('https://worker.example/webhook', { method: 'POST', body: text, headers: { 'x-github-event': event, 'x-hub-signature-256': signature } });
}

/**
 * Fakes GitHub. `reviews` is a list of responses, one per read; the last one repeats. `pulls` are the
 * open PRs. Label writes update the PR just as GitHub does.
 */
function fakeGitHub(t, { reviews = [[]], pulls = [pull()], codeowners = '* @owner', files = ['a.js'], commits = [], comments = [], permission = 'read', errors = {} } = {}) {
	const calls = [];
	const statuses = [];
	t.mock.method(globalThis, 'fetch', async (url, init) => {
		const { pathname: path, searchParams } = new URL(url);
		calls.push({ path, method: init.method, body: init.body && JSON.parse(init.body), auth: init.headers.authorization });
		if (errors[path] instanceof Error) throw errors[path];
		if (errors[path] instanceof Response) return errors[path].clone();
		if (errors[path]) return Response.json({ message: 'GitHub unavailable' }, { status: errors[path] });
		const number = Number(/\/pulls\/(\d+)/.exec(path)?.[1]);
		if (path.endsWith('/access_tokens')) return Response.json({ token: 'installation-token' });
		if (path.endsWith('/contents/CODEOWNERS')) {
			const text = typeof codeowners === 'string' ? codeowners : codeowners[searchParams.get('ref')];
			return text ? Response.json({ content: btoa(text) + '\n' }) : new Response('', { status: 404 });
		}
		if (path.includes('/contents/')) return new Response('', { status: 404 });
		if (path.startsWith('/repos/o/r/labels/')) return Response.json({ name: 'needs-human' });
		if (/\/issues\/\d+\/labels$/.test(path) && init.method === 'POST') {
			const pr = pulls.find((p) => p.number === Number(path.split('/')[5]));
			for (const name of JSON.parse(init.body).labels) {
				if (!pr.labels.some((label) => label.name === name)) pr.labels.push({ name });
			}
			return Response.json(pr.labels);
		}

		if (/\/issues\/\d+\/labels\//.test(path) && init.method === 'DELETE') {
			const pr = pulls.find((p) => p.number === Number(path.split('/')[5]));
			const name = decodeURIComponent(path.split('/').at(-1));
			pr.labels = pr.labels.filter((label) => label.name.toLowerCase() !== name.toLowerCase());
			return Response.json(pr.labels);
		}
		if (path === '/repos/o/r/pulls') return Response.json(pulls);
		if (path === '/repos/o/r/issues/7/comments') return Response.json(comments);
		if (path.startsWith('/repos/o/r/issues/comments/')) {
			const comment = comments.find((c) => c.id === Number(path.split('/').at(-1)));
			return comment ? Response.json(comment) : new Response('', { status: 404 });
		}
		if (path.endsWith('/comments')) return Response.json([]);
		if (path.endsWith('/permission')) return Response.json({ permission });
		if (path.endsWith('/commits')) return Response.json(commits);
		if (path.endsWith('/files')) return Response.json(files.map((file) => typeof file === 'string' ? { filename: file } : file));
		if (path.endsWith('/reviews')) return Response.json(reviews.length > 1 ? reviews.shift() : reviews[0]);

		if (number) return Response.json(pulls.find((p) => p.number === number));
		if (path.includes('/statuses/')) {
			statuses.push({ path, ...JSON.parse(init.body) });
			return Response.json({});
		}
		return new Response('', { status: 500 });
	});
	return { calls, statuses };
}

const send = async (t, options = {}) => {
	const github = fakeGitHub(t, options);
	const res = await worker.fetch(delivery(options.payload ?? payload(), { event: options.event ?? 'pull_request' }), env);
	return { ...github, res };
};

const commandComment = (body = '/approved', { id = 1, login = 'owner', type = 'User', updated_at = '2026-12-10T10:00:00Z' } = {}) =>
	({ id, user: { id: 42, login, type }, body, updated_at });
const commentPayload = (comment, action = 'created') => ({ ...payload(), action, pull_request: undefined,
	issue: { number: 7, pull_request: {} }, comment, sender: comment.user });
const approval = (commit) => [{ user: { login: 'owner' }, state: 'APPROVED', commit_id: commit, submitted_at: '2026-12-03T10:00:00Z' }];

test('sets the status, authenticating as the App', async (t) => {
	const { calls, statuses, res } = await send(t, { pulls: [pull({ author: 'Owner' })] });
	assert.strictEqual(res.status, 200);
	assert.deepStrictEqual(statuses.map((s) => [s.path, s.state, s.context]), [
		['/repos/o/r/statuses/head', 'pending', 'Code owner approval'],
		['/repos/o/r/statuses/head', 'success', 'Code owner approval']
	]);
	assert.ok(statuses.every((s) => s.target_url === 'https://ownergate.terastar.net/#status-help'));

	const [header, claims, signature] = calls[0].auth.replace('Bearer ', '').split('.');
	assert.ok(verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url')));
	assert.strictEqual(JSON.parse(Buffer.from(claims, 'base64url')).iss, '42');
	assert.strictEqual(calls[1].auth, 'Bearer installation-token');
});

test('publishes again when a review lands during evaluation', async (t) => {
	const { statuses } = await send(t, { reviews: [[], approval('head')] });
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'failure', 'success']);
});

test('posts nothing when the base branch has no CODEOWNERS', async (t) => {
	const { statuses, res } = await send(t, { codeowners: '' });
	assert.strictEqual(res.status, 200);
	assert.deepStrictEqual(statuses, []);
});

test('without CODEOWNERS, a command or review label adds ownergate and demands CODEOWNERS', async (t) => {
	const cases = [
		[{ comments: [commandComment('/needs-human', { login: 'contributor' })] }, ['ownergate', 'needs-human']],
		[{ comments: [commandComment('/approve', { login: 'contributor' })] }, ['ownergate']],
		[{ comments: [commandComment('/request-changes Fix it', { login: 'writer' })], permission: 'write' }, ['ownergate', 'needs-changes']],
		[{ reviews: [[commentedReview('/needs-human', 'COMMENTED', 'contributor')]] }, ['ownergate', 'needs-human']],
		[{ pulls: [pull({ labels: ['needs-human'] })] }, ['needs-human', 'ownergate']],
		// The newest command wins: approving after asking for review clears needs-human
		[{ pulls: [pull({ labels: ['ownergate', 'needs-human'] })], comments: [
			commandComment('/needs-human', { login: 'contributor' }),
			commandComment('/approved', { id: 2, login: 'contributor', updated_at: '2026-12-11T10:00:00Z' })] }, ['ownergate']]
	];
	for (const [options, labels] of cases) {
		const pulls = options.pulls ?? [pull()];
		const { statuses, res } = await send(t, { codeowners: '', ...options, pulls });
		assert.strictEqual(res.status, 200);
		assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'failure']);
		assert.match(statuses.at(-1).description, /no CODEOWNERS/);
		assert.ok(statuses.at(-1).description.length <= 140);
		assert.strictEqual(statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/codeowners');
		assert.deepStrictEqual(pulls[0].labels.map((l) => l.name), labels);
	}
});

test('without CODEOWNERS, an existing ownergate label keeps failing without relabelling', async (t) => {
	const { statuses, calls } = await send(t, { codeowners: '', pulls: [pull({ labels: ['ownergate'] })] });
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'failure']);
	assert.ok(!calls.some((c) => c.method === 'POST' && c.path.endsWith('/labels')));
});

test('without CODEOWNERS, commands from bots and readers do not opt a PR in', async (t) => {
	for (const comment of [commandComment('/needs-human', { login: 'stranger' }), commandComment('/approve', { login: 'contributor', type: 'Bot' })]) {
		const { statuses, calls } = await send(t, { codeowners: '', comments: [comment] });
		assert.deepStrictEqual(statuses, []);
		assert.ok(!calls.some((c) => c.method === 'POST' && c.path.endsWith('/labels')));
	}
});

test('with CODEOWNERS, /approve alone still does not opt a PR into human review', async (t) => {
	const { statuses, calls } = await send(t, { pulls: [pull({ author: 'owner' })], comments: [commandComment('/approve')] });
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.ok(!calls.some((c) => c.method === 'POST' && c.path.endsWith('/labels')));
});

test('an API failure replaces pending with an error and fails the delivery for redelivery', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { errors: { '/repos/o/r/pulls/7/reviews': 403 } });
	assert.strictEqual(res.status, 502);
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'error']);
	assert.match(statuses.at(-1).description, /GitHub 403 .*read PR reviews.*admin.*app access/);
	assert.strictEqual(statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/access');
});

test('a failure before pending still publishes an error when the status API works', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { errors: { '/repos/o/r/pulls': 500 } });
	assert.strictEqual(res.status, 502);
	assert.deepStrictEqual(statuses.map((s) => s.state), ['error']);
	assert.match(statuses[0].description, /GitHub 500 .*list open pull requests.*Retry/);
	assert.strictEqual(statuses[0].target_url, 'https://ownergate.terastar.net/status/retry');
});

test('a status API outage returns a failed delivery rather than claiming a result', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { res } = await send(t, { errors: { '/repos/o/r/statuses/head': 503 } });
	assert.strictEqual(res.status, 502);
	assert.match(await res.text(), /GitHub 503 .*publish the commit status.*Ref [a-f0-9]{8}/);
});

test('installation token failures give the app owner a diagnostic even without status access', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { errors: { '/app/installations/9/access_tokens': 401 } });
	assert.deepStrictEqual(statuses, []);
	assert.strictEqual(res.status, 502);
	assert.match(await res.text(), /GitHub 401 .*authenticate the app.*Ref [a-f0-9]{8}/);
});

test('publishes the strictest result of the PRs sharing a head', async (t) => {
	const pulls = [pull({ number: 8, base: 'lax' }), pull()];
	const { statuses } = await send(t, { pulls, codeowners: { lax: '/other/ @owner', main: '* @owner' } });
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'failure']);
});

test('native approvals remain valid across pushes without comparison API calls', async (t) => {
	const { statuses, calls } = await send(t, { reviews: [approval('old')] });
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.ok(calls.every((c) => !c.path.includes('/compare/')));
});

const commit = (author, committer, verified = true) => ({ author: { login: author }, committer: { login: committer }, commit: { verification: { verified } } });
const bot = 'dependabot[bot]';
const trusting = { codeowners: `#: trust @${bot}\n* @owner`, pulls: [pull({ author: bot })] };

for (const [name, last, state] of [
	["the author's own signed commit", commit(bot, 'web-flow'), 'success'],
	['an unsigned commit', commit(bot, bot, false), 'failure'],
	["someone else's commit", commit('mallory', 'mallory'), 'failure'],
	['a commit signed by someone else in the author\'s name', commit(bot, 'mallory'), 'failure']
]) {
	test(`trusted author with ${name}: ${state}`, async (t) => {
		const { statuses } = await send(t, { ...trusting, commits: [last] });
		assert.strictEqual(statuses.at(-1).state, state);
	});
}

test('a bad directive fails the check', async (t) => {
	const { statuses } = await send(t, { codeowners: '#: nope\n* @owner' });
	assert.match(statuses[0].description, /CODEOWNERS line 1/);
});

test('rejects a bad signature without calling GitHub', async (t) => {
	const { calls } = fakeGitHub(t);
	const res = await worker.fetch(delivery(payload(), { secret: 'wrong' }), env);
	assert.strictEqual(res.status, 401);
	assert.strictEqual(calls.length, 0);
});

test('ignores other events', async (t) => {
	const { calls } = fakeGitHub(t);
	const res = await worker.fetch(delivery({ zen: 'hi' }, { event: 'ping' }), env);
	assert.strictEqual(res.status, 202);
	assert.strictEqual(calls.length, 0);
});

test('a human directive requires explicit review from an owning author', async (t) => {
	const { statuses } = await send(t, { codeowners: '#: require human\n* @owner', pulls: [pull({ author: 'owner' })] });
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('/approved from an owning author satisfies human review', async (t) => {
	const comment = commandComment();
	const { statuses, res } = await send(t, { codeowners: '#: require human\n* @owner', pulls: [pull({ author: 'owner' })],
		comments: [comment], payload: commentPayload(comment), event: 'issue_comment' });
	assert.strictEqual(res.status, 200);
	assert.strictEqual(statuses.at(-1).description, 'Approved by @owner');
});

test('a comment approval remains valid after a push changes the reviewed file', async (t) => {
	const comment = commandComment();
	const { statuses, calls } = await send(t, { codeowners: '#: require human\n* @owner', comments: [comment],
		payload: { ...payload(), action: 'synchronize', pull_request: { head: { sha: 'new' } } }, pulls: [pull({ sha: 'new' })] });
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.ok(calls.every((c) => !c.path.includes('/compare/')));
});

for (const [name, change] of [
	['a bot', (c) => ({ ...c, user: { ...c.user, type: 'Bot' } })],
	['a non-owner', (c) => ({ ...c, user: { ...c.user, login: 'stranger' } })]
]) {
	test(`${name} cannot satisfy a human rule with /approved`, async (t) => {
		const comment = change(commandComment());
		const { statuses } = await send(t, { codeowners: '#: require human\n* @owner', comments: [comment], payload: commentPayload(comment), event: 'issue_comment' });
		assert.strictEqual(statuses.at(-1).state, 'failure');
	});
}

test('deleting or editing away an approval revokes it', async (t) => {
	const comment = commandComment();
	const options = { codeowners: '#: require human\n* @owner' };
	await send(t, { ...options, comments: [comment], payload: commentPayload(comment), event: 'issue_comment' });
	for (const comments of [[], [{ ...comment, body: 'withdrawn' }]]) {
		const { statuses } = await send(t, { ...options, comments });
		assert.strictEqual(statuses.at(-1).state, 'failure');
	}
});

test('/request-changes reason blocks an owning author until a newer approval', async (t) => {
	// Regression: ESPresense/ESPresense#2714 uses ordinary CODEOWNERS and had no label.
	const options = { codeowners: '* @owner', pulls: [pull({ author: 'owner' })], event: 'issue_comment' };
	const blocked = commandComment('/request-changes Fix the tests');
	const { statuses } = await send(t, { ...options, comments: [blocked], payload: commentPayload(blocked) });
	assert.strictEqual(statuses.at(-1).description, '@owner requested changes: Fix the tests');
	assert.deepStrictEqual(options.pulls[0].labels.map(l => l.name), ['ownergate', 'needs-changes']);
	const approved = commandComment('/approved', { id: 2, updated_at: '2026-12-10T11:00:00Z' });
	const next = await send(t, { ...options, comments: [blocked, approved], payload: commentPayload(approved) });
	assert.strictEqual(next.statuses.at(-1).state, 'success');
	assert.deepStrictEqual(options.pulls[0].labels, [{ name: 'ownergate' }]);
});

test('/approve resolves a previous change request and clears only the pending label', async (t) => {
	const pr = pull({ author: 'owner', labels: ['needs-human'] });
	const blocked = commandComment('/request-changes Fix the tests');
	const approval = commandComment('/approve\n', { id: 2, updated_at: '2026-12-10T11:00:00Z' });
	const { statuses } = await send(t, { pulls: [pr], comments: [blocked, approval],
		payload: commentPayload(approval), event: 'issue_comment' });
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.deepStrictEqual(pr.labels, [{ name: 'ownergate' }]);
});

test('an outsider’s change request cannot label or block an owning author’s PR', async (t) => {
	const comment = commandComment('/request-changes Stop', { login: 'stranger' });
	const { statuses, calls } = await send(t, { pulls: [pull({ author: 'owner' })], comments: [comment], payload: commentPayload(comment), event: 'issue_comment' });
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.ok(calls.every((c) => c.method !== 'POST' || !c.path.endsWith('/labels')));
});

for (const marker of ['label', 'command']) {
	test(`${marker} enables human review for the whole PR`, async (t) => {
		const { statuses } = await send(t, { pulls: [pull({ author: 'owner', labels: marker === 'label' ? ['needs-human'] : [] })],
			comments: marker === 'command' ? [commandComment('/needs-human')] : [] });
		assert.strictEqual(statuses.at(-1).state, 'failure');
	});
}

test('an outsider cannot opt someone else’s PR into human review', async (t) => {
	const { statuses } = await send(t, { pulls: [pull({ author: 'owner' })], comments: [commandComment('/needs-human', { login: 'stranger' })] });
	assert.strictEqual(statuses.at(-1).state, 'success');
});

test('a repository writer can enable human review', async (t) => {
	const { statuses } = await send(t, { permission: 'write', pulls: [pull({ author: 'owner' })], comments: [commandComment('/needs-human', { login: 'writer' })] });
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('a PR marker also protects otherwise unowned files', async (t) => {
	const { statuses } = await send(t, { codeowners: '/src/ @owner', pulls: [pull({ author: 'owner', labels: ['needs-human'] })] });
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('ignores comments on regular issues', async (t) => {
	const { calls } = fakeGitHub(t);
	const body = { ...commentPayload(commandComment()), issue: { number: 7 } };
	const res = await worker.fetch(delivery(body, { event: 'issue_comment' }), env);
	assert.strictEqual(res.status, 202);
	assert.strictEqual(calls.length, 0);
});

test('label deliveries enable and disable PR opt-in without changing CODEOWNERS rules', async (t) => {
	for (const action of ['labeled', 'unlabeled']) {
		const { statuses, res } = await send(t, { payload: { ...payload(), action, label: { name: 'needs-human' } },
			pulls: [pull({ author: 'owner', labels: action === 'labeled' ? ['needs-human'] : [] })] });
		assert.strictEqual(res.status, 200);
		assert.strictEqual(statuses.at(-1).state, action === 'labeled' ? 'failure' : 'success');
	}
	const { statuses } = await send(t, { codeowners: '#: require human\n* @owner', payload: { ...payload(), action: 'unlabeled', label: { name: 'needs-human' } }, pulls: [pull({ author: 'owner' })] });
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('evaluation reads current comments rather than a delayed webhook body', async (t) => {
	const comment = commandComment();
	const { statuses } = await send(t, { codeowners: '#: require human\n* @owner',
		comments: [{ ...comment, body: 'withdrawn', updated_at: '2026-12-10T11:00:00Z' }], payload: commentPayload(comment), event: 'issue_comment' });
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('native human approval satisfies a human rule', async (t) => {
	const { statuses } = await send(t, { codeowners: '#: require human\n* @owner',
		reviews: [approval('head').map((r) => ({ ...r, user: { ...r.user, type: 'User' } }))] });
	assert.strictEqual(statuses.at(-1).state, 'success');
});

test('a matched file rule adds needs-human once and preserves existing labels', async (t) => {
	const { calls } = await send(t, { codeowners: '#: require human\n/a.js @owner', pulls: [pull({ labels: ['bug'] })] });
	const writes = calls.filter((c) => c.method === 'POST' && c.path.endsWith('/issues/7/labels'));
	assert.deepStrictEqual(writes.map((c) => c.body), [{ labels: ['ownergate'] }, { labels: ['needs-human'] }]);
});

test('last matching CODEOWNERS rule determines whether to auto-label', async (t) => {
	const { calls } = await send(t, { codeowners: '#: require human\n* @owner\n/a.js @owner', pulls: [pull({ author: 'owner' })] });
	assert.ok(calls.every((c) => !c.path.endsWith('/labels')));
});

test('renaming away from a human-required path adds the label', async (t) => {
	const { calls, statuses } = await send(t, { codeowners: '#: require human\n/private/ @owner', files: [{ filename: 'public/a.js', previous_filename: 'private/a.js' }] });
	assert.ok(calls.some((c) => c.method === 'POST' && c.path.endsWith('/issues/7/labels')));
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

test('the label keeps human review enabled after the triggering file is reverted', async (t) => {
	const options = { codeowners: '#: require human\n/private/ @owner', pulls: [pull({ author: 'owner', labels: ['needs-human'] })], files: ['public/a.js'] };
	const pending = await send(t, options);
	assert.strictEqual(pending.statuses.at(-1).state, 'failure');
	const approved = await send(t, { ...options, comments: [commandComment()] });
	assert.strictEqual(approved.statuses.at(-1).state, 'success');
	assert.ok(approved.calls.some((c) => c.method === 'DELETE' && c.path.endsWith('/labels/needs-human')));
	assert.ok(options.pulls[0].labels.some((label) => label.name === 'ownergate'));
});

test('a label API failure fails the delivery instead of silently skipping the marker', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { codeowners: '#: require human\n* @owner', errors: { '/repos/o/r/issues/7/labels': 403 } });
	assert.strictEqual(res.status, 502);
	assert.strictEqual(statuses.at(-1).state, 'error');
});

test('a denied label write explains how to recover a change request without exposing GitHub data', async (t) => {
	// ESPresense/ESPresense-companion#1943: the author owns every file and the label already exists.
	const log = t.mock.method(console, 'error', () => {});
	const comment = commandComment("/request-changes Don't we need to publish a map per floor?");
	const options = {
		pulls: [pull({ author: 'owner' })], comments: [comment],
		errors: { '/repos/o/r/issues/7/labels': Response.json({
			message: 'Resource not accessible by integration', details: 'sensitive response'
		}, { status: 403, headers: { 'x-github-request-id': 'private-request-id' } }) }
	};
	const { statuses, res } = await send(t, { ...options, event: 'issue_comment', payload: commentPayload(comment) });
	assert.strictEqual(res.status, 502);
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'error']);
	const { description, target_url } = statuses.at(-1);
	assert.match(description, /GitHub 403 .*add ownergate.*manually.*Pull requests write access.*Ref [0-9a-f]{8}$/);
	assert.ok(description.length <= 140);
	assert.strictEqual(target_url, 'https://ownergate.terastar.net/status/label-access');
	const diagnostic = await res.text();
	assert.strictEqual(diagnostic, `${description}\n${target_url}`);
	assert.doesNotMatch(diagnostic, /sensitive|private-request-id|repos\/|accessible by integration|map per floor/);
	const [, ref, error] = log.mock.calls[0].arguments;
	assert.ok(description.endsWith(ref));
	assert.strictEqual(error.requestId, 'private-request-id');
	assert.match(error.message, /Resource not accessible by integration/);

	// The second write can fail independently after a maintainer adds the first label.
	options.pulls[0].labels.push({ name: 'ownergate' });
	const pending = await send(t, { ...options, payload: { ...payload(), action: 'labeled', label: { name: 'ownergate' } } });
	assert.match(pending.statuses.at(-1).description, /GitHub 403 .*add needs-changes.*manually/);

	// The original command counts once both labels are present, even if writes still fail.
	options.pulls[0].labels.push({ name: 'needs-changes' });
	const retry = await send(t, { ...options, payload: { ...payload(), action: 'labeled', label: { name: 'needs-changes' } } });
	assert.strictEqual(retry.res.status, 200);
	assert.strictEqual(retry.statuses.at(-1).state, 'failure');
	assert.strictEqual(retry.statuses.at(-1).description, "@owner requested changes: Don't we need to publish a map per floor?");
});

for (const [status, headers, message] of [
	[403, { 'x-ratelimit-remaining': '0' }, 'Forbidden'],
	[403, { 'retry-after': '60' }, 'Forbidden'],
	[403, {}, 'You have exceeded a secondary rate limit.'],
	[429, {}, 'Too many requests']
]) {
	test(`rate-limited label writes give retry advice (${status} ${Object.keys(headers)[0] ?? message})`, async (t) => {
		t.mock.method(console, 'error', () => {});
		const response = Response.json({ message }, { status, headers });
		const { statuses } = await send(t, { codeowners: '#: require human\n* @owner', errors: { '/repos/o/r/issues/7/labels': response } });
		const result = statuses.at(-1);
		assert.strictEqual(result.state, 'error');
		assert.strictEqual(result.target_url, 'https://ownergate.terastar.net/status/rate-limit');
		assert.match(result.description, /Rate limit reached/);
		assert.doesNotMatch(result.description, /access|manually/);
	});
}

test('network errors identify the operation without exposing the exception', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { errors: { '/repos/o/r/issues/7/comments': new Error('private connection details') } });
	assert.strictEqual(res.status, 502);
	assert.strictEqual(statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/retry');
	assert.match(statuses.at(-1).description, /Connection error .*read PR comments/);
	assert.doesNotMatch(await res.text(), /private connection details/);
});

test('repository label creation and PR label validation failures have distinct diagnostics', async (t) => {
	t.mock.method(console, 'error', () => {});
	const codeowners = '#: require human\n* @owner';
	const create = await send(t, { codeowners, errors: { '/repos/o/r/labels/needs-human': 404, '/repos/o/r/labels': 403 } });
	assert.match(create.statuses.at(-1).description, /GitHub 403 .*create needs-human/);
	assert.strictEqual(create.statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/access');
	const apply = await send(t, { codeowners, errors: { '/repos/o/r/issues/7/labels': 422 } });
	assert.match(apply.statuses.at(-1).description, /GitHub 422 .*add ownergate/);
	assert.strictEqual(apply.statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/evaluation');
});

test('unexpected exceptions get a safe reference instead of being misreported as a permissions issue', async (t) => {
	t.mock.method(console, 'error', () => {});
	const { statuses, res } = await send(t, { errors: { '/repos/o/r/pulls/7/reviews': new Response('private invalid JSON') } });
	assert.strictEqual(res.status, 502);
	assert.strictEqual(statuses.at(-1).target_url, 'https://ownergate.terastar.net/status/evaluation');
	assert.match(statuses.at(-1).description, /Ownergate could not finish.*Ref [a-f0-9]{8}/);
	assert.doesNotMatch(await res.text(), /private|invalid JSON|permissions/);
});

test('unrelated public comments and labels make no GitHub API calls', async (t) => {
	const { calls } = fakeGitHub(t);
	for (const [event, body] of [
		['issue_comment', commentPayload(commandComment('Looks good'))],
		['pull_request', { ...payload(), action: 'labeled', label: { name: 'bug' } }]
	]) {
		assert.strictEqual((await worker.fetch(delivery(body, { event }), env)).status, 202);
	}
	assert.strictEqual(calls.length, 0);
});

test('editing a command into ordinary text still triggers reevaluation', async (t) => {
	const body = { ...commentPayload(commandComment('withdrawn'), 'edited'), changes: { body: { from: '/approved' } } };
	const { res, statuses } = await send(t, { codeowners: '#: require human\n* @owner', payload: body, event: 'issue_comment' });
	assert.strictEqual(res.status, 200);
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

const stackFooter = '\n\n<sub>Commented in [CodeRabbit Change Stack](https://app.coderabbit.ai/change-stack/ESPresense/ESPresense-companion/pull/1933)</sub>';
const commentedReview = (body, state = 'COMMENTED', login = 'owner', type = 'User') => ({
	user: { login, type }, body, state, submitted_at: '2026-12-10T23:31:24Z', commit_id: 'head'
});

test('/needs-human in a submitted Comment review with attribution adds the label', async (t) => {
	// Regression: ESPresense/ESPresense-companion#1933 posted via CodeRabbit Change Stack.
	const { statuses, calls, res } = await send(t, { pulls: [pull({ author: 'owner' })],
		event: 'pull_request_review', payload: { ...payload(), action: 'submitted' }, reviews: [[commentedReview(`/needs-human${stackFooter}`)]] });
	assert.strictEqual(res.status, 200);
	assert.ok(calls.some((c) => c.method === 'POST' && c.path.endsWith('/issues/7/labels')));
	assert.strictEqual(statuses.at(-1).state, 'failure');
});

for (const [command, state] of [['/approve', 'success'], ['/approved', 'success'], ['/request-changes Fix tests', 'failure']]) {
	test(`${command} counts in a Comment review with attribution`, async (t) => {
		const { statuses } = await send(t, { pulls: [pull({ author: 'owner', labels: ['needs-human'] })],
			reviews: [[commentedReview(`${command}${stackFooter}`)]] });
		assert.strictEqual(statuses.at(-1).state, state);
		if (state === 'failure') assert.strictEqual(statuses.at(-1).description, '@owner requested changes: Fix tests');
	});
}

for (const state of ['DISMISSED', 'PENDING']) {
	test(`${state} review commands cannot approve or enable human review`, async (t) => {
		const pending = await send(t, { pulls: [pull({ author: 'owner', labels: ['needs-human'] })], reviews: [[commentedReview('/approved', state)]] });
		assert.strictEqual(pending.statuses.at(-1).state, 'failure');
		const unflagged = await send(t, { pulls: [pull({ author: 'owner' })], reviews: [[commentedReview('/needs-human', state)]] });
		assert.strictEqual(unflagged.statuses.at(-1).state, 'success');
	});
}

test('attribution works in conversation commands without relaxing actor restrictions', async (t) => {
	const command = commandComment(`/needs-human${stackFooter}`);
	const activated = await send(t, { pulls: [pull({ author: 'owner' })], comments: [command], payload: commentPayload(command), event: 'issue_comment' });
	assert.strictEqual(activated.res.status, 200);
	assert.strictEqual(activated.statuses.at(-1).state, 'failure');
	for (const [review, labels, state] of [
		[commentedReview(`/needs-human${stackFooter}`, 'COMMENTED', 'stranger'), [], 'success'],
		[commentedReview(`/approved${stackFooter}`, 'COMMENTED', 'owner', 'Bot'), ['needs-human'], 'failure']
	]) {
		const { statuses } = await send(t, { pulls: [pull({ author: 'owner', labels })], reviews: [[review]] });
		assert.strictEqual(statuses.at(-1).state, state);
	}
});

test('ownergate persists through approval, pushes, revoked approval, and changes requested', async (t) => {
	const pr = pull({author: 'owner', labels: ['ownergate', 'bug', 'alpha']});
	const has = (name) => pr.labels.some((label) => label.name === name);
	const pending = await send(t, {pulls: [pr]});
	assert.strictEqual(pending.statuses.at(-1).state, 'failure');
	assert.ok(has('needs-human'));

	const approved = commandComment();
	const done = await send(t, {pulls: [pr], comments: [approved]});
	assert.strictEqual(done.statuses.at(-1).state, 'success');
	assert.ok(!has('needs-human'));
	assert.ok(has('ownergate') && has('bug') && has('alpha'));

	const pushed = await send(t, {pulls: [pr], comments: [approved], payload: {...payload(), action: 'synchronize'}});
	assert.strictEqual(pushed.statuses.at(-1).state, 'success');
	assert.ok(!has('needs-human'));

	const revoked = await send(t, {pulls: [pr], comments: []});
	assert.strictEqual(revoked.statuses.at(-1).state, 'failure');
	assert.ok(has('needs-human'));

	const changes = commandComment('/request-changes Fix tests', {id: 2, updated_at: '2026-12-10T11:00:00Z'});
	const veto = await send(t, {pulls: [pr], comments: [approved, changes]});
	assert.strictEqual(veto.statuses.at(-1).state, 'failure');
	assert.ok(has('ownergate') && has('needs-changes') && !has('needs-human'));
	assert.ok(has('bug') && has('alpha'));
	assert.strictEqual(veto.statuses.at(-1).changesRequested, undefined);

	const repeat = await send(t, {pulls: [pr], comments: [approved, changes], payload: {...payload(), action: 'synchronize'}});
	assert.ok(repeat.calls.every(c => c.method === 'GET' || !c.path.includes('/labels')));
	assert.ok(has('needs-changes'));

	const withdrawn = await send(t, {pulls: [pr], comments: [], event: 'issue_comment', payload: commentPayload(changes, 'deleted')});
	assert.strictEqual(withdrawn.statuses.at(-1).state, 'failure');
	assert.ok(has('needs-human') && !has('needs-changes'));
});

test('a legacy needs-human marker is migrated before approval clears it', async (t) => {
	const pr = pull({author: 'owner', labels: ['NEEDS-HUMAN', 'bug']});
	const {calls, statuses} = await send(t, {pulls: [pr], comments: [commandComment()]});
	assert.strictEqual(statuses.at(-1).state, 'success');
	assert.deepStrictEqual(pr.labels.map((label) => label.name), ['bug', 'ownergate']);
	const optIn = calls.findIndex((c) => c.method === 'POST' && c.path.endsWith('/issues/7/labels'));
	const clear = calls.findIndex((c) => c.method === 'DELETE');
	assert.ok(optIn >= 0 && clear > optIn);
	assert.ok(calls[clear].path.endsWith('/labels/NEEDS-HUMAN'));
});

test('native approval clears needs-human and dismissal restores it', async (t) => {
	const pr = pull({author: 'owner', labels: ['ownergate', 'needs-human']});
	const reviews = approval('head').map((r) => ({...r, user: {...r.user, type: 'User'}}));
	const approved = await send(t, {pulls: [pr], reviews: [reviews]});
	assert.strictEqual(approved.statuses.at(-1).state, 'success');
	assert.ok(!pr.labels.some((label) => label.name === 'needs-human'));
	const dismissed = await send(t, {pulls: [pr], reviews: [reviews.map((r) => ({...r, state: 'DISMISSED'}))],
		event: 'pull_request_review', payload: {...payload(), action: 'dismissed'}});
	assert.strictEqual(dismissed.statuses.at(-1).state, 'failure');
	assert.ok(pr.labels.some((label) => label.name === 'needs-human'));
});

test('ownergate label events evaluate opt-in and removing needs-human does not disable it', async (t) => {
	for (const label of ['ownergate', 'needs-human']) {
		const pr = pull({author: 'owner', labels: ['ownergate']});
		const {res, statuses} = await send(t, {pulls: [pr],
			payload: {...payload(), action: label === 'ownergate' ? 'labeled' : 'unlabeled', label: {name: label}}});
		assert.strictEqual(res.status, 200);
		assert.strictEqual(statuses.at(-1).state, 'failure');
		assert.ok(pr.labels.some((label) => label.name === 'needs-human'));
	}
	const pr = pull({author: 'owner'});
	const disabled = await send(t, {pulls: [pr], payload: {...payload(), action: 'unlabeled', label: {name: 'ownergate'}}});
	assert.strictEqual(disabled.statuses.at(-1).state, 'success');
});

test('a label removal failure publishes error and retries can complete approval', async (t) => {
	t.mock.method(console, 'error', () => {});
	const pr = pull({author: 'owner', labels: ['ownergate', 'needs-human']});
	const failed = await send(t, {pulls: [pr], comments: [commandComment()],
		errors: {'/repos/o/r/issues/7/labels/needs-human': 403}});
	assert.strictEqual(failed.res.status, 502);
	assert.strictEqual(failed.statuses.at(-1).state, 'error');
	assert.match(failed.statuses.at(-1).description, /GitHub 403 .*remove needs-human/);
	assert.ok(pr.labels.some((label) => label.name === 'needs-human'));
	const retry = await send(t, {pulls: [pr], comments: [commandComment()]});
	assert.strictEqual(retry.res.status, 200);
	assert.strictEqual(retry.statuses.at(-1).state, 'success');
	assert.deepStrictEqual(pr.labels.map((label) => label.name), ['ownergate']);
});

test('a review arriving during evaluation leaves labels aligned with the final verdict', async (t) => {
	const pr = pull({author: 'owner', labels: ['ownergate']});
	const reviews = approval('head').map((r) => ({...r, user: {...r.user, type: 'User'}}));
	const {statuses} = await send(t, {pulls: [pr], reviews: [[], reviews]});
	assert.deepStrictEqual(statuses.map((s) => s.state), ['pending', 'failure', 'success']);
	assert.deepStrictEqual(pr.labels.map((label) => label.name), ['ownergate']);
});

test('needs-human clears only after every required approval is present', async (t) => {
	const pr = pull({author: 'owner', labels: ['ownergate']});
	const codeowners = '#: require 2\n* @owner @reviewer';
	const first = commandComment();
	const waiting = await send(t, {pulls: [pr], codeowners, comments: [first]});
	assert.strictEqual(waiting.statuses.at(-1).state, 'failure');
	assert.ok(pr.labels.some((label) => label.name === 'needs-human'));
	const second = commandComment('/approved', {id: 2, login: 'reviewer'});
	const complete = await send(t, {pulls: [pr], codeowners, comments: [first, second]});
	assert.strictEqual(complete.statuses.at(-1).state, 'success');
	assert.deepStrictEqual(pr.labels.map((label) => label.name), ['ownergate']);
});

test('failed migration never clears the legacy review marker', async (t) => {
	t.mock.method(console, 'error', () => {});
	const pr = pull({author: 'owner', labels: ['needs-human']});
	const {calls, res, statuses} = await send(t, {pulls: [pr], comments: [commandComment()],
		errors: {'/repos/o/r/issues/7/labels': 403}});
	assert.strictEqual(res.status, 502);
	assert.strictEqual(statuses.at(-1).state, 'error');
	assert.ok(calls.every((c) => c.method !== 'DELETE'));
	assert.deepStrictEqual(pr.labels.map((label) => label.name), ['needs-human']);
});

test('an active owner veto takes precedence over other outstanding reviews', async (t) => {
	const pr = pull({labels: ['ownergate', 'needs-human']});
	const options = {pulls: [pr], codeowners: '#: require 2\n* @owner @other'};
	const labels = () => pr.labels.map(l => l.name);
	const veto = commentedReview('', 'CHANGES_REQUESTED');
	const changes = await send(t, {...options, reviews: [[veto]]});
	assert.deepStrictEqual(labels(), ['ownergate', 'needs-changes']);
	const writes = changes.calls.filter(c => c.method !== 'GET' && c.path.includes('/labels'));
	assert.deepStrictEqual(writes.map(c => c.method), ['POST', 'DELETE']);

	const first = commentedReview('', 'APPROVED');
	const waiting = await send(t, {...options, reviews: [[first]]});
	assert.strictEqual(waiting.statuses.at(-1).state, 'failure');
	assert.deepStrictEqual(labels(), ['ownergate', 'needs-human']);
	const second = commentedReview('', 'APPROVED', 'other');
	const done = await send(t, {...options, reviews: [[first, second]]});
	assert.strictEqual(done.statuses.at(-1).state, 'success');
	assert.deepStrictEqual(labels(), ['ownergate']);
});

test('only a blocking owner verdict can switch a pending review to needs-changes', async (t) => {
	const pr = pull({labels: ['ownergate']});
	const outsider = commandComment('/request-changes Fix tests', {login: 'stranger'});
	await send(t, {pulls: [pr], comments: [outsider], permission: 'write'});
	assert.deepStrictEqual(pr.labels.map(l => l.name), ['ownergate', 'needs-human']);
});

test('a removed needs-changes label is restored while the command stands', async (t) => {
	const pr = pull({labels: ['ownergate']});
	const result = await send(t, {pulls: [pr], reviews: [[commentedReview('/request-changes Fix tests')]],
		payload: {...payload(), action: 'unlabeled', label: {name: 'needs-changes'}}});
	assert.strictEqual(result.res.status, 200);
	assert.deepStrictEqual(pr.labels.map(l => l.name), ['ownergate', 'needs-changes']);
});

test('a failed label swap stays blocked and a retry removes the stale marker', async (t) => {
	t.mock.method(console, 'error', () => {});
	const pr = pull({labels: ['ownergate', 'needs-changes', 'bug']});
	const options = {pulls: [pr], reviews: [[commentedReview('', 'DISMISSED')]]};
	const failed = await send(t, {...options, errors: {'/repos/o/r/issues/7/labels/needs-changes': 403}});
	assert.strictEqual(failed.res.status, 502);
	assert.match(failed.statuses.at(-1).description, /remove needs-changes/);
	assert.deepStrictEqual(pr.labels.map(l => l.name), ['ownergate', 'needs-changes', 'bug', 'needs-human']);
	const retry = await send(t, options);
	assert.strictEqual(retry.res.status, 200);
	assert.deepStrictEqual(pr.labels.map(l => l.name), ['ownergate', 'bug', 'needs-human']);
});

test('a manually added needs-changes label alone does not opt a PR into human review', async (t) => {
	const pr = pull({author: 'owner', labels: ['needs-changes']});
	const result = await send(t, {pulls: [pr]});
	assert.strictEqual(result.statuses.at(-1).state, 'success');
	assert.deepStrictEqual(pr.labels, [{name: 'needs-changes'}]);
});
