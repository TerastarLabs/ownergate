// Two routes: the product page, and the GitHub App webhook.

import { Hono } from 'hono';
import { evaluate, publishStatus } from './evaluate.js';
import { Homepage, justInstalled } from './homepage.tsx';
import { appJwt, client, verifySignature } from './github.js';
import { reviewCommand } from './human-review.js';

const ACTIONS = {
	pull_request: ['opened', 'reopened', 'synchronize', 'ready_for_review', 'edited', 'closed', 'labeled', 'unlabeled'],
	pull_request_review: ['submitted', 'edited', 'dismissed'],
	issue_comment: ['created', 'edited', 'deleted']
};

/** Whether this delivery can change a status. */
function relevant(event, payload) {
	if (!ACTIONS[event]?.includes(payload.action)) return false;
	if (event === 'issue_comment') {
		if (!payload.issue?.pull_request) return false;
		const command = (body) => Boolean(reviewCommand(body));
		return command(payload.comment?.body) || command(payload.changes?.body?.from);
	}
	if (event === 'pull_request' && ['labeled', 'unlabeled'].includes(payload.action)) {
		return ['ownergate', 'needs-human'].includes(payload.label?.name.toLowerCase());
	}
	// Of the edits to a PR, only retargeting matters
	if (event === 'pull_request' && payload.action === 'edited') return Boolean(payload.changes?.base);
	return true;
}

const app = new Hono();

app.get('/', (c) => c.html(<Homepage installed={justInstalled(new URL(c.req.url))} />, 200, {
	'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
	'x-content-type-options': 'nosniff'
}));

app.post('/webhook', async (c) => {
	const body = await c.req.text();
	if (!(await verifySignature(c.env.WEBHOOK_SECRET, body, c.req.header('x-hub-signature-256')))) {
		return c.text('Bad signature', 401);
	}
	const payload = JSON.parse(body);
	const event = c.req.header('x-github-event');
	if (!relevant(event, payload)) return c.text('Ignored', 202);

	// Handled before responding, so a failure shows up as a failed delivery that can be redelivered
	const github = client(await appJwt(c.env.APP_ID, c.env.PRIVATE_KEY));
	const { token } = await github('POST', `/app/installations/${payload.installation.id}/access_tokens`);
	const request = client(token);
	const repo = payload.repository.full_name;
	let sha = payload.pull_request?.head.sha;
	const context = c.env.STATUS_CONTEXT || 'Code owner approval';
	try {
		if (event === 'issue_comment') {
			const pr = await request('GET', `/repos/${repo}/pulls/${payload.issue.number}`);
			sha = pr.head.sha;
		}
		const result = await evaluate(request, repo, sha, context);
		return c.text(result ? `${result.state}: ${result.description}` : 'No status to set');
	} catch (error) {
		console.error('OwnerGate evaluation failed', error);
		try {
			if (sha) await publishStatus(request, repo, sha, context, {
				state: 'error', description: 'Unable to check approvals. See Details for setup and retry instructions.'
			});
		} catch (statusError) {
			console.error('OwnerGate could not publish the error status', statusError);
		}
		return c.text('Approval evaluation failed. Check the delivery logs and redeliver this webhook.', 502);
	}
});

app.notFound((c) => c.text('Not found', 404));

export default app;
