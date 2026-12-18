# Tuition Students & Scheduling System

## How to Run

### 1. Backend (`http://localhost:3001`)
```bash
cd backend
npm install
npm run seed
npm run start:dev
```
*(The `npm run seed` command automatically creates the `tuition_system` MySQL database, tables, schools with tiers, 1 Admin account, and 4 Subject Teacher accounts. Working days are **Monday – Friday, 12:00 – 18:00 (1.5h/session)**. Teachers start with empty schedules and set their own slots — minimum **15 slots/week**.)*

### 2. Frontend (`http://localhost:5174`)
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5174** in your browser.

---

## Default Accounts (from `npm run seed`)

| Role | Name | Email | Password | Default Scope |
|---|---|---|---|---|
| **Admin** | Tuition Admin | `admin@tuition.com` | `admin123` | Manage Schools/Tiers, Teachers, Students & Payments |
| **Teacher** | Mr. Andi (Math) | `math.teacher@tuition.com` | `teacher123` | SMA Grades 10–12 • Nasional, Cambridge • Math |
| **Teacher** | Ms. Bella (Physics) | `physics.teacher@tuition.com` | `teacher123` | SMA Grades 10–12 • Nasional, Cambridge • Physics |
| **Teacher** | Mr. Charles (Bio) | `bio.teacher@tuition.com` | `teacher123` | SMA Grades 10–12 • Nasional, Cambridge • Bio |
| **Teacher** | Ms. Diana (Chem) | `chem.teacher@tuition.com` | `teacher123` | SMA Grades 10–12 • Nasional, Cambridge • Chem |

> **Student Accounts:** No default student accounts are seeded — click **"Register as Student"** on the login page (`/register`) to self-register!
