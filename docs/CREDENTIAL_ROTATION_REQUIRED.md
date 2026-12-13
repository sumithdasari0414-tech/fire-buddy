# Credential rotation required

The tracked root `.env` file was removed from the current repository tree and local environment patterns were added to `.gitignore`.

This does not remove prior Git history or revoke credentials that may have been committed. The repository owner must identify the affected services and rotate or revoke any potentially exposed credentials directly in each provider's owner-controlled console.

Do not copy secret values into issues, pull requests, chat, logs or source files. Coordinate any Git-history rewrite with collaborators because it changes commit identifiers and requires all clones to be reconciled.

No provider credentials were read, copied, rotated, or used by this change. No production configuration was modified.
