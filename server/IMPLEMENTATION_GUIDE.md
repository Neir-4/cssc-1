# Implementation Guide - Fix 500 Errors on Vercel

**Status:** Ready to Implement  
**Estimated Time:** 20-30 minutes  
**Difficulty:** Medium

---

## 📋 Changes Required

### 1. ✅ Update `config/database.js` (PRIORITY: CRITICAL)

**File:** `server/config/database.js`

**Problem:** 
- Only uses individual DB env vars (`DB_HOST`, `DB_USER`, etc.)
- Doesn't support Neon's `DATABASE_URL` format
- Connection timeout too short for serverless

**Solution:**
Copy the content from `config/database-fixed.js` to replace `config/database.js`:

```bash
cp server/config/database-fixed.js server/config/database.js
```

**What changes:**
- Detects `DATABASE_URL` env var and uses it for Vercel
- Falls back to individual vars for local development
- Optimizes connection pool for serverless (max: 3 instead of 20)
- Adds better error logging

---

### 2. ✅ Add Startup Validation (PRIORITY: HIGH)

**File:** `server/startup-validation.js` (already created)

**Purpose:** Validates all critical components before starting server

**How to use:**

In your `package.json`, add a validation script:
```json
"scripts": {
  "validate": "node startup-validation.js",
  "start": "npm run validate && node server.js",
  "dev": "nodemon --delay 2 server.js"
}
```

**Run locally to test:**
```bash
npm run validate
```

---

### 3. ✅ Update `vercel.json` (PRIORITY: HIGH)

**Already done** - `server/vercel.json` is updated with:
- Better error handling config
- Memory allocation (1024MB)
- Max duration (30 seconds)
- Cache control headers for API routes

---

### 4. 📖 Read Deployment Guide (PRIORITY: HIGH)

**File:** `server/VERCEL_SETUP.md` (already created)

This has complete step-by-step instructions for deploying to Vercel.

---

## 🔧 Configuration Steps

### Step A: Set Environment Variables in Vercel

1. Go to: https://vercel.com/dashboard → Your Project → Settings → Environment Variables

2. Add these variables:

```
DATABASE_URL
Value: postgresql://user:password@host/database?sslmode=require
Production ✓ Preview ✓ Development ✗
```

```
JWT_SECRET
Value: [Generate a random 32+ character string]
Production ✓ Preview ✓ Development ✗
```

```
NODE_ENV
Value: production
Production ✓
```

```
ALLOWED_ORIGINS
Value: https://your-frontend-url.vercel.app, https://custom-domain.com
Production ✓
```

---

### Step B: Test Database Locally

Before deploying, test with Vercel's DATABASE_URL:

```bash
# 1. Create .env.local
echo "DATABASE_URL=postgresql://user:pass@host/db?sslmode=require" > .env.local

# 2. Test validation
NODE_ENV=production npm run validate

# 3. Start server in production mode
NODE_ENV=production node server.js
```

---

### Step C: Deploy & Monitor

```bash
# Push to GitHub
git add .
git commit -m "Fix 500 errors: Update database config for Vercel"
git push

# Vercel will auto-redeploy
# Check deployment:
vercel logs <project> --follow
```

---

## ✅ Verification Steps

After deploying to Vercel:

### 1. Test Health Endpoint
```bash
curl https://your-api.vercel.app/api/health
```

Expected response (200 OK):
```json
{
  "status": "OK",
  "timestamp": "2025-12-18T...",
  "environment": "production",
  "serverless": true,
  "database": {
    "connected": true,
    "server_time": "2025-12-18T..."
  }
}
```

### 2. Test Root API
```bash
curl https://your-api.vercel.app/api
```

Expected response:
```json
{
  "message": "CSSC API is running",
  "version": "1.0.0",
  "environment": "production",
  "allowedOrigins": [...]
}
```

### 3. Test CORS
```bash
curl -H "Origin: https://your-frontend.vercel.app" \
     https://your-api.vercel.app/api/cors
```

### 4. Check Logs
```bash
vercel logs your-project --follow --tail=100
```

Look for lines like:
```
✅ Connected to PostgreSQL database
✓ Database connection successful
🚀 Server running on port 5000
```

---

## 🐛 If Still Getting 500 Errors

### Debug Checklist:

- [ ] `DATABASE_URL` is set in Vercel env
- [ ] `JWT_SECRET` is set in Vercel env
- [ ] DATABASE_URL is valid (can connect locally)
- [ ] Neon/PostgreSQL database is running
- [ ] All migrations have been run
- [ ] Check `vercel logs` for specific error
- [ ] Frontend CORS origin is in ALLOWED_ORIGINS

### Check Vercel Logs:
```bash
vercel logs cssc-server --follow
```

Look for error messages like:
- `connection timeout` - Database unreachable
- `ECONNREFUSED` - Database not running
- `3D000` - Database doesn't exist
- `42P01` - Tables don't exist (need migrations)

---

## 📝 Files Modified/Created

| File | Status | Purpose |
|------|--------|---------|
| `config/database-fixed.js` | ✅ Created | Updated DB config with DATABASE_URL support |
| `startup-validation.js` | ✅ Created | Validates startup environment |
| `vercel.json` | ✅ Updated | Enhanced Vercel config |
| `VERCEL_SETUP.md` | ✅ Created | Complete deployment guide |
| `DEBUG_REPORT.md` | ✅ Updated | Full analysis & fixes |

---

## 🚀 Quick Reference

```bash
# Validate locally
npm run validate

# Test with production env vars
NODE_ENV=production node server.js

# Push to Vercel
git push

# Monitor logs
vercel logs

# Test deployed API
curl https://your-api.vercel.app/api/health
```

---

## ⚠️ Common Mistakes

1. **Don't commit `.env` file to git** ✗
   - It's in `.gitignore` - keep it that way!

2. **DATABASE_URL must include SSL** ✗
   - Neon requires: `?sslmode=require`

3. **JWT_SECRET must be long** ✗
   - Use at least 32 random characters
   - Generate with: `openssl rand -base64 32`

4. **Forget to run migrations** ✗
   - Tables won't exist in new database
   - Run migrations before first deploy

5. **Use wrong database credentials** ✗
   - Copy DATABASE_URL from Neon console
   - Don't use local credentials

---

## 📞 Support

If you need help, check:
1. `DEBUG_REPORT.md` - Full analysis of issues
2. `VERCEL_SETUP.md` - Step-by-step guide
3. `vercel logs` - Real-time error messages
4. `/api/health` endpoint - Database status

---

**Created:** 2025-12-18  
**Updated:** 2025-12-18  
**Status:** Ready for Implementation
