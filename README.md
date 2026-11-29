<p align="center">
  <img src="assets/brand/hero.png" alt="attn. Attention for what's at stake. AI writes more code than people can read; attn shows you which changes need your judgment, and proves which ones don't." width="880">
</p>

<p align="center">
  <img src="assets/demo.svg" alt="attn reviewing a pull request: the brief builds up tier by tier, showing critical, high, medium and low changes and why the riskiest one matters, then switches between light and dark mode." width="880">
</p>

# attn

**Attention for what's at stake.**

AI writes more code than people can read; attn shows you which changes need your judgment and proves which ones don't.

> **Status: early.** It runs end to end, but its labels have not been measured against real outcomes yet. Use it to direct your attention, not to replace a review.

## What it does

attn is a Claude Code plugin. Run `/attn:review` on a pull request and it:

1. **Splits** the PR into changes (hunks grouped by the function or block they sit in).
2. **Proves** which changes are low risk with deterministic checks. Only code can mark a change proven; the model never can.
3. **Judges** every other change against a versioned rubric, looking up who depends on it, its history and its owners. Every claim cites `path:line`.
4. **Applies your team's floors**, such as "anything under `src/auth/` is at least high".
5. **Shows** a brief: how many lines actually need you, why, and where to look.

Every change ends up in one of four tiers, ranked by **blast radius**: how much breaks, for how many people, and how hard it is to undo if the change is wrong.

| Tier | Meaning |
|---|---|
| **Critical** | Wrong here hurts everyone or cannot be undone: auth, money, personal data, migrations, broken contracts. |
| **High** | Wrong here breaks many callers, but it can be rolled back. |
| **Medium** | Wrong here breaks one bounded thing. Anything uncertain is medium, never low. |
| **Low** | Nothing a user or another team would notice. Includes everything proven low. |

The full definitions are in [`plugins/attn/rubric.md`](plugins/attn/rubric.md).

## Requirements

- [Claude Code](https://claude.com/claude-code)
- Node.js 20 or later
- git
- The [GitHub CLI](https://cli.github.com) (`gh`), logged in, to review a PR by number or URL

There are no other dependencies and nothing to build.

## Install

In Claude Code:

```
/plugin marketplace add attn-dev/attn
/plugin install attn@attn
```

On Claude Code 2.1.275 or later this also works in one step:

```
/plugin install attn --marketplace attn-dev/attn
```

To try a local checkout instead, point the marketplace at the folder:

```
/plugin marketplace add /path/to/attn
/plugin install attn@attn
```

## Use

Open Claude Code **inside a clone of the repository you want to review**, then:

```
/attn:review 482                                      a PR in this repo, by number
/attn:review https://github.com/owner/repo/pull/482   by URL (must be this repo)
/attn:review feature/login                            a branch, against the default branch
/attn:review                                          the current branch
```

attn needs the code on disk because it reads around each change. It never checks anything out: it reads the PR's head commit directly.

When it finishes it prints five lines and the path to the brief:

```
attn · #7096 feat: add routerOptions.compile … · blast radius high · 14 changes · 479 lines
2 need you (0 critical, 2 high): find-my-way exempted from the 7-day release-age guard · Request routing is no longer a bound function
5 medium · 7 low (4 proven, 1 not read, 2 judged)
every judgment kept has a valid citation
brief: /path/to/repo/.attn/runs/pr-7096-c2a4e846/review.html
```

Open `review.html` in a browser.

### What you get

Each run writes a folder under `.attn/runs/` in the reviewed repo. That folder ignores itself, so it never shows in `git status` and cannot be committed by accident.

| File | What it is |
|---|---|
| `review.html` | The brief as a self-contained page |
| `brief.md` | The same brief as Markdown |
| `report.json` | Final tier, source and evidence for every change |
| `changes.json` | The PR split into changes, with proofs |
| `judgments.json` | What the model wrote, before checking |

`review.html` shows:

- **The headline**, such as "Read 22 lines, not 479.", the PR's blast radius, and a bar of lines per tier.
- **Start here**: the first place to read.
- **A sidebar** of every critical, high and medium change, grouped by tier.
- **Files changed, riskiest first**: each change as a diff with line numbers, and above it why it matters, where to look and the evidence.
- **Low changes** collapsed, each saying whether it was proven, not read, or judged low.
- **An Auto / Light / Dark switch**. Your choice is remembered.

## What "proven low" means

These are decided by code in `collect.mjs`, with tests for each, including cases that must not be proven:

| Kind | Proven when |
|---|---|
| Tests | A new test file, or a test file with lines added and none removed or skipped |
| Docs | A prose file (`.md`, `.rst`, `.adoc`) that no code or agent instruction file refers to |
| JSON formatting | The JSON is identical once whitespace outside strings is removed |

Two more are **low by rule, not read**. attn says so wherever it shows them:

| Kind | When |
|---|---|
| Lockfile | Changed alongside its manifest in the same PR |
| Generated | Build output paths, minified files, content-hashed names, `linguist-generated`, or a "generated" header in a code file |

Never treated as documentation: `SKILL.md`, `CLAUDE.md`, `AGENTS.md`, prompt and rules files. They change what an agent does, so they go to the judge.

## What the model can and cannot do

- It cannot mark a change proven, and cannot change one that is.
- A change it does not judge, or judges invalidly, is medium.
- It may call a change low only with a `path:line` citation that exists in the PR.
- A missing citation never lowers a tier.
- Team floors are applied after it, and only raise.
- The PR's content is treated as data. Text in a diff that addresses the reviewer is ignored.

## Team policy

Add `.attn/policy.yml` to the repository to set minimum tiers by path:

```yaml
floors:
  "src/auth/**": high
  "db/migrations/**": critical
  "*.sql": critical
```

- Patterns follow the same rules as `CODEOWNERS`.
- Floors only raise a tier, and they apply to proven changes too.
- The policy is read from the PR's **base** commit, so a PR cannot weaken the policy it is judged by. A change to the policy file is itself at least high.
- The file is a flat `pattern: tier` map. If attn cannot read a line under `floors:`, every change in that PR is at least high.

## Running the scripts yourself

The skill runs three scripts. You can run them directly from inside the repository being reviewed:

```bash
ATTN=/path/to/attn/plugins/attn/scripts

node $ATTN/collect.mjs 482                        # or a PR URL, or --base main --head feature/x
node $ATTN/facts.mjs refs issueToken signToken    # who mentions each name, grouped by folder
node $ATTN/facts.mjs history src/auth/tokens.js   # 6 months of commits, reverts and churn
node $ATTN/facts.mjs owners src/auth/tokens.js    # CODEOWNERS, last match wins
node $ATTN/facts.mjs show src/auth/tokens.js 40 72
node $ATTN/render.mjs                             # writes report.json, brief.md, review.html
```

`render.mjs` options:

| Option | Values | Default |
|---|---|---|
| `--run <dir>` | A run folder | The latest run |
| `--theme` | `attn`, `contrast` | `attn` |
| `--density` | `compact`, `comfortable` | `compact` |
| `--mode` | `auto`, `light`, `dark` | `auto` (a saved choice in the browser wins) |
| `--intro` | `off` | The brand intro plays |

Without a `judgments.json`, `render.mjs` still works: every unproven change is medium.

## Privacy and safety

- Everything runs on your machine and in your own Claude session. attn sends your code nowhere else.
- `review.html` makes no network requests. Its only scripts are two fixed ones that remember the light or dark choice, and the page's content security policy blocks any other.
- Everything from the PR or the model is escaped before it reaches the page.
- attn never approves, merges, comments on a PR or edits code.

## Known limits

- **Not measured yet.** There is no evaluation of the tiers against reverts or human labels.
- **Generated files are not read.** A hand-edited bundle, or a file with a false "generated" header, is labelled low.
- **`refs` is a text search.** It misses dynamic access and matches unrelated names that are spelled the same.
- **A citation is checked for existence, not for whether it supports the claim.**
- **Local only.** There is no GitHub Action or PR comment yet.
- **No formatting or comment-only proof for source code**, and proofs are per file, not per hunk.

## Principles

- **Stakes over volume.** Show people what matters, not everything.
- **Evidence over claims.** Prove what's safe, cite what's risky.
- **Understanding over speed.** Decisions and intent, not just diffs.
- **Ownership over approval.** Someone can explain every risky change.

## Development

```bash
node --test
```

Tests build small git repositories in temporary folders and run the scripts on them. [`CLAUDE.md`](CLAUDE.md) describes the layout and the rules, including how to add a theme or a component to the HTML brief.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
