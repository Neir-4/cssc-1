# CSSC Backend - Vercel Deployment Guide

## 🚀 Quick Setup for Vercel

### Prerequisites
- Neon PostgreSQL database (or any PostgreSQL instance)
- Vercel account connected to GitHub
- Repository pushed to GitHub

---

## 📝 Step 1: Create Neon PostgreSQL Database

1. Go to [neon.tech](https://neon.tech)
2. Sign up and create a new project
3. Copy the connection string (looks like): 
   ```
   postgresql://user:password@host/database?sslmode=require
   ```

---

## 🔧 Step 2: Set Vercel Environment Variables

1. Go to your Vercel project dashboard
2. Navigate to **Settings → Environment Variables**
3. Add these variables:

```
DATABASE_URL = postgresql://user:pass@host/db?sslmode=require
JWT_SECRET = your_very_long_random_secret_key_here_make_it_strong
NODE_ENV = production
ALLOWED_ORIGINS = https://your-frontend.vercel.app, https://your-custom-domain.com
FRONTEND_URL = https://your-frontend.vercel.app
```

**Important Notes:**
- `DATABASE_URL` is CRITICAL for Vercel
- `JWT_SECRET` should be a long, random string (min 32 characters)
- For multiple origins, use comma-separated values
- Do NOT commit `.env` file to git (already in .gitignore)

---

## 🗄️ Step 3: Initialize Database

### Option A: Using Neon Dashboard
1. Connect to your Neon database
2. Run the migration SQL files from `server/migrations/` folder in order:
   - `000_drop_and_recreate_database.sql`
   - `001_create_users_table.sql`
   - `002_create_rooms_table.sql`
   - `003_create_courses_table.sql`
   - etc.

### Option B: Using Local Script
```bash
# Set your DATABASE_URL first
export DATABASE_URL="postgresql://..."

# Run setup phase 1
npm run setup:phase1

# Run setup phase 2
npm run setup:phase2
```

---

## 📋 Step 4: Verify Database Connection

Check the `/api/health` endpoint:

```bash
curl https://your-backend.vercel.app/api/health
```

Expected response:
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

If you get `"connected": false`, check:
1. DATABASE_URL is set correctly in Vercel
2. Neon database is running
3. Your IP is whitelisted in Neon (if applicable)

---

## 🛠️ Troubleshooting

### Error: 500 Internal Server Error

**Check these in order:**

1. **Verify environment variables**
   ```bash
   vercel env list
   ```

2. **Check Vercel logs**
   ```bash
   vercel logs <project-name> --follow
   ```

3. **Test database locally with Vercel env**
   ```bash
   vercel env pull .env.production.local
   NODE_ENV=production node server.js
   ```

4. **Test health endpoint**
   ```bash
   curl https://your-backend.vercel.app/api/health
   ```

### Error: Database Connection Timeout

**Solutions:**
1. Increase `connectionTimeoutMillis` in `config/database.js`
2. Check Neon database is running
3. Verify DATABASE_URL is correct
4. Check for network/firewall issues

### Error: 401 Unauthorized

**Likely causes:**
1. JWT_SECRET not set in Vercel
2. Frontend sending incorrect Authorization header
3. CORS blocking the request

**Fix:**
```bash
# Test CORS
curl -H "Origin: https://your-frontend.vercel.app" \
     https://your-backend.vercel.app/api/cors

# Test health without auth
curl https://your-backend.vercel.app/api/health
```

---

## 📊 Monitoring & Debugging

### View Server Logs
```bash
vercel logs cssc-server --follow --tail=50
```

### Check Database Status
```bash
# Connect to Neon dashboard and run:
SELECT COUNT(*) as user_count FROM users;
SELECT COUNT(*) as course_count FROM courses;
```

### Monitor Performance
- Vercel Dashboard → Deployments → [Your Deployment] → Monitor
- Look for:
  - Function duration (should be < 30s for requests)
  - Memory usage
  - Error rate

---

## 🔄 Redeployment

After making changes:

```bash
git add .
git commit -m "Fix database config for Vercel"
git push origin main
```

Vercel will automatically redeploy.

---

## 📚 API Endpoints

Base URL: `https://your-backend.vercel.app/api`

- `GET /` - API info
- `GET /api` - API status
- `GET /api/health` - Health check
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/courses` - List courses
- `GET /api/schedule` - Get schedule
- `GET /api/materials/:courseId` - Get course materials
- `POST /api/announcements` - Create announcement

---

## ✅ Verification Checklist

- [ ] DATABASE_URL set in Vercel env variables
- [ ] JWT_SECRET set in Vercel env variables
- [ ] NODE_ENV = production in Vercel
- [ ] Neon database created and initialized
- [ ] Database migrations run successfully
- [ ] `/api/health` endpoint returns 200 with connected: true
- [ ] CORS origins configured correctly
- [ ] Frontend can connect to backend
- [ ] Login works
- [ ] Schedule data loads

---

## 🆘 Need Help?

If you're still getting 500 errors:

1. Check `vercel logs` for specific error message
2. Test `/api/health` endpoint
3. Verify DATABASE_URL by connecting directly
4. Check `.env` is in .gitignore (don't commit secrets!)
5. Review DEBUG_REPORT.md for common issues

---

**Last Updated:** 2025-12-18
