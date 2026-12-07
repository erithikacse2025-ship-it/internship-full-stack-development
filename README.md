# TeamFlow — Full-Stack Project Management & Team Collaboration Platform

TeamFlow is a full-stack SaaS project management and team collaboration platform built with **React, Vite, Tailwind CSS, Node.js, Express, MongoDB, Mongoose, JWT, and Socket.IO**. It provides role-based access control (RBAC), multi-workspace organization, drag-and-drop Kanban boards, real-time notifications, task discussions, and live analytics dashboards.

---

## Architecture & Folder Structure

```text
teamflow/
├── client/                         # React + Vite + Tailwind CSS Frontend
│   ├── src/
│   │   ├── api/                    # Axios client & domain API modules
│   │   ├── components/
│   │   │   ├── common/             # Avatar, Badge, Button, Card, Modal, Toast, etc.
│   │   │   ├── dashboard/          # StatCard & dashboard widgets
│   │   │   ├── kanban/             # Drag-and-drop KanbanBoard
│   │   │   ├── layout/             # AppShell, Sidebar, Topbar, ProtectedRoute
│   │   │   ├── projects/           # ProjectModal
│   │   │   └── tasks/              # TaskModal, TaskDetailDrawer
│   │   ├── context/                # AuthContext, WorkspaceContext, SocketContext, ToastContext
│   │   ├── pages/                  # Dashboard, Projects, ProjectDetail, Tasks, Kanban, Team, Workspaces, Analytics, Notifications, Profile, Login, Register
│   │   ├── utils/                  # Formatters and role/status constants
│   │   ├── App.jsx                 # React Router configuration
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── server/                         # Node.js + Express + Mongoose + Socket.IO Backend
│   ├── src/
│   │   ├── config/                 # env, MongoDB connection, Cloudinary config
│   │   ├── controllers/            # Route handlers
│   │   ├── middleware/             # JWT auth, RBAC checks, validation, Multer upload, error handler
│   │   ├── models/                 # User, Workspace, Project, Task, Comment, Notification, ActivityLog
│   │   ├── routes/                 # Modular REST API routes
│   │   ├── services/               # Business logic & MongoDB aggregations
│   │   ├── sockets/                # Authenticated Socket.IO rooms & event emitters
│   │   ├── utils/                  # AppError, asyncHandler, seed script, deadline reminder job
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                      # End-to-end API integration tests
│   ├── .env.example
│   └── package.json
├── .gitignore
├── package.json
└── README.md
```

---

## Role-Based Access Control (RBAC)

| Capability | ADMIN | MANAGER | MEMBER |
| :--- | :---: | :---: | :---: |
| Manage users, roles & account status | ✅ | ❌ | ❌ |
| Create, edit & delete workspaces | ✅ | ❌ | ❌ |
| View all projects & organization analytics | ✅ | Scoped | Scoped |
| Create, edit & delete projects | ✅ | ✅ (owned/assigned) | ❌ |
| Create, edit, assign & delete tasks | ✅ | ✅ (within project) | ❌ |
| Update assigned task status & Kanban position | ✅ | ✅ | ✅ (assigned tasks) |
| Comment on tasks in accessible projects | ✅ | ✅ | ✅ |
| Receive real-time Socket.IO notifications | ✅ | ✅ | ✅ |

---

## Demo Accounts (Pre-seeded in Development)

When running with `AUTO_SEED_DEMO=true` (or after running `npm run seed`), the following demo accounts are created:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@teamflow.io` | `Admin@123` |
| **Manager** | `manager@teamflow.io` | `Manager@123` |
| **Member** | `member@teamflow.io` | `Member@123` |

---

## Local Development Setup

### Prerequisites
- **Node.js** v20+ (`node -v`)
- **MongoDB** (local `mongod` or MongoDB Atlas connection URI)
  - *Note:* In development (`NODE_ENV=development`), if `ENABLE_MEMORY_DB_FALLBACK=true` and no local `mongod` is reachable, the server automatically starts an in-memory MongoDB instance via `mongodb-memory-server` so you can evaluate the full application immediately.

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example environment files and configure your secrets:
```bash
# Backend
cp server/.env.example server/.env

# Frontend
cp client/.env.example client/.env
```
Update `server/.env`:
- `MONGO_URI`: Your MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/teamflow` or MongoDB Atlas URI)
- `JWT_SECRET`: A strong random string (required in production)
- `CLIENT_URL`: Frontend origin (default `http://localhost:5173`)
- `CLOUDINARY_*`: Optional Cloudinary credentials for cloud avatar uploads (falls back cleanly if left blank in development)

### 3. Seed Sample Data (Optional)
```bash
npm run seed
```

### 4. Run Backend & Frontend
In two terminals:
```bash
# Terminal 1 — Start Express + Socket.IO API (port 5000)
npm run dev:server

# Terminal 2 — Start Vite React app (port 5173)
npm run dev:client
```
Open **http://localhost:5173** in your browser.

---

## Testing

Run the backend API integration test suite (covers authentication, RBAC, Workspace/Project/Task CRUD, Kanban transitions, comments, notifications, and analytics aggregations):

```bash
npm run test:server
```

Build the frontend production bundle to verify assets and compilation:

```bash
npm run build:client
```

---

## REST API Overview

- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` & `PATCH /api/auth/me` — Get or update profile
- `POST /api/auth/avatar` — Upload profile image (Cloudinary / Multer)
- `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id` — Team directory & Admin member management
- `GET /api/workspaces`, `POST /api/workspaces`, `PATCH /api/workspaces/:id`, `DELETE /api/workspaces/:id` — Workspace CRUD
- `GET /api/projects`, `GET /api/projects/:id`, `POST /api/projects`, `PATCH /api/projects/:id`, `DELETE /api/projects/:id` — Project CRUD & live task progress
- `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id` — Task CRUD & Kanban updates
- `POST /api/tasks/:id/comments` — Add task comment
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` — Notification center
- `GET /api/analytics/dashboard`, `GET /api/analytics/overview`, `GET /api/analytics/activities` — Live metrics & activity feed

---

## Deployment Guide

### Option 1: All-in-One Deployment on Vercel (Recommended for Demo)
The repository includes [vercel.json](vercel.json) and [api/index.js](api/index.js) to serve the Vite React frontend (`client/dist`) and mount the Express REST API (`/api/*`) as a Vercel Serverless Function.

1. Import `erithikacse2025-ship-it/internship-full-stack-development` into **Vercel** with **Root Directory** set to `./` (default).
2. Add the following **Environment Variables** in **Vercel → Project → Settings → Environment Variables**:
   - `MONGO_URI` = your MongoDB Atlas connection string (allow `0.0.0.0/0` in Atlas Network Access)
   - `JWT_SECRET` = a strong random 32+ character string
   - `AUTO_SEED_DEMO` = `true` (automatically populates demo users, workspaces, projects, and tasks on first request)
   - `NODE_ENV` = `production`
3. Trigger **Redeploy**. *(Note: Real-time WebSockets via Socket.IO are automatically disabled on Vercel serverless; all REST workflows work normally.)*

### Option 2: Separate Backend (Render / Railway / Fly.io) + Frontend (Vercel)

#### Backend (Render / Railway / Fly.io / VPS)
1. Set environment variables:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGO_URI=<your-mongodb-atlas-uri>`
   - `ENABLE_MEMORY_DB_FALLBACK=false`
   - `AUTO_SEED_DEMO=false`
   - `JWT_SECRET=<strong-random-64-char-secret>`
   - `CLIENT_URL=<your-deployed-frontend-url>`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
2. Start command: `npm --prefix server start`

### Frontend (Vercel / Netlify / Cloudflare Pages)
1. Set build command: `npm --prefix client run build` (or root `client` with `npm run build`)
2. Output directory: `client/dist`
3. Set environment variables:
   - `VITE_API_URL=https://your-api-domain.com/api`
   - `VITE_SOCKET_URL=https://your-api-domain.com`
