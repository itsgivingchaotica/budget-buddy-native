# Budget Buddy: Your privacy

Last updated: 13 December 2026. This is the same text as the privacy note in the app (Account → Your privacy, or the link on the sign-in screen).

## What we store

Your name and email; your accounts and the transactions from the files you import (the files themselves are read, then discarded); your budgets, bills and goals; and your answers to the setup questions.

Coach chats aren't saved: they disappear when you close the app.

## How it's protected

Everything travels over HTTPS and is stored encrypted on Amazon Web Services in the US. We back it up every night; each backup is encrypted and kept for up to 37 days. Only the app's owner can reach the servers.

No ads, no analytics, and your data is never sold.

## Who sees what

- **Amazon Web Services** hosts the app and its backups.
- **Kinde** handles sign-in. It sees your name and email, not your transactions.
- **Anthropic (Claude), sorting transactions:** when our own rules can't tell which category a transaction belongs to, its description, amount and account type are sent to Claude.
- **Anthropic (Claude), the coach:** your questions are sent to Claude, together with the figures the coach looks up for you. Those figures can include category, bill and goal names.

When Claude suggests setup questions or drafts your plan, it sees your setup choices and category names only, never amounts, merchant names or descriptions.

Anthropic deletes this data within 30 days and doesn't use it to train its models. It keeps data flagged for misuse for longer, as its policy says.

## Export or delete your data

Email privacy@siobhan-ebert.dev (forwarded by Cloudflare). We'll send you a copy of all your data, or delete it all. Deleted data stays in backups until they expire, for up to 37 days.
