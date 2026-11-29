<p align="center">
  <img src="assets/brand/hero.png" alt="attn. Attention for what's at stake. AI writes more code than people can read; attn shows you which changes need your judgment, and proves which ones don't." width="880">
</p>

# attn

**Attention for what's at stake.**

AI writes more code than people can read; attn shows you which changes need your judgment and proves which ones don't.

> Status: early. Nothing here is ready to rely on yet.

## Principles

- **Stakes over volume.** Show people what matters, not everything.
- **Evidence over claims.** Prove what's safe, cite what's risky.
- **Understanding over speed.** Decisions and intent, not just diffs.
- **Ownership over approval.** Someone can explain every risky change.

## What it does

attn starts with code review:

1. **Split** a pull request into changes.
2. **Prove** which changes are safe with deterministic checks. Only a proof can say "safe".
3. **Judge** the rest against a versioned risk rubric, citing `path:line` for every claim.
4. **Show** a decision brief for the changes that need a human: what changed in behaviour, why it's risky, where to look, and the evidence.

## Requirements

Node 20+, git, and the GitHub CLI (`gh`). No other runtime dependencies.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
