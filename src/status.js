// Only these fixed descriptions and help topics may leave the Worker. GitHub response bodies,
// URLs (which can include team names and refs), and exception text stay in the logs.
import { GitHubError } from './github.js';

const applyLabel = /\/issues\/\d+\/labels$/;
const operations = [
	[/^\/issues\/\d+\/labels\/needs-human$/i, 'remove needs-human'],
	[/^\/issues\/\d+\/labels\/needs-changes$/i, 'remove needs-changes'],
	[/^\/labels\/(ownergate|needs-human|needs-changes)$/, 'look up a review label'],
	[/\/reviews$/, 'read PR reviews'],
	[/\/comments$/, 'read PR comments'],
	[/\/files$/, 'list changed files'],
	[/\/commits$/, 'read PR commits'],
	[/^\/contents\//, 'read CODEOWNERS'],
	[/\/members$/, 'read team members'],
	[/\/permission$/, 'check collaborator access'],
	[/^\/statuses\//, 'publish the commit status'],
	[/\/pulls$/, 'list open pull requests'],
	[/\/pulls\/\d+$/, 'read the pull request'],
	[/\/access_tokens$/, 'authenticate the app']
];

export function errorStatus(error, ref) {
	const result = (topic, message) => ({
		state: 'error',
		description: `${message} Ref ${ref}`,
		target_url: `https://ownergate.terastar.net/status/${topic}`
	});
	if (!(error instanceof GitHubError)) {
		return result('evaluation', 'Ownergate could not finish checking approvals. See Details for retry and support.');
	}
	const { status, path, rateLimited } = error;
	// Only publish known review label names, never arbitrary request data.
	const label = ['ownergate', 'needs-human', 'needs-changes'].includes(error.label) ? error.label : 'a review label';
	const operation = applyLabel.test(path) ? `add ${label}` : path === '/labels' ? `create ${label}` :
		operations.find(([pattern]) => pattern.test(path))?.[1] ?? 'check approvals';
	const failure = `${status ? 'GitHub ' + status : 'Connection error'} · Could not ${operation}.`;
	if (rateLimited) return result('rate-limit', `${failure} Rate limit reached. Wait before retrying.`);
	if (status === 403 && applyLabel.test(path)) {
		return result('label-access', `${failure} Ask a maintainer to add it manually and check Pull requests write access.`);
	}
	if ([401, 403, 404].includes(status)) {
		return result('access', `${failure} Ask an admin to check app access.`);
	}
	if (!status || status >= 500 || status === 408) {
		return result('retry', `${failure} Retry later. See Details for steps.`);
	}
	return result('evaluation', `${failure} See Details for retry and support.`);
}
