import { raw } from 'hono/html';

const install = 'https://github.com/apps/terastarlabs-ownergate/installations/new';
const icon = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#92bdff"/><g stroke="#10292e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M18 6 28 10v7q0 8-10 13Q8 25 8 17v-7Z"/><path d="m13 18 3 3 7-7"/></g></svg>`,
);

const star = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="sky">
      <stop stop-color="#26efff"/>
      <stop offset=".5" stop-color="#6585a5"/>
      <stop offset="1" stop-color="#c259ff"/>
    </linearGradient>
    <linearGradient id="light" x2="0" y2="1">
      <stop stop-color="white"/>
      <stop offset=".45" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <path id="star" fill-rule="evenodd" d="M50 2 62 36H99L69 58 81 94 50 72 19 94 31 58 1 36H38ZM50 23 43 44H24L40 56 34 75 50 63 66 75 60 56 76 44H57Z"/>
  </defs>
  <use href="#star" fill="url(#sky)"/>
  <use href="#star" fill="url(#light)"/>
</svg>`,
);

const css = `
:root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#142c31;background:#fafbf6;line-height:1.55;--ink:#12263b;--vigil:#d2ef8f;--labelgate:#75edbd;--ownergate:#92bdff;--linegate:#c8afff;--accent:var(--ownergate);--offset:var(--labelgate)}
*{box-sizing:border-box}
body,h1,h2,h3,p,pre{margin:0}
a{color:inherit;text-underline-offset:5px}
a:hover{opacity:.8}
.wrap{width:min(1120px,89%);margin:auto}
header{background:var(--ink);color:white}
nav,.row,footer,.actions{display:flex;align-items:center;gap:22px}
.family{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.family a{gap:6px;font-size:14px;color:#c5d8d8}
.family .publisher{color:#f6fbff;font-weight:700;white-space:nowrap}
.publisher svg{width:1em;height:1em}
.family .vigil{--dot:var(--vigil)}.family .labelgate{--dot:var(--labelgate)}
.family .ownergate{--dot:var(--ownergate)}.family .linegate{--dot:var(--linegate)}
.family a:not(.publisher):before{content:"";border-radius:50%;background:var(--dot);width:8px;height:8px}
.family a[aria-current]{color:var(--dot);text-decoration:underline}
@media(width > 1150px){
  nav{display:grid;grid-template-columns:1fr auto 1fr;justify-items:start}
  nav>:last-child{justify-self:end}
}
@media(max-width:1150px){
  nav{flex-wrap:wrap;row-gap:10px}
  .family{order:3;width:100%;justify-content:space-between;gap:4px 10px}
}
@media(max-width:650px){
  .family .publisher{width:100%}
  .family a,.row a{font-size:13px}
  nav{column-gap:10px}
  footer{flex-wrap:wrap}
}
@media(max-width:390px){
  .family a{font-size:12px;gap:4px;letter-spacing:-.02em}
  .family{column-gap:4px}
  .family a:not(.publisher):before{width:6px;height:6px}
}
nav,footer{justify-content:space-between;padding:24px 0}
nav{line-height:1.5;border-bottom:1px solid #ffffff25}
nav a{display:inline-flex;align-items:center;min-height:34px;font-size:.94rem}
nav a:hover{opacity:1;text-decoration:underline}
nav a:focus-visible{outline-color:var(--accent)}
nav a,footer a{font-weight:600;text-decoration:none}
footer a{font-size:15px}
.brand img{border-radius:25%;box-shadow:-3px 3px var(--offset)}
.brand{gap:10px;font-size:23px;letter-spacing:-.045em;line-height:1.14;font-weight:750}
.hero,.split{display:grid;grid-template-columns:1.12fr 1fr;gap:7%;align-items:center;padding:86px 0 100px}
h1,h2,h3{line-height:1.08;letter-spacing:-.045em;text-wrap:balance}
h1{font-size:clamp(42px,5vw,68px)}
h2{font-size:clamp(34px,4vw,52px)}
h3{font-size:22px;margin-bottom:10px}
.intro{font-size:19px;color:#c5d8d8;margin:24px 0 32px;max-width:490px}
.button{background:var(--accent);color:var(--ink);border-radius:9px;padding:14px 20px;font-weight:750;text-decoration:none;display:inline-block}
.kicker,small,pre,code,.number{font-family:ui-monospace,monospace}
.kicker{font-size:13px;letter-spacing:.11em;font-weight:bold;text-transform:uppercase;color:#23588a;margin-bottom:18px}
header .kicker{color:var(--accent)}
.stage{position:relative;isolation:isolate;padding:34px 12px;background:radial-gradient(#507074 1px,transparent 1px) center/17px 17px}
.card{color:var(--ink);position:relative;background:#fff;border-radius:17px;padding:28px;box-shadow:0 12px 35px #0003}
.card:before,.card:after{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--offset);transform:rotate(-6deg);z-index:-2}
.card:after{background:var(--accent);transform:rotate(4deg);z-index:-1}
small,.number{color:#55656b;font-size:14px}
.card h3{margin:14px 0 22px;font-size:24px}
fieldset{margin:0;border:0;padding:0;min-width:0}
legend{font-size:14px;margin-bottom:10px;padding:0}
.pill{position:relative;display:inline-flex;align-items:center;gap:8px;background:#f1f4f5;border:1px dashed #9aacb0;color:#3e535a;border-radius:25px;padding:5px 11px;font-size:14px;font-weight:650;cursor:pointer;margin:0 6px 8px 0}
.pill input{position:absolute;opacity:0;width:100%;height:100%;inset:0;margin:0;cursor:pointer}
.pill:after{content:"+"}
.pill:has(:checked){background:#ffeadb;color:#903404;border:1px solid #f1b595}
.pill:has(:checked):after{content:"×"}
.pill:has(:focus-visible),a:focus-visible{outline:3px solid #579af2;outline-offset:4px}
.result{display:flex;align-items:center;gap:12px;margin-top:18px;border-top:1px solid #e0e7e8;padding-top:20px}
.result span{font-size:14px;display:block;color:#56686b}
.result:before{content:"✓";background:#168154;color:white;font-weight:bold;border-radius:50%;width:24px;text-align:center;flex:none}
fieldset:has(input:checked) + .result:before{content:"×";background:#c3322a}
.result .blocked,fieldset:has(input:checked) + .result .clear{display:none}
fieldset:has(input:checked) + .result .blocked{display:block}
section{padding:72px 0;border-bottom:1px solid #d6dfdb}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:5%;margin-top:40px}
.number{display:inline-block;color:#234f75;background:#dbeeff;border-radius:7px;padding:5px 10px;margin-bottom:18px}
main p,li{color:#435b60}
code{font-size:.92em;overflow-wrap:anywhere}
.split{padding:72px 0;align-items:start}
.split p{margin:20px 0}
pre{background:var(--ink);color:#ceefde;padding:24px;border-radius:14px;overflow:auto;font-size:15px}
main .split>*{min-width:0}aside{background:#deeeff;color:var(--ink);padding:32px 0}
aside li{margin:10px 0}aside h2{font-size:27px;margin-bottom:12px}
footer{flex-wrap:wrap}
.help{max-width:760px;padding:clamp(32px,6vw,72px) 0}
.help h1{font-size:clamp(34px,5vw,52px);overflow-wrap:anywhere}
.help h2{font-size:24px;margin-bottom:10px}
.help p{font-size:17px}
.help .summary{font-size:19px;margin-top:16px}
.help section{padding:28px 0}
.help .next{margin-top:32px;padding:24px;background:#deeeff;border-radius:14px;border:0}
.help .support{margin-top:24px;font-size:15px}
@media(max-width:850px){.hero,.split,.steps{grid-template-columns:1fr;gap:36px}.hero,section,.split{padding:48px 0}.stage{max-width:520px;width:100%;margin:auto}.card{padding:20px}.row,.actions{gap:14px;flex-wrap:wrap}.actions{font-size:15px}.row a:first-child{display:none}.brand{font-size:20px}nav{padding:18px 0}pre{min-width:0;font-size:13px}.steps{margin-top:28px}.number{margin-bottom:10px}}
`;

function Family({ help = false }: { help?: boolean }) {
  return (
    <div class="family">
      <a class="publisher" href="https://terastar.net/">
        <img src={star} width="24" height="24" alt="" />Terastar Labs
        <svg aria-hidden="true" viewBox="0 0 14 14" fill="none" stroke="currentColor">
          <path d="M1 13 13 1M9 1.25 13 1l-.25 4" />
        </svg>
      </a>
      <a class="vigil" href="https://focusvigil.com/">Vigil</a>
      <a class="labelgate" href="https://labelgate.terastar.net/">Labelgate</a>
      <a class="ownergate" href="https://ownergate.terastar.net/" aria-current={help ? "true" : "page"}>Ownergate</a>
      <a class="linegate" href="https://linegate.terastar.net/">Linegate</a>
    </div>
  );
}

export function justInstalled(url: URL) {
  return (
    url.searchParams.get('setup_action') === 'install' &&
    /^\d+$/.test(url.searchParams.get('installation_id') || '')
  );
}

/** What a link to the page shows when someone shares it. The image is public/social.png. */
function Preview({ title, description, url }: { title: string; description: string; url?: string }) {
  return (
    <>
      <meta name="description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Ownergate by Terastar Labs" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {url && <meta property="og:url" content={url} />}
      <meta property="og:image" content="https://ownergate.terastar.net/social.png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="Ownergate: a pull request waiting for approval from @shop/api, who own the changed API files" />
      <meta name="twitter:card" content="summary_large_image" />
    </>
  );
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
          <Preview
            title="Ownergate — Your code. Your owners. Your approval rules."
            description="Require approval from the code owners. Own the files you changed? You already count. Ownergate follows your CODEOWNERS file without an admin bypass."
            url="https://ownergate.terastar.net/"
          />
          <link rel="canonical" href="https://ownergate.terastar.net/" />
          <link rel="icon" type="image/svg+xml" href={icon} />
          <style>{raw(css)}</style>
        </head>
        <body>
          {installed && (
            <aside class="installed" aria-labelledby="installed-title">
              <div class="wrap">
                <h2 id="installed-title">Ownergate installed. Finish setting up your repositories.</h2>
                <p>
                  Installation gives the app access. Complete these steps for each repository you want to
                  protect:
                </p>
                <ol>
                  <li>Add or confirm a CODEOWNERS file on the default branch.</li>
                  <li>
                    In your ruleset or branch protection, require <code>Code owner approval</code> and select{' '}
                    <strong>TerastarLabs Ownergate</strong> as its source. Turn off{' '}
                    <strong>Require review from Code Owners</strong> and set required review approvals to 0 if
                    Ownergate should be the only review gate.
                  </li>
                  <li>
                    Open a pull request, or close and reopen an existing one, to trigger the first status.
                    Find it in the checks summary on the Conversation tab.
                  </li>
                </ol>
                <p>
                  Installation does not configure repository rules automatically.{' '}
                  <a href="https://github.com/TerastarLabs/ownergate#add-a-repo">Read the setup guide</a> for
                  details.
                </p>
              </div>
            </aside>
          )}
          <header>
            <div class="wrap">
              <nav>
                <a class="brand" href="/">
                  <img src={icon} width="34" height="34" alt="" />
                  Ownergate
                </a>
                <Family />
                <div class="row">
                  <a href="#setup">Setup</a>
                  <a href="#config">CODEOWNERS</a>
                </div>
              </nav>
              <div class="hero">
                <div>
                  <div class="kicker">GitHub app · Code owners</div>
                  <h1>Your code. Your owners. Your approval rules.</h1>
                  <p class="intro">
                    If you're the author and a code owner, you already count. Ownergate checks each changed
                    file and tells you whose approval you still need.
                  </p>
                  <div class="actions">
                    <a class="button" href={install}>
                      Install on GitHub ↗
                    </a>
                    <a href="#setup">How it works</a>
                  </div>
                </div>
                <div class="stage">
                  <div class="card">
                    <small>Example pull request · #42</small>
                    <h3>Refresh checkout styles</h3>
                    <p>You own the CSS. The API team owns the checkout endpoint.</p>
                    <fieldset style="margin-top:16px">
                      <legend>Choose what your PR changes</legend>
                      <label class="pill">
                        <input type="checkbox" checked /> Include API changes
                      </label>
                    </fieldset>
                    <div class="result" role="status">
                      <div>
                        <strong>Code owner approval</strong>
                        <span class="blocked">Waiting for @shop/api</span>
                        <span class="clear">Passed · You own all changed files</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>
          <main class="wrap">
            <section id="setup">
              <div class="kicker">Setup</div>
              <h2>Start with CODEOWNERS</h2>
              <div class="steps">
                <div>
                  <span class="number">01</span>
                  <h3>Name the owners</h3>
                  <p>
                    Add <code>.github/CODEOWNERS</code> on your default branch. Without an ownership file,
                    Ownergate publishes no status.
                  </p>
                </div>
                <div>
                  <span class="number">02</span>
                  <h3>Open a pull request</h3>
                  <p>
                    Look for <b>Code owner approval</b> in the checks summary. Ownergate uses the target
                    branch’s rules to match changed files.
                  </p>
                </div>
                <div>
                  <span class="number">03</span>
                  <h3>Require the status</h3>
                  <p>
                    Select <b>TerastarLabs Ownergate</b> as the source in your branch rules. GitHub’s own
                    review requirements still apply independently.
                  </p>
                </div>
              </div>
            </section>
            <section class="split" id="config">
              <div>
                <div class="kicker">CODEOWNERS</div>
                <h2>Decide who reviews what</h2>
                <p>
                  In this example, you own the storefront. Changes under <code>/api/</code> go to the API
                  team. Infrastructure changes need two owners.
                </p>
                <p>
                  GitHub treats the extra instructions as comments. Ownergate applies each one to the next
                  rule.
                </p>
                <a href="https://github.com/TerastarLabs/ownergate#extensions">Explore the rules ↗</a>
              </div>
              <pre>
                <code>{`# .github/CODEOWNERS
*          @you
/api/      @shop/api

#: require 2
/infra/    @shop/platform`}</code>
              </pre>
            </section>
            <section class="split" id="human-review">
              <div>
                <div class="kicker">Human review</div>
                <h2>Working with an agent?</h2>
              </div>
              <div>
                <p>
                  When an agent opens a PR under your name, files you own count as approved by default. To ask
                  for an explicit review, comment <code>/needs-human</code> or add the{' '}
                  <code>ownergate</code> label.
                </p>
                <p>
                  Owners can approve their own PRs with <code>/approve</code> or <code>/approved</code>. Use{' '}
                  <code>/request-changes reason</code> to block.
                  On opted-in PRs, <code>needs-human</code> asks an owner to review.
                  A change request switches the label to <code>needs-changes</code> for the author.
                  Pushing a fix keeps the request active. Once approved, only the <code>ownergate</code> review marker remains.
                </p>
                <a href="#status-help">Status help ↓</a>
              </div>
            </section>
            <section id="status-help">
              <div class="kicker">Code owner approval</div>
              <h2>Understand your status</h2>
              <div class="steps">
                <div>
                  <h3>Expected or pending</h3>
                  <p>Check that Ownergate has repository access and the base branch has CODEOWNERS.
                    If the check stalls, <a href="/status/retry">retry the check</a>.</p>
                </div>
                <div>
                  <h3>Waiting for an owner</h3>
                  <p>Ask the named owner to review the changes. An owner can comment <code>/approved</code> after
                    review, including on their own PR. If the status asks for CODEOWNERS,{' '}
                    <a href="/status/codeowners">add one to the base branch</a>.</p>
                </div>
                <div>
                  <h3>Unable to check</h3>
                  <p>If a review label is missing after a command,{' '}
                    <a href="/status/label-access">check label permissions</a>. For other errors,{' '}
                    <a href="/status/evaluation">see recovery steps</a>.</p>
                </div>
              </div>
            </section>
          </main>
          <div class="wrap">
            <footer>
              <strong>Ownergate by Terastar Labs</strong>
              <a href="https://github.com/TerastarLabs/ownergate">Source {'&'} docs</a>
              <a href="https://terastar.net/ownergate/privacy">Privacy</a>
              <a class="button" href={install}>
                Install on GitHub ↗
              </a>
            </footer>
          </div>
        </body>
      </html>
    </>
  );
}

export const statusHelp = {
  'label-access': {
    title: 'GitHub denied label access',
    summary: <>GitHub returned 403 when Ownergate tried to add a review label to the pull request. The approval check stopped before it could report a verdict.</>,
    next: <>Ask a maintainer to add the label named in the status. Keep <code>ownergate</code> and use <code>needs-human</code> for pending approval or <code>needs-changes</code> for requested edits. Label changes trigger a new check using the existing comments and reviews. Leave your command in place.</>,
    admin: <>The app owner should request read and write access to both Pull requests and Issues. An account or organization owner must then approve the update. Open <a href="https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps">installed GitHub Apps</a> and select Configure next to Ownergate.</>,
    verify: 'Look for a new Code owner approval status. A valid change request from a code owner should now show the owner and their reason. The label alone never grants approval.'
  },
  codeowners: {
    title: 'Add a CODEOWNERS file',
    summary: <>This pull request was opted into Ownergate with a review label or a <code>/needs-human</code>, <code>/approve</code> or <code>/request-changes</code> command, but its base branch has no CODEOWNERS. Without owners, nobody can approve it.</>,
    next: <>Add <code>.github/CODEOWNERS</code> to the base branch, for example <code>* @your-login</code>. Ownergate reads the base branch, so a CODEOWNERS file added by this pull request does not count.</>,
    admin: <>If the opt-in was a mistake, remove the <code>ownergate</code> label and any pending review label, then delete the commands. The failed status stays on this commit until the next push.</>,
    verify: 'After CODEOWNERS lands on the base branch, push, comment a command or re-apply a label to trigger a new check. The status should then name the owners it is waiting for.'
  },
  access: {
    title: 'Check GitHub App access',
    summary: 'Ownergate could not access a resource needed for this check. The status names the operation and GitHub response code.',
    next: 'Ask a repository administrator to verify that the app is installed for this repository and that the resource still exists. GitHub can also return 404 for resources the app cannot see.',
    admin: 'Check pending permission updates in the installation settings. Ownergate reads contents, PRs, comments and organization members, writes commit statuses, and needs write access to manage labels.',
    verify: 'After restoring access, trigger a new check with the next push or review. The app owner can also redeliver the failed webhook.'
  },
  'rate-limit': {
    title: 'GitHub limited API requests',
    summary: 'GitHub temporarily limited how often Ownergate can call its API. Repeating commands right away can prolong the limit.',
    next: 'Wait for the limit to reset. Then a new push or review will trigger another check. Ownergate does not schedule retries.',
    admin: 'The app owner can check the GitHub rate limit and retry timing, then redeliver the failed webhook once the limit clears.',
    verify: 'Check the latest commit for a new Code owner approval result. If the limit returns, send the reference from the status to the app owner.'
  },
  retry: {
    title: 'Retry the approval check',
    summary: 'An interrupted connection or a temporary GitHub outage can prevent Ownergate from completing a check.',
    next: <>Check <a href="https://www.githubstatus.com/">GitHub Status</a>. Once service recovers, a new push or review will trigger another check. You can also ask the app owner to retry the original delivery.</>,
    admin: 'In the GitHub App settings, open Advanced, find the failed webhook under Recent Deliveries and select Redeliver. Ownergate does not schedule retries.',
    verify: 'Look for a fresh Code owner approval status on the latest commit. If it stays pending, ask the app owner to check the delivery response and Worker logs.'
  },
  evaluation: {
    title: 'Ownergate could not finish the check',
    summary: 'Ownergate stopped before it could confirm whether the required owners approved the changes.',
    next: 'Check the latest commit for a newer result. A push or review triggers another check. If the error repeats, report the reference from the status to the app owner.',
    admin: 'Find the reference in the Worker logs and inspect the failed delivery in the GitHub App settings under Advanced. After correcting the problem, redeliver that webhook.',
    verify: 'Confirm a new Code owner approval result appears. An evaluation error leaves the review decision unresolved.'
  }
};

export function StatusPage({ help }: { help: (typeof statusHelp)[keyof typeof statusHelp] }) {
  return (
    <>
      {raw('<!doctype html>')}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{help.title} · Ownergate</title>
          <Preview
            title={`${help.title} · Ownergate`}
            description="What this Code owner approval status means and how to fix it."
          />
          <link rel="icon" type="image/svg+xml" href={icon} />
          <style>{raw(css)}</style>
        </head>
        <body>
          <header>
            <nav class="wrap">
              <a class="brand" href="/"><img src={icon} width="34" height="34" alt="" />Ownergate</a>
              <Family help />
              <a href="/#status-help">All statuses</a>
            </nav>
          </header>
          <main class="wrap help">
            <div class="kicker">Code owner approval</div>
            <h1>{help.title}</h1>
            <p class="summary">{help.summary}</p>
            <section class="next">
              <h2>What to do now</h2>
              <p>{help.next}</p>
            </section>
            <section>
              <h2>For administrators</h2>
              <p>{help.admin}</p>
              <a href="https://github.com/TerastarLabs/ownergate#troubleshooting">Troubleshooting guide ↗</a>
            </section>
            <section>
              <h2>Verify the result</h2>
              <p>{help.verify}</p>
            </section>
            <p class="support">Need help? Share the status text, its Ref code and the time with the app owner.
              Keep private repository details out of public reports.</p>
          </main>
        </body>
      </html>
    </>
  );
}
