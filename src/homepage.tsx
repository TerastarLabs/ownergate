import { raw } from 'hono/html';

const install = 'https://github.com/apps/terastarlabs-ownergate/installations/new';
const icon = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#99caff"/><g stroke="#10292e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M18 6 28 10v7q0 8-10 13Q8 25 8 17v-7Z"/><path d="m13 18 3 3 7-7"/></g></svg>`,
);

const css = `
:root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#142c31;background:#fafbf6;line-height:1.55;--ink:#12263b;--accent:#99caff}
*{box-sizing:border-box}
body,h1,h2,h3,p,pre{margin:0}
a{color:inherit;text-underline-offset:5px}
a:hover{opacity:.8}
.wrap{width:min(1120px,89%);margin:auto}
header{background:var(--ink);color:white}
nav,.brand,.row,footer,.actions{display:flex;align-items:center;gap:22px}
.family{display:flex;align-items:center;gap:22px;flex-wrap:wrap}.family a{font-size:14px;color:#c5d8d8}.family a[aria-current]{color:var(--accent)}.family a:hover{text-decoration:underline}.family a:first-child{margin-right:auto}.family a:not(:first-child):before{content:"";display:inline-block;border-radius:50%;background:var(--dot);width:8px;height:8px;margin-right:6px}.family a:nth-child(2){--dot:#b4f799}.family a:nth-child(3){--dot:#99caff}.family a:nth-child(4){--dot:#d1b8ff}
@media(max-width:960px){nav{flex-wrap:wrap}.family{order:3;width:100%;justify-content:space-between;gap:12px}.family a:first-child{margin:0}.family a{font-size:13px}}
@media(max-width:480px){.family a:first-child{width:100%}footer{flex-wrap:wrap}footer .button{max-width:100%}.family{gap:10px}.row a{font-size:13px}nav{gap:14px}}
nav,footer{justify-content:space-between;padding:24px 0}
nav{border-bottom:1px solid #ffffff25}
nav a,footer a{font-weight:600;font-size:15px;text-decoration:none}
.brand img{border-radius:25%;box-shadow:-3px 3px #b4f799}
.brand{gap:10px;font-size:23px;letter-spacing:-1px;font-weight:750}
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
.card:before,.card:after{content:"";position:absolute;inset:0;border-radius:inherit;background:#b4f799;transform:rotate(-6deg);z-index:-2}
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
main .split>*{min-width:0}aside{background:#e1f7da;color:var(--ink);padding:32px 0}
aside li{margin:10px 0}aside h2{font-size:27px;margin-bottom:12px}
footer{flex-wrap:wrap}
@media(max-width:850px){.hero,.split,.steps{grid-template-columns:1fr;gap:36px}.hero,section,.split{padding:48px 0}.stage{max-width:520px;width:100%;margin:auto}.card{padding:20px}.row,.actions{gap:14px;flex-wrap:wrap}.actions{font-size:15px}.row a:first-child{display:none}.brand{font-size:20px}nav{padding:18px 0}pre{min-width:0;font-size:13px}.steps{margin-top:28px}.number{margin-bottom:10px}}
`;

export function justInstalled(url: URL) {
  return (
    url.searchParams.get('setup_action') === 'install' &&
    /^\d+$/.test(url.searchParams.get('installation_id') || '')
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
          <meta
            name="description"
            content="Require approval from the code owners. Own the files you changed? You already count. Ownergate follows your CODEOWNERS file without an admin bypass."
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
                <div class="family">
                  <a href="https://terastar.net/">Terastar Labs ↗</a>
                  <a href="https://labelgate.terastar.net/">Labelgate</a>
                  <a href="https://ownergate.terastar.net/" aria-current="page">Ownergate</a>
                  <a href="https://linegate.terastar.net/">Linegate</a>
                </div>
                <div class="row">
                  <a href="#setup">Setup</a>
                  <a href="#config">CODEOWNERS</a>
                </div>
              </nav>
              <div class="hero">
                <div>
                  <div class="kicker">Code owners · TerastarLabs</div>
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
            <section class="split" id="status-help">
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
                  <code>/request-changes reason</code> to block. Ownergate keeps <code>ownergate</code> as the opt-in marker and uses <code>needs-human</code> only while approval is outstanding. Approval removes <code>needs-human</code>; withdrawing it restores the label. Approvals persist across pushes.
                </p>
                <a href="https://github.com/TerastarLabs/ownergate#troubleshooting">Status help ↗</a>
              </div>
            </section>
          </main>
          <div class="wrap">
            <footer>
              <strong>TerastarLabs / Ownergate</strong>
              <a href="https://github.com/TerastarLabs/ownergate">Source {'&'} docs</a>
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
