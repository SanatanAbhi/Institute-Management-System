# ASM Merge & Verification Notes

## Selected base
`Institute-Management-System-Updated-v2` was selected as the base because the uploaded `ASM-Updated-Final` archive contains recorded Vite JSX build failures, while Updated-v2 retains the previously working login implementations and the complete Course Subjects route/API/UI.

## Changes merged from ASM-Updated-Final
- Expanded center dashboard summary API: distinct confirmed students, active/upcoming batches, pending/issued certificates, pending fees rounded to two decimals, wallet balance, ₹500 minimum admission balance, and admission eligibility.
- Expanded center recent-activity API with bounded, deduplicated, center-scoped activity records.
- Added dashboard API tests from the Final archive.
- Added the modern responsive Center Sidebar and its stylesheet.
- Integrated the sidebar into the known-good Updated-v2 dashboard markup without copying the malformed JSX wrapper from Final.
- Extracted sidebar navigation data into a separate constants module and fixed lint findings in the integration.

## Deliberately retained from Updated-v2
- Center, Student, and Super Admin login pages: their existing password visibility controls are retained. The replacements in Final had malformed JSX and were associated with the recorded Vite build errors.
- Existing Course Subjects model, migration, API, Super Admin page, route, and navigation item.
- Existing wallet, admission, certificate, and marksheet workflow files not required for this merge.

## Security and packaging
- `backend/.env` from the Final archive is intentionally excluded because it is a local secret/configuration file.
- Safe `backend/.env.example` and `frontend/.env.example` are retained.
- Virtual environments, `node_modules`, `.git`, caches, local media, and generated build output are excluded.

## Checks completed in this environment
- Both input ZIP archives passed ZIP integrity checks.
- Backend Python source files: AST syntax audit passed (164 files).
- Frontend JavaScript/JSX source: Babel parser passed (69 files).
- ESLint passed with exit code 0.
- Relative frontend imports were checked; no missing relative imports were found.

## Checks not completed
- Django `manage.py check` and Django test suite were not run because Django/runtime dependencies are not installed in this environment.
- Vite production build was not run: the available `node_modules` in the Final archive contains a Windows-only Rolldown native binding, while this environment is Linux; a clean npm install could not complete from the available package cache.
- Browser-based end-to-end testing was not performed.

This archive is a merged verification candidate, not a claim that live database-backed workflows have been fully end-to-end tested. Run the documented environment setup and runtime checks before deploying it.
