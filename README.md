# AttendEase – Student Attendance System
## Complete Deployment Guide

---

## Tech Stack
- **Frontend**: HTML5 + CSS3 + Vanilla JavaScript
- **Database**: Supabase (PostgreSQL)
- **Hosting**: Vercel (free tier)
- **No backend server needed** – Supabase JS SDK connects directly from the browser

---

## Step 1 – Set Up Supabase

### 1.1 Create a free project
1. Go to [https://supabase.com](https://supabase.com) and click **Start your project**
2. Sign up / log in with GitHub
3. Click **New project**
4. Choose a name (e.g. `attendease`), set a database password, pick a region, click **Create new project**
5. Wait ~2 minutes for it to provision

### 1.2 Run the SQL schema
1. In your Supabase dashboard, go to **SQL Editor** (left sidebar)
2. Click **+ New query**
3. Open `supabase_schema.sql` from this project and paste the entire contents
4. Click **Run** (or press Ctrl+Enter)
5. You should see "Success. No rows returned."

### 1.3 Get your credentials
1. Go to **Settings → API** (gear icon in sidebar)
2. Copy your **Project URL** (looks like `https://abcdefgh.supabase.co`)
3. Copy your **anon public** key (starts with `eyJ...`)
4. Keep these – you'll enter them in the app on first launch

---

## Step 2 – Deploy to Vercel

### Option A – Deploy via Vercel Dashboard (Easiest)

1. Push this project to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit – AttendEase"
   gh repo create attendease --public --push
   ```

2. Go to [https://vercel.com](https://vercel.com) and log in with GitHub

3. Click **Add New → Project**

4. Import your `attendease` repository

5. Leave all settings as default (Framework Preset: Other) and click **Deploy**

6. Vercel will build and give you a URL like `https://attendease.vercel.app`

### Option B – Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# From your project folder
cd attendance-app
vercel

# Follow the prompts:
# - Set up and deploy: Y
# - Which scope: your account
# - Link to existing project: N
# - Project name: attendease
# - Directory: ./
# - Override settings: N

# For production deployment
vercel --prod
```

---

## Step 3 – Connect Supabase in the App

1. Open your deployed URL (e.g. `https://attendease.vercel.app`)
2. You'll see a yellow banner: **"Configure now →"** – click it
3. A dialog will appear. Enter:
   - **Project URL**: `https://xxxx.supabase.co`
   - **Anon Key**: `eyJ...`
4. Click **Connect & Initialize**
5. The sidebar will show **⬤ Connected** in green
6. Your app is ready! Credentials are saved in the browser's localStorage

---

## File Structure

```
attendance-app/
├── index.html          # Main app (single page)
├── style.css           # All styles (responsive)
├── app.js              # All JS logic + Supabase calls
├── vercel.json         # Vercel routing config
├── supabase_schema.sql # Run this in Supabase SQL Editor
└── README.md           # This guide
```

---

## Features

| Feature | Description |
|---|---|
| **Dashboard** | Live stats: total students, present/absent today, attendance rate |
| **Students** | Add, edit, delete students with ID, class, and email |
| **Take Attendance** | Load students by date/class, toggle present/absent, bulk actions |
| **Reports** | Filter by date range + student, export to CSV |
| **Responsive** | Works on mobile, tablet, and desktop |
| **Persistent** | All data stored in Supabase PostgreSQL |

---

## Database Schema

### `students`
| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | TEXT | Full name |
| student_id | TEXT | Unique (e.g. STU-001) |
| class_section | TEXT | e.g. "Class 10A" |
| email | TEXT | Optional |
| created_at | TIMESTAMPTZ | Auto-set |

### `attendance`
| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| student_id | UUID | FK → students.id |
| date | DATE | Attendance date |
| status | TEXT | 'present' or 'absent' |
| created_at | TIMESTAMPTZ | Auto-set |

---

## Security Notes

The current setup uses Supabase's **anon key** with permissive RLS policies (suitable for internal school use). For a public-facing production app:

1. Enable Supabase Auth (email/password login)
2. Update RLS policies to only allow authenticated users
3. Never expose a service role key in client-side code

---

## Local Development

No build step needed – just open `index.html` in a browser or use VS Code Live Server:

```bash
# If you have Node.js
npx serve .

# Or Python
python -m http.server 3000
```

Then open `http://localhost:3000` and configure your Supabase credentials.
