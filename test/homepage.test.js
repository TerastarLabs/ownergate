import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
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

test('existing status links reach troubleshooting, including the manual label workaround', async () => {
	const html = await (await get()).text();
	const help = html.match(/<section id="status-help">([\s\S]*?)<\/section>/)?.[1];
	assert.match(help, /Expected or pending/);
	assert.match(help, /Waiting for an owner/);
	assert.match(help, /Unable to check/);
	assert.match(help, /href="\/status\/label-access"/);
});

test('Details pages explain the specific recovery steps without reflecting input', async () => {
	for (const [topic, action] of [
		['label-access', /403.*add the label named in the status.*ownergate.*needs-human.*needs-changes.*existing comments.*Pull requests and Issues.*approve/i],
		['access', /administrator.*repository.*permission updates/i],
		['rate-limit', /wait for the limit to reset/i],
		['retry', /githubstatus\.com.*Redeliver/],
		['evaluation', /reference.*Worker logs/]
	]) {
		const res = await get(`status/${topic}?error=do-not-render`);
		assert.strictEqual(res.status, 200);
		assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
		const html = await res.text();
		assert.match(html, action);
		assert.match(html, /Verify the result/);
		assert.doesNotMatch(html, /do-not-render|<script/);
	}
	for (const topic of ['unknown', 'constructor', '__proto__']) {
		assert.strictEqual((await get(`status/${topic}`)).status, 404);
	}
});

test('the app navigation matches the Terastar Labs directory and marks Ownergate as current', async () => {
	const response = await worker.fetch(new Request('https://ownergate.example/'));
	const html = await response.text();
	const family = html.match(/<div class="family">([\s\S]*?)<\/div>/)?.[1];
	assert.ok(family);
	assert.match(family, /Terastar Labs\s*<svg\b[^>]*aria-hidden="true"[^>]*>\s*<path\b/);
	assert.deepStrictEqual([...family.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [
		'https://terastar.net/',
		'https://focusvigil.com/',
		'https://labelgate.terastar.net/',
		'https://ownergate.terastar.net/',
		'https://linegate.terastar.net/',
	]);
	assert.strictEqual(family.match(/aria-current=/g)?.length, 1);
	assert.match(family, /aria-current="page">Ownergate</);
	assert.match(html, /--ownergate:#92bdff/);
	assert.match(html, /--accent:var\(--ownergate\)/);
	assert.match(html, /fill%3D%22%2392bdff%22/);
});

test('shared links show a preview image that exists, and the footer links to the privacy policy', async () => {
	const home = await (await get()).text();
	const status = await (await get('status/retry')).text();
	for (const html of [home, status]) {
		assert.match(html, /<meta property="og:title" content="[^"]*Ownergate[^"]*"/);
		assert.match(html, /<meta property="og:description" content="[^"]+"/);
		assert.match(html, /<meta name="twitter:card" content="summary_large_image"/);
		assert.match(html, /<meta property="og:image" content="https:\/\/ownergate\.terastar\.net\/social\.png"/);
	}
	assert.match(home, /<meta property="og:url" content="https:\/\/ownergate\.terastar\.net\/"/);
	assert.match(home, /<footer>[\s\S]*href="https:\/\/terastar\.net\/ownergate\/privacy"/);
	const image = readFileSync(new URL('../public/social.png', import.meta.url));
	assert.strictEqual(image.toString('latin1', 1, 4), 'PNG');
	assert.deepStrictEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630]);
});
