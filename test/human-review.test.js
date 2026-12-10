import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewCommand, labelNeedsHuman } from '../src/human-review.js';

test('commands must occupy the entire comment; changes requested needs a reason', () => {
	assert.deepEqual(reviewCommand(' /approved\n'), { state: 'APPROVED' });
	assert.deepEqual(reviewCommand('/request-changes Fix tests\nand docs'), { state: 'CHANGES_REQUESTED', reason: 'Fix tests\nand docs' });
	for (const body of ['/request-changes', '/request-changes   ', '> /approved', '```\n/approved\n```', '/approved extra', 'Please /approved', '/approved\nsome text']) {
		assert.equal(reviewCommand(body), null);
	}
});

test('first use provisions the repository label without configuration', async () => {
	const calls = [];
	await labelNeedsHuman(async (method, path, body) => {
		calls.push({ method, path, body });
		if (method === 'GET') throw Object.assign(new Error('Not found'), { status: 404 });
	}, 'someone/their-repo', { number: 12, labels: [] });
	assert.deepEqual(calls.map((c) => [c.method, c.path]), [
		['GET', '/repos/someone/their-repo/labels/needs-human'],
		['POST', '/repos/someone/their-repo/labels'],
		['POST', '/repos/someone/their-repo/issues/12/labels']
	]);
	assert.deepEqual(calls.at(-1).body, { labels: ['needs-human'] });
});
