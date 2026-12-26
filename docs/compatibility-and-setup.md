# Compatibility Audit & Windows Setup Guide (Phase 0)

Audit date: **2026-12-26**  
Audit workspace: `p:\DraftIQ`

---

## 1. Verified OS & Toolchain Audit

All checks below were executed directly in Windows PowerShell 5.1.

| Check | Status | Exact Observed Result |
| --- | --- | --- |
| Operating System | Verified | Microsoft Windows 11 Home Single Language, Version `10.0.26300`, Build `26300`, `64-bit` |
| Shell | Verified | Windows PowerShell `5.1.26100.10248` (all execution policies `Undefined`, which defaults to `Restricted` and blocks `.ps1` shims) |
| `python` / `python3` | **MISSING** | Points to Microsoft Store stub (`WindowsApps\python.exe`): *"Python was not found; run without arguments to install from the Microsoft Store..."* |
| `py` launcher | **MISSING** | `CommandNotFoundException` |
| `pip` / `pip3` | **MISSING** | `CommandNotFoundException` |
| Node.js (`node`) | Verified | `v26.15.1` (`C:\Program Files\nodejs\node.exe`) |
| npm (`npm.cmd`) | Verified | `11.21.3` (`C:\Program Files\nodejs\npm.cmd`). Note: `npm` (`npm.ps1`) fails with `UnauthorizedAccess` due to PowerShell execution policy. |
| Git (`git`) | Verified | `git version 2.56.1.windows.2` (global `user.name` and `user.email` are currently empty) |
| PostgreSQL (`psql`) | **MISSING** | No `psql`, `pg_isready`, `postgres`, no Windows service matching `*postgres*`, no `C:\Program Files\PostgreSQL` |
| Tesseract OCR (`tesseract`) | **MISSING** | No `tesseract` command, no `C:\Program Files\Tesseract-OCR` |
| `winget` | Verified | `v1.30.320` |
| `docker` / `uv` / `conda` | Not installed | `CommandNotFoundException` |

---

## 2. Compatibility Risks & Recommendations

### A. Python vs. `spaCy`, `PyTorch`, `Sentence Transformers`, and `NumPy`

| Python Version | spaCy | PyTorch (Windows) | Sentence Transformers | Recommendation |
| --- | --- | --- | --- | --- |
| **Python 3.12** | **Fully supported** (v3.7+ / v3.8.x) | **Fully supported** (pre-built Windows wheels) | **Fully supported** (requires Python 3.10+, PyTorch 2.2+) | **USE THIS (recommended baseline)** |
| Python 3.13 | Supported on spaCy v3.8.2+ | Supported on recent PyTorch point releases | Supported when PyTorch/Transformers match | Usable, but slightly higher risk of source-build failures for older wheels |
| Python 3.14 | **Not supported / upstream import issues** | Wheel availability lags new Python minors | Blocked by spaCy/PyTorch ecosystem bounds | **Avoid** for this stack |

**Specific Windows risks to watch out for when Phase 1 installs packages:**

1. **`blis` / `thinc` / `NumPy 2.x` source compilation errors:**
   - spaCy depends on `thinc` and `blis`, which contain C/C++ extensions.
   - If `pip` tries to compile from source on Windows without Microsoft C++ Build Tools, installation fails (`Microsoft Visual C++ 14.0 or greater is required`).
   - **Mitigation:** Stay on **Python 3.12 (64-bit)**, upgrade `pip setuptools wheel` first, use **spaCy v3.8.x** (`thinc >= 8.3.0`), and prefer pre-built binary wheels (`--only-binary=:all:` when troubleshooting).
2. **PyTorch download size & GPU vs. CPU:**
   - Default `pip install torch` on Windows may install a large CUDA build or mismatch your hardware.
   - Most free/starter deploy hosts (Render/Railway) run CPU-only containers.
   - **Mitigation:** Use CPU-only PyTorch wheels on dev machines without an NVIDIA GPU (or when mirroring production CPU deployments): `pip install torch --index-url https://download.pytorch.org/whl/cpu`. Verify `transformers` + `sentence-transformers` compatibility when pinning versions in Phase 1 (modern `sentence-transformers` tracks PyTorch `2.2+` and Hugging Face `transformers`).
3. **PyMuPDF + `pytesseract` vs. Tesseract binary:**
   - `pip install pytesseract` installs only the Python wrapper; it fails at runtime unless the Windows `tesseract.exe` binary is installed and either on `PATH` or set via `TESSERACT_CMD`.
   - Native text PDFs work with `PyMuPDF` alone even before Tesseract runs.
4. **PostgreSQL driver on Windows:**
   - Use `psycopg[binary]` (psycopg 3 binary wheel) with SQLAlchemy (`postgresql+psycopg://...`) on Python 3.12 to avoid needing local `libpq` / C compiler toolchains.
5. **Node.js `v26.15.1` + Vite / Vitest / `jsdom`:**
   - Vite 7/8 and Vitest 5 require Node `>= 22.12.0`, so Node 26 meets the floor.
   - **Known caveat:** Very recent Node major versions can expose runtime globals (such as `localStorage`) that collide with `jsdom` inside Vitest. We will pin latest compatible Vite/Vitest/`jsdom` versions in Phase 1 and verify with a real test run.
6. **PowerShell script execution policy (`npm.ps1` blocked):**
   - Because all PowerShell execution policies are `Undefined` (default `Restricted`), running bare `npm` fails on `npm.ps1`.
   - **Mitigation (no system policy change needed):** Use `npm.cmd` and `npx.cmd` in PowerShell. (Alternatively, *if you prefer*, you can opt into `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` yourself.)

---

## 3. Exact Setup Commands for Windows 11 (PowerShell)

> Run these yourself (or explicitly approve me to run them). After installing, **close and reopen your terminal** so updated `PATH` entries load.

### Step 1 — Install Python 3.12 (includes `pip` and `py` launcher)

```powershell
winget install --id Python.Python.3.12 -e
```

If `python --version` still triggers the Microsoft Store stub after reopening PowerShell, turn off the two Python aliases in:  
**Settings → Apps → Advanced app settings → App execution aliases** (`python.exe` and `python3.exe`).

### Step 2 — Install PostgreSQL 16 (or 17)

```powershell
winget install --id PostgreSQL.PostgreSQL.16 -e
# OR:
# winget install --id PostgreSQL.PostgreSQL.17 -e
```

*(Alternative without local DB install: create a free managed PostgreSQL database on Neon, Render, or Railway and put its connection URL in `.env`. Note that `psql --version` still checks whether the local CLI client is installed.)*

During local setup, remember the password you set for the `postgres` superuser, then create a dedicated non-superuser role and database in `psql` (never commit the password):

```sql
CREATE USER draftiq_user WITH PASSWORD 'CHANGE_ME_LOCALLY';
CREATE DATABASE draftiq OWNER draftiq_user;
```

### Step 3 — Install Tesseract OCR

```powershell
winget install --id UB-Mannheim.TesseractOCR -e
```

Default binary path: `C:\Program Files\Tesseract-OCR\tesseract.exe`.  
If `tesseract --version` is not found in a new terminal, add `C:\Program Files\Tesseract-OCR` to your User `PATH` or set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `.env`.

### Step 4 — Configure Git author identity (recommended)

Your global `user.name` and `user.email` are currently empty. Set them locally or globally:

```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### Step 5 — Re-run full verification (Done Gate for Phase 0)

Open a **fresh** PowerShell window and run:

```powershell
py -3.12 --version
python --version
python -m pip --version
node --version
npm.cmd --version
git --version
psql --version
tesseract --version
```

*(If `psql` is installed at `C:\Program Files\PostgreSQL\16\bin\psql.exe` and not on `PATH`, add that `bin` folder to your User `PATH` and re-open PowerShell.)*

### Step 6 — Preview of Phase 1 Python virtual environment commands (do NOT run until Phase 1 is approved)

```powershell
# Executed later inside backend/ during Phase 1
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1  # Or call .\.venv\Scripts\python.exe directly if PS blocks .ps1
python -m pip install --upgrade pip setuptools wheel
# Example CPU-only PyTorch wheel (if no NVIDIA GPU):
# python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
```
