import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewCommand, labelOwnergate, syncReviewLabels } from '../src/human-review.js';

test('commands must occupy the leading paragraph; changes requested needs a reason', () => {
	assert.deepEqual(reviewCommand(' /approved\n'), { state: 'APPROVED' });
	assert.deepEqual(reviewCommand('/request-changes Fix tests\nand docs'), { state: 'CHANGES_REQUESTED', reason: 'Fix tests\nand docs' });
	for (const body of ['/request-changes', '/request-changes   ', '> /approve', '> /approved', '```\n/approved\n```', '/approve extra', '/approved extra', 'Please /approved', '/approved\nsome text']) {
		assert.equal(reviewCommand(body), null);
	}
});

test('commands allow blank-line-separated integration attribution', () => {
	for (const newline of ['\n', '\r\n']) {
		const footer = `${newline}${newline}<sub>Commented in [CodeRabbit Change Stack](https://app.coderabbit.ai/change-stack/example)</sub>`;
		assert.deepEqual(reviewCommand(`/needs-human${footer}`), { state: 'NEEDS_HUMAN' });
		assert.deepEqual(reviewCommand(`/approved${footer}`), { state: 'APPROVED' });
		assert.deepEqual(reviewCommand(`/request-changes Fix tests${footer}`), { state: 'CHANGES_REQUESTED', reason: 'Fix tests' });
		assert.equal(reviewCommand(`Some explanation${newline}${newline}/approved`), null);
	}
});

test('first use provisions the repository label without configuration', async () => {
	const calls = [];
	await labelOwnergate(async (method, path, body) => {
		calls.push({ method, path, body });
		if (method === 'GET') throw Object.assign(new Error('Not found'), { status: 404 });
	}, 'someone/their-repo', { number: 12, labels: [] });
	assert.deepEqual(calls.map((c) => [c.method, c.path]), [
		['GET', '/repos/someone/their-repo/labels/ownergate'],
		['POST', '/repos/someone/their-repo/labels'],
		['POST', '/repos/someone/their-repo/issues/12/labels']
	]);
	assert.deepEqual(calls.at(-1).body, { labels: ['ownergate'] });
});

test('an already removed needs-human label is harmless on repeated approval deliveries', async () => {
	await syncReviewLabels(async () => { throw Object.assign(new Error('gone'), {status: 404}); },
		'o/r', {number: 7, labels: [{name: 'needs-human'}]}, null);
});

test('approval removal errors propagate so the webhook can be retried', async () => {
	await assert.rejects(() => syncReviewLabels(async () => { throw Object.assign(new Error('denied'), {status: 403}); },
		'o/r', {number: 7, labels: [{name: 'needs-human'}]}, null), /denied/);
});
