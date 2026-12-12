import test from 'node:test';
import assert from 'node:assert';
import worker from '../src/index.tsx';

const get = (query = '') => worker.fetch(new Request(`https://ownergate.example/${query}`));

test('the homepage is the product page, without the post-install checklist', async () => {
	const res = await get();
	const html = await res.text();
	assert.strictEqual(res.status, 200);
	assert.strictEqual(res.headers.get('content-type'), 'text/html; charset=UTF-8');
	assert.strictEqual(res.headers.get('content-security-policy'), "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
	const head = await worker.fetch(new Request('https://ownergate.example/', { method: 'HEAD' }));
	assert.strictEqual(head.status, 200);
	assert.strictEqual(await head.text(), '');
	assert.match(html, /^<!doctype html>/);
	assert.match(html, /class="button"/);
	assert.match(html, /Your code\. Your owners\. Your approval rules\./);
	assert.match(html, /If you&#39;re the author and a code owner, you already count/);
	assert.doesNotMatch(html, /Finish setting up your repositories/);
	assert.doesNotMatch(html, /<template/);
});

test('GitHub\'s install redirect adds the setup checklist', async () => {
	const html = await (await get('?setup_action=install&installation_id=4821')).text();
	assert.match(html, /id="installed-title"/);
	assert.match(html, /Finish setting up your repositories/);
	assert.match(html, /TerastarLabs Ownergate/);
	assert.doesNotMatch(html, /<template/);
});

test('a non-numeric installation id does not show the checklist', async () => {
	const html = await (await get('?setup_action=install&installation_id=4821abc')).text();
	assert.doesNotMatch(html, /Finish setting up your repositories/);
});
