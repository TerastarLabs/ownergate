import { raw } from 'hono/html';

const css = `
    :root { color-scheme: dark; font-family: system-ui, sans-serif; color: #edf2fb; background: #101722; }
    * { box-sizing: border-box; }
    body { margin: 0; line-height: 1.65; }
    main { max-width: 900px; margin: auto; padding: 48px 24px 64px; }
    header { display: flex; justify-content: space-between; gap: 24px; align-items: center; margin-bottom: 72px; }
    a { color: #a5c7ff; text-underline-offset: 4px; }
    .brand { font-weight: 700; color: #edf2fb; text-decoration: none; }
    .eyebrow { color: #9cb0cf; font-size: 1rem; margin-bottom: 16px; }
    h1 { font-size: clamp(2.3rem, 6vw, 4rem); line-height: 1.12; letter-spacing: -.04em; max-width: 780px; margin: 0 0 24px; }
    .intro { font-size: 1.2rem; color: #bfccdf; max-width: 660px; }
    .actions { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin: 32px 0 60px; }
    .button { background: #a5c7ff; color: #101722; border-radius: 8px; padding: 12px 20px; text-decoration: none; font-weight: 700; }
    .installed { border: 1px solid #557caf; border-radius: 12px; background: #17273b; padding: 24px; margin-bottom: 48px; }
    .installed p:last-child { margin-bottom: 0; }
    section { border-top: 1px solid #334055; padding-top: 24px; margin-top: 32px; }
    h2 { font-size: 1.4rem; margin: 0 0 16px; }
    li { margin-bottom: 10px; }
    code { background: #202d40; border-radius: 4px; padding: 2px 5px; font-size: .95em; overflow-wrap: anywhere; }
    p, li { color: #bfccdf; }
    footer { margin-top: 48px; color: #9cb0cf; }
    a:focus-visible { outline: 3px solid #fff; outline-offset: 5px; }
    @media (max-width: 540px) { header { margin-bottom: 48px; align-items: start; } main { padding-top: 28px; } }
`;

/** GitHub redirects here with these params after the app is installed. */
export function justInstalled(url: URL) {
	return url.searchParams.get('setup_action') === 'install'
		&& /^\d+$/.test(url.searchParams.get('installation_id') || '');
}

export function Homepage({ installed }: { installed: boolean }) {
	return (
		<>
			{raw('<!doctype html>')}
			<html lang="en">
				<head>
					<meta charset="utf-8" />
					<meta name="viewport" content="width=device-width, initial-scale=1" />
					<title>Ownergate — Your code. Your owners. Your approval rules.</title>
					<meta name="description" content="Require approval from the code owners. Own the files you changed? You already count. Ownergate follows your CODEOWNERS file without an admin bypass." />
					<style>{css}</style>
				</head>
				<body>
					<main>
						<header>
							<a class="brand" href="/">TerastarLabs Ownergate</a>
							<a href="https://github.com/TerastarLabs/ownergate">Source {'&'} docs</a>
						</header>
						{installed && (
							<aside class="installed" aria-labelledby="installed-title">
								<h2 id="installed-title">Ownergate installed. Finish setting up your repositories.</h2>
								<p>Installation gives the app access. Complete these steps for each repository you want to protect:</p>
								<ol>
									<li>Add or confirm a CODEOWNERS file on the default branch.</li>
									<li>In your ruleset or branch protection, require <code>Code owner approval</code> and select <strong>TerastarLabs Ownergate</strong> as its source. Turn off <strong>Require review from Code Owners</strong> and set required review approvals to 0 if Ownergate should be the only review gate.</li>
									<li>Open a pull request, or close and reopen an existing one, to trigger the first status. Find it in the checks summary on the Conversation tab.</li>
								</ol>
								<p>Installation does not configure repository rules automatically. <a href="https://github.com/TerastarLabs/ownergate#add-a-repo">Read the setup guide</a> for details.</p>
							</aside>
						)}
						<div class="eyebrow">A GitHub App for CODEOWNERS</div>
						<h1>Your code. Your owners. Your approval rules.</h1>
						<p class="intro">Require approval from the people who own the code. If you're the author and a code owner, you already count. No admin bypass needed.</p>
						<div class="actions">
							<a class="button" href="https://github.com/apps/terastarlabs-ownergate/installations/new">Install on GitHub</a>
							<a href="https://github.com/TerastarLabs/ownergate#add-a-repo">Read the setup guide</a>
						</div>
						<section>
							<h2>Just the code owners? You can do that.</h2>
							<p>GitHub won't let you approve your own PR. When you're the only code owner, that can mean an admin merge. Ownergate counts your ownership, requires approval for files owned by others, and lets your other required checks do their job.</p>
						</section>
						<section>
							<h2>Want an explicit human review?</h2>
							<p>Opt a PR in with a <code>/needs-human</code> comment or a <code>needs-human</code> label. Add <code>#: require human</code> before a CODEOWNERS rule to automatically label PRs touching those files. Owners can comment <code>/approved</code> on their own PRs, or <code>/request-changes reason</code> to block. Approvals stay valid across pushes. No database or repository configuration needed beyond CODEOWNERS.</p>
						</section>
						<footer>Uses your existing CODEOWNERS file. No workflows or secrets to add. <a id="status-help" href="https://github.com/TerastarLabs/ownergate#troubleshooting">Status help</a> · <a href="https://github.com/TerastarLabs/ownergate">Open source</a></footer>
					</main>
				</body>
			</html>
		</>
	);
}
