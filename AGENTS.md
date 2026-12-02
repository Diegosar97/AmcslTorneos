# AGENTS.md

AMCSL tournament software — an MVP covering blocks 1–5 of `torneos_amcsl_v3_2.pdf`. Two independent apps: a Django REST backend and a React/Vite SPA. Code, comments, UI text, and user-facing errors are in **Spanish**; keep them Spanish.

## Structure / entrypoints

- `backend/amcsl/settings.py` — settings; `backend/amcsl/urls.py` — root routing.
- Apps: `accounts` (custom user/roles/auth), `catalogos` (admin catalogs), `equipos` (teams/coaches/players), `torneos` (tournaments/state machine), `core` (soft-delete mixins, role permissions, timezone utils).
- `frontend/src/api/client.js` — axios instance + JWT refresh; `App.jsx` — routes; `contexts/AuthContext.jsx` — auth state.

## Commands

Backend dependencies are already installed in `backend/.venv` (Python 3.14). `python` is not on PATH here, so use the venv interpreter from `backend/`:

```bash
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py seed_catalogos   # idempotent; needed before using catalogs
.venv/Scripts/python.exe manage.py runserver        # http://localhost:8000
.venv/Scripts/python.exe manage.py createsuperuser  # email-based, see below
```

Unix uses `.venv/bin/python`. The README also lists `makemigrations`, but migrations are already committed — only run it after changing models. There are **no tests, lint, or typecheck configs** in this repo.

Frontend (from `frontend/`; `node_modules` already present):

```bash
npm run dev     # http://localhost:5173
npm run build
```

## Gotchas

- **API paths double up** because each include prefix repeats the router prefix: `/api/torneos/torneos/`, `/api/equipos/equipos/`, `/api/equipos/entrenadores/`, `/api/equipos/jugadores/`, `/api/catalogos/deportes/`. Frontend hardcodes `http://localhost:8000/api`.
- **Auth is two-step.** `POST /api/auth/login/` returns `{user, roles}` only, no tokens. The client must call `POST /api/auth/select-role/` with email+password+rol to get JWTs. The chosen role is embedded as `rol_activo` in the token, and `core/permissions.py` authorizes on that claim (not `is_superuser`). `POST /api/auth/switch-role/` reissues tokens.
- **Custom user is `accounts.User`.** `USERNAME_FIELD = "email"`, no username. Create admins with `User.objects.create_superuser(email=..., password=...)`. Users created by owners/organizers default `is_active=False` until activation; self-registration (only Organizador/Dueño) is active immediately.
- **Soft delete is global.** Models inherit `core.models.SoftDeleteModel`; `.delete()` sets `is_deleted` instead of removing rows. Default `objects` hides deleted records; use `all_objects` to include them, `.hard_delete()` to truly remove, `.restore()` to undo. Pass `user=` to record `deleted_by`. Catalog deletes with related data return 409; use the `desactivar`/`activar` actions instead.
- **Timezone:** stored in UTC (`TIME_ZONE="UTC"`, `USE_TZ=True`), displayed as `America/Bogota` via `core/utils.py` and `frontend/src/utils/datetime.js`. Keep the `(hora Colombia)` suffix.
- **Email is console-only:** activation/reset links print in the backend terminal. Frontend routes are `/activar/:token` and `/reset/:token`.
- **Tournament editing is state-gated:** configuration, statistics, and tiebreak rules can only change in `BORRADOR`; state transitions are sequential per `TRANSICIONES_VALIDAS` in `torneos/models.py`.
- SQLite DB is `backend/db.sqlite3` (gitignored); uploads go to `backend/media/`.
- `nul` at the repo root is a stray Windows redirect artifact; don't use `> nul` style redirects in bash.
