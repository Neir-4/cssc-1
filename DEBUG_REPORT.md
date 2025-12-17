# CSSC Backend - Debug Report & Analysis
**Date:** December 18, 2025  
**Issue:** 500 Internal Server Error on Vercel Deployment

---

## 📋 Project Overview

### Architecture
- **Frontend:** React + Vite (http://localhost:5173)
- **Backend:** Express.js + Node.js (port 5000)
- **Database:** PostgreSQL (Neon)
- **Deployment:** Vercel (Serverless)

### Key Components
- `server.js` - Main HTTP server entry point
- `app.js` - Express app configuration
- `config/database.js` - PostgreSQL connection pool
- `routes/` - API endpoints (auth, courses, schedule, materials, etc.)
- `middleware/` - Auth, logging, validation, authorization

---

## 🔍 ROOT CAUSE ANALYSIS

### **CRITICAL ISSUE #1: Database Connection Failure on Vercel ⚠️**

**Problem:**
```javascript
// server.js line 11
import "./config/database.js";
```

This file is imported at the module level without error handling. On Vercel (serverless), this causes immediate failure if:
1. Database connection times out (connectionTimeoutMillis: 2000ms is too short for Vercel)
2. Environment variables are not properly set
3. Database URL is invalid

**Evidence:**
- `config/database.js` connects to PostgreSQL immediately on import
- No try-catch or graceful fallback
- Vercel cold starts may exceed 2000ms connection timeout

**Why it fails on Vercel but not localhost:**
- Localhost: Direct PostgreSQL connection is fast
- Vercel: Connection must go through internet with potential delays
- Vercel cold starts: Initial function can take 5-30+ seconds

---

### **CRITICAL ISSUE #2: Missing Vercel Environment Variables ⚠️**

**Problem:**
The `.env` file is committed to git but uses LOCAL database credentials:
```properties
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cssc_db
DB_USER=postgres
DB_PASSWORD=Guo48ming
```

**However**, there's a `DATABASE_URL` variable:
```properties
DATABASE_URL=postgresql://neondb_owner:npg_NtTCz6MnXib1@ep-super-tooth-a11uuktz-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

**Issue:** `config/database.js` doesn't use `DATABASE_URL` - it uses individual ENV vars:
```javascript
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'cssc_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  // ❌ DATABASE_URL is NOT used!
});
```

---

### **CRITICAL ISSUE #3: Vercel serverless-http Handler Issue ⚠️**

**Problem:**
```javascript
// server.js line 290
const handler = serverless(app);
export default handler;
```

But then also:
```javascript
if (!process.env.VERCEL) {
  const server = createServer(app);
  server.listen(PORT, async () => {
    // Server startup code
  });
}
```

The handler is exported but might not properly initialize in serverless context.

---

### **CRITICAL ISSUE #4: Database Connection Error Logging Swallowed ⚠️**

**Problem:**
```javascript
// config/database.js
pool.on('error', (err) => {
  console.error('Database connection error:', err);
  // Error is just logged, not propagated
});
```

On Vercel, this error might not be visible in logs if the pool isn't created yet.

---

### **CRITICAL ISSUE #5: No Environment Variable Validation ⚠️**

**Problem:**
Missing validation that required environment variables are set:
- `JWT_SECRET` is only checked when generating tokens (too late)
- Database credentials are assumed but not validated at startup
- No startup verification for critical vars

---

## 🐛 Common Error Patterns Found

### 1. **Uncaught Promise Rejections**
Routes use async/await but some don't have proper try-catch in all code paths.

### 2. **Missing Error Propagation**
Routes catch errors but sometimes just send status 500 without context:
```javascript
catch (error) {
  res.status(500).json({
    error: "Registration failed",
    details: error.message, // This might be vague
  });
}
```

### 3. **Database Pool Not Released**
Some queries might not properly handle connection pool exhaustion.

---

## ✅ RECOMMENDED FIXES

### **FIX #1: Update config/database.js**
Parse `DATABASE_URL` for Vercel, fall back to individual env vars for local development:

```javascript
import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';

dotenv.config();

let poolConfig;

if (process.env.DATABASE_URL) {
  // For Vercel/production with DATABASE_URL
  poolConfig = {
    connectionString: process.env.DATABASE_URL,
    max: 3, // Lower pool size for serverless
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    ssl: { rejectUnauthorized: false },
  };
} else {
  // For local development
  poolConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'cssc_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  };
}

const pool = new Pool(poolConfig);

// Better error handling
pool.on('connect', () => {
  console.log('✅ Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('❌ Database connection error:', err);
  process.emit('uncaughtException', err); // Properly propagate
});

export default pool;
```

---

### **FIX #2: Create Startup Validation**
Add `startup-check.js`:

```javascript
import pool from './config/database.js';
import dotenv from 'dotenv';

dotenv.config();

export const validateStartup = async () => {
  console.log('🔍 Validating startup environment...');

  // Check critical environment variables
  const required = [
    'JWT_SECRET',
    process.env.DATABASE_URL ? null : 'DB_HOST',
    process.env.DATABASE_URL ? null : 'DB_USER',
    process.env.DATABASE_URL ? null : 'DB_PASSWORD',
  ].filter(Boolean);

  const missing = required.filter(v => !process.env[v]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }

  // Test database connection
  try {
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', {
      message: error.message,
      code: error.code,
    });
    throw error;
  }
};
```

---

### **FIX #3: Update server.js Entry Point**
Wrap database import with better error handling:

```javascript
// server.js - around line 10
try {
  console.log('Loading database configuration...');
  await import('./config/database.js');
} catch (error) {
  console.error('Fatal: Failed to initialize database', error);
  // For Vercel, still export handler but with error response
  if (process.env.VERCEL) {
    console.log('Running in degraded mode on Vercel');
  }
}
```

---

### **FIX #4: Create API Health Check Enhancement**
Update `/api/health` endpoint in `app.js`:

```javascript
app.get("/api/health", async (req, res) => {
  const health = {
    status: "UP",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    serverless: !!process.env.VERCEL,
    database: {
      connected: false,
      error: null,
    },
  };

  try {
    const { default: pool } = await import("./config/database.js");
    const dbResult = await pool.query("SELECT NOW() as db_time");
    
    health.database.connected = true;
    health.database.server_time = dbResult.rows[0].db_time;
    
    return res.status(200).json(health);
  } catch (error) {
    health.database.error = error.message;
    console.error("Health check failed:", error);
    return res.status(503).json(health);
  }
});
```

---

### **FIX #5: Update vercel.json**
```json
{
  "version": 2,
  "builds": [
    {
      "src": "server.js",
      "use": "@vercel/node",
      "config": {
        "maxDuration": 30,
        "memory": 1024
      }
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "server.js"
    }
  ],
  "env": {
    "NODE_ENV": "production",
    "DATABASE_URL": "@database_url",
    "JWT_SECRET": "@jwt_secret"
  }
}
```

---

### **FIX #6: Set Vercel Environment Variables**
In Vercel Dashboard > Settings > Environment Variables, add:
- `DATABASE_URL` - Your Neon PostgreSQL connection string
- `JWT_SECRET` - A strong random secret
- `ALLOWED_ORIGINS` - Your frontend URL (already has good defaults)

---

## 📊 Project Flow Summary

```
Frontend (React + Vite)
    ↓ HTTP/CORS requests
Backend (Express.js)
    ├── Middleware
    │   ├── CORS + Helmet (Security)
    │   ├── Auth (JWT Token)
    │   ├── Authorization (Role-based)
    │   ├── Validation (Joi schemas)
    │   └── Logging
    │
    ├── Routes
    │   ├── /api/auth (Login, Register)
    │   ├── /api/courses (Course management)
    │   ├── /api/schedule (Class schedules)
    │   ├── /api/materials (Course materials)
    │   ├── /api/announcements (Announcements)
    │   ├── /api/rooms (Classroom info)
    │   └── /api/notifications
    │
    └── Database (PostgreSQL)
        ├── users
        ├── courses
        ├── class_schedules
        ├── schedule_events
        ├── materials
        ├── announcements
        └── activity_logs
```

---

## 🔑 Key Configuration Files to Check

### 1. **`.env` - Environment Variables**
```properties
# MUST have for Vercel:
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
JWT_SECRET=your_long_secret_key
NODE_ENV=production

# Optional but recommended:
FRONTEND_URL=your_frontend_url
ALLOWED_ORIGINS=your_frontend_url
```

### 2. **`vercel.json` - Deployment Config**
Already looks good, but ensure env vars are referenced.

### 3. **`package.json` - Dependencies**
All look standard. Check that:
- `"type": "module"` is set for ES6 imports
- All dependencies are latest compatible versions

---

## 🚀 Debugging Steps

### Step 1: Check Vercel Logs
```
vercel logs <project-name> --follow
```

### Step 2: Test Locally with Production Environment
```bash
# Terminal
NODE_ENV=production node server.js
```

### Step 3: Use Vercel CLI to Debug
```bash
vercel env pull .env.production.local
NODE_ENV=production node server.js
```

### Step 4: Check Database Connectivity
```javascript
// Create debug/test-vercel-db.js
import pool from '../config/database.js';

try {
  const result = await pool.query('SELECT NOW()');
  console.log('✅ Connection works:', result.rows[0]);
} catch (error) {
  console.error('❌ Connection failed:', error);
}
```

---

## ✨ Summary of Issues

| # | Issue | Severity | Impact | Fix Priority |
|---|-------|----------|--------|--------------|
| 1 | Database connection times out on Vercel | CRITICAL | 500 errors | 1 |
| 2 | DATABASE_URL not used in config | CRITICAL | Won't work on Vercel | 1 |
| 3 | Missing environment variable validation | HIGH | Silent failures | 2 |
| 4 | Connection pool not optimized for serverless | HIGH | Pool exhaustion | 2 |
| 5 | Vercel env vars not configured | CRITICAL | Can't connect to DB | 1 |
| 6 | Error logs not properly propagated | MEDIUM | Hard to debug | 3 |

---

## 📝 Next Steps

1. **Immediately:** Set up Vercel environment variables (DATABASE_URL, JWT_SECRET)
2. **Immediately:** Update `config/database.js` to use DATABASE_URL
3. **Soon:** Add startup validation in server.js
4. **Soon:** Test `/api/health` endpoint on Vercel
5. **Later:** Add comprehensive error logging/monitoring
6. **Later:** Consider using Vercel KV or managed database service

---

**Generated:** 2025-12-18  
**Status:** Ready for Implementation
