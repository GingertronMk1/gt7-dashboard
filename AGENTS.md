# Project AI Rules

## Directory README Documentation Rule

1. **Every git-indexed directory and subdirectory must contain a `README.md`** explaining what all the files (and any subdirectories) inside that directory do, **excluding directories prefixed with `.`** (such as `.github`, `.vscode`, and any subdirectories inside them).
2. **Before committing any changes**, inspect every `README.md` in the affected non-dot directories (including parent directories and the root `README.md` when structure or features change) and update them so they accurately reflect added, modified, renamed, or removed files.
3. **When adding a new git-tracked non-dot directory**, create a `README.md` in it as part of the same change.
