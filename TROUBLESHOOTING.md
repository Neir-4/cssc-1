# CSSC Backend - Troubleshooting Guide

## 🚨 Problem: 500 Internal Server Error on Vercel

---

## 🔍 Root Cause Analysis

### **The Issue**
When you deploy to Vercel, backend returns 500 errors for all API requests.

### **Why It Happens**
```
┌─────────────────────────────────────────┐
│ Vercel receives request                  │
│          ↓                               │
│ Tries to load database connection       │
│          ↓                               │
│ ❌ Can't find database credentials       │
│          ↓                               │
│ Connection times out (2000ms too short) │
│          ↓                               │
│ App crashes                             │
│          ↓                               │
│ Returns 500 error                       │
└─────────────────────────────────────────┘
```

---

## 📋 What Was Wrong

### Problem 1: Database Config Doesn't Use DATABASE_URL ❌
**File:** `server/config/database.js`

Your code:
```javascript
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  // ...only uses individual env vars, not DATABASE_URL
});
```

Vercel provides: `DATABASE_URL=postgresql://...`

**Result:** App can't find database, returns 500

---

### Problem 2: Connection Timeout Too Short ❌
Your code:
```javascript
connectionTimeoutMillis: 2000,  // Only 2 seconds!
```

Vercel cold starts take 5-30+ seconds.

**Result:** Connection times out before database responds

---

### Problem 3: Database Credentials Not in Vercel ❌
**Your `.env` file** (LOCAL ONLY):
```env
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=Guo48ming  # Local password!
```

**Vercel doesn't have these variables**, so defaults to localhost which doesn't exist on Vercel.

**Result:** Can't connect to database

---

### Problem 4: Connection Pool Too Large ❌
Your code:
```javascript
max: 20  // Up to 20 connections
```

For serverless, this is overkill and causes resource issues.

**Result:** Pool exhaustion, connection errors

---

## ✅ How To Fix It

### Step 1: Update Database Config
```javascript
// server/config/database.js

if (process.env.DATABASE_URL) {
  // Use for Vercel (production)
  poolConfig = {
    connectionString: process.env.DATABASE_URL,
    max: 3,  // Smaller for serverless
    connectionTimeoutMillis: 5000,  // Longer timeout
    ssl: { rejectUnauthorized: false },
  };
} else {
  // Use for local development
  poolConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    max: 20,
    connectionTimeoutMillis: 2000,
  };
}
```

✅ **Status:** Already done! File updated at `server/config/database.js`

---

### Step 2: Add Vercel Environment Variables

Go to: https://vercel.com/dashboard
1. Select your project
2. Settings → Environment Variables
3. Add these:

```
NAME: DATABASE_URL
VALUE: postgresql://user:password@host:port/dbname?sslmode=require
```

```
NAME: JWT_SECRET
VALUE: [generate a random 32+ character string]
```

```
NAME: NODE_ENV
VALUE: production
```

```
NAME: ALLOWED_ORIGINS
VALUE: https://your-frontend.vercel.app
```

---

### Step 3: Test Locally First

```bash
# 1. Create temporary .env.local for testing
echo "DATABASE_URL=postgresql://..." > .env.local

# 2. Run validation
npm run validate

# 3. Start in production mode
NODE_ENV=production node server.js

# 4. Test health endpoint
curl http://localhost:5000/api/health
```

Expected output:
```json
{
  "status": "OK",
  "database": {
    "connected": true,
    "server_time": "2025-12-18T..."
  }
}
```

---

### Step 4: Deploy to Vercel

```bash
# Push code
git add .
git commit -m "Fix: Support DATABASE_URL for Vercel"
git push origin main

# Vercel auto-redeploys...
# Check deployment in 2-3 minutes
```

---

### Step 5: Verify on Vercel

```bash
# Test health endpoint
curl https://your-backend.vercel.app/api/health

# Check Vercel logs
vercel logs your-project --follow
```

Expected: `"connected": true`

---

## 🎯 Expected Results

### Before Fix ❌
```
Frontend → Request to backend
Backend → Can't connect to database
Backend → Returns 500 error
Frontend → Error message shown to user
```

### After Fix ✅
```
Frontend → Request to backend
Backend → Connects to Neon database
Backend → Returns data (200 OK)
Frontend → Displays schedule/courses/etc
User → Happy! ✨
```

---

## 📊 Comparison

| Item | Before | After |
|------|--------|-------|
| Database Connection | Uses local credentials | Uses DATABASE_URL |
| Connection Timeout | 2000ms (too short) | 5000ms (reasonable) |
| Pool Size | 20 connections | 3 connections |
| Environment | Hardcoded localhost | Dynamic based on env |
| Works on Vercel? | ❌ No | ✅ Yes |

---

## 🔧 Files Changed

**1. config/database.js** - Updated to use DATABASE_URL
- ✅ Detects environment automatically
- ✅ Uses DATABASE_URL for Vercel
- ✅ Falls back to local vars for development
- ✅ Optimized connection pool

**2. vercel.json** - Enhanced configuration
- ✅ Better error handling
- ✅ Proper timeouts and memory
- ✅ Cache headers for API

**3. startup-validation.js** - New validation script
- ✅ Checks all requirements before starting
- ✅ Helpful error messages
- ✅ Can be run locally to test

**4. Documentation** - Created complete guides
- ✅ `VERCEL_SETUP.md` - Setup instructions
- ✅ `IMPLEMENTATION_GUIDE.md` - Step-by-step
- ✅ `DEPLOYMENT_CHECKLIST.md` - Verification
- ✅ `DEBUG_REPORT.md` - Full analysis

---

## ⚠️ Common Mistakes to Avoid

### 1. Forgetting to Set DATABASE_URL in Vercel
```bash
vercel env list  # Check if DATABASE_URL is there
```

### 2. Using Wrong DATABASE_URL
```
❌ postgresql://localhost/db  # Won't work on Vercel!
✅ postgresql://neon.host/db?sslmode=require  # Correct
```

### 3. Committing .env to Git
```bash
# Check if .env is in .gitignore
cat .gitignore | grep ".env"
# Output: .env should be listed!
```

### 4. Wrong JWT_SECRET on Vercel
```bash
✅ Long random string (32+ chars)
❌ Short string or too simple
```

### 5. Forgot to Run Migrations
```bash
# Tables won't exist!
# Run migrations on your Neon database first
```

---

## 🧪 Testing Checklist

- [ ] `npm run validate` returns no errors
- [ ] `NODE_ENV=production node server.js` starts successfully
- [ ] `curl http://localhost:5000/api/health` returns connected: true
- [ ] Vercel deployment shows "Ready" status
- [ ] `curl https://your-api.vercel.app/api/health` returns connected: true
- [ ] Frontend can make requests without CORS errors
- [ ] Can login/register without 500 errors
- [ ] Can fetch courses and schedule
- [ ] Can upload materials

---

## 🔍 If Still Getting 500 Errors

### 1. Check Vercel Logs
```bash
vercel logs your-project --follow --tail=100
# Look for the actual error message
```

### 2. Common Error Messages

| Error | Cause | Fix |
|-------|-------|-----|
| `ECONNREFUSED` | Database not running | Check Neon is running |
| `ENOTFOUND` | Can't resolve hostname | Check DATABASE_URL |
| Connection timeout | Network too slow | Increase timeout value |
| `3D000` | Database doesn't exist | Create database in Neon |
| `42P01` | Tables don't exist | Run migrations |
| Auth error | JWT_SECRET not set | Add to Vercel env |

### 3. Test Database Directly
```bash
# Copy DATABASE_URL from Vercel
# Test connection:
psql "postgresql://user:pass@host/db?sslmode=require"
```

### 4. Check All Environment Variables
```bash
# Should show all your env vars
vercel env list

# Should include:
# DATABASE_URL
# JWT_SECRET
# NODE_ENV=production
```

---

## 📞 Quick Commands

```bash
# Validate before deploying
npm run validate

# Start in production mode locally
NODE_ENV=production node server.js

# Push changes
git push

# Check Vercel logs
vercel logs

# Test API endpoint
curl https://your-api.vercel.app/api/health

# Inspect Vercel env vars
vercel env list

# Run migrations
npm run setup:phase1
npm run setup:phase2
```

---

## 🎓 Learning Points

**Why Serverless is Different:**
- 💾 No persistent connections - connection pooling works differently
- ⏱️ Cold starts are slow - need longer timeouts
- 🔑 Environment variables must be explicitly set - can't use .env file
- 📍 No localhost - must use full database URLs

**Best Practices:**
- ✅ Use DATABASE_URL format for cloud databases
- ✅ Set longer timeouts for serverless (5000ms+)
- ✅ Use smaller connection pools (3-5 for serverless)
- ✅ Validate startup with all required env vars
- ✅ Log errors with full context
- ✅ Test locally before deploying

---

## 📚 Documentation Files

1. **QUICK_FIX_SUMMARY.md** ← Start here (overview)
2. **DEBUG_REPORT.md** ← Full technical analysis
3. **VERCEL_SETUP.md** ← Step-by-step setup
4. **IMPLEMENTATION_GUIDE.md** ← Detailed fixes
5. **DEPLOYMENT_CHECKLIST.md** ← Verification checklist

---

## ✨ Summary

| Phase | Task | Time |
|-------|------|------|
| **Setup** | Add env vars to Vercel | 5 min |
| **Testing** | Run validation locally | 5 min |
| **Deploy** | Push and deploy | 5 min |
| **Verify** | Test endpoints | 5 min |
| **Total** | **20 minutes** | |

---

**Created:** 2025-12-18  
**Status:** ✅ Complete & Ready  
**Next Step:** Follow the VERCEL_SETUP.md guide
