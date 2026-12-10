import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewCommand } from '../src/human-review.js';

test('commands must occupy the entire comment; changes requested needs a reason', () => {
	assert.deepEqual(reviewCommand(' /approved\n'), { state: 'APPROVED' });
	assert.deepEqual(reviewCommand('/request-changes Fix tests\nand docs'), { state: 'CHANGES_REQUESTED', reason: 'Fix tests\nand docs' });
	for (const body of ['/request-changes', '/request-changes   ', '> /approved', '```\n/approved\n```', '/approved extra', 'Please /approved', '/approved\nsome text']) {
		assert.equal(reviewCommand(body), null);
	}
});
