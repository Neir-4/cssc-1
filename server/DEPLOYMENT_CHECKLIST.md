# ✅ CSSC Vercel Deployment Checklist

## Pre-Deployment Checklist

### 1. Database Setup
- [ ] Created Neon PostgreSQL database
- [ ] Copied DATABASE_URL from Neon
- [ ] DATABASE_URL includes `?sslmode=require`
- [ ] Ran all migrations on the database
- [ ] Can connect to database from local machine

### 2. Environment Variables (Local Testing)
- [ ] Created `.env.local` file (should NOT be in git)
- [ ] Set DATABASE_URL for production database
- [ ] Set JWT_SECRET (min 32 characters, random)
- [ ] Set NODE_ENV=production for testing
- [ ] Set FRONTEND_URL to your frontend domain

### 3. Code Changes
- [ ] Updated `config/database.js` with DATABASE_URL support
- [ ] Reviewed `startup-validation.js` file
- [ ] Updated `vercel.json` configuration
- [ ] `.env` is in `.gitignore` (not committed)
- [ ] `.env.local` is NOT committed

### 4. Local Testing
- [ ] Ran `npm run validate` successfully
- [ ] Started server with `NODE_ENV=production node server.js`
- [ ] Server logs show: "✅ Connected to PostgreSQL database"
- [ ] `/api/health` returns 200 with database connected
- [ ] `/api` endpoint returns API info
- [ ] Can make requests from frontend

### 5. Git Repository
- [ ] Committed all changes with meaningful message
- [ ] Pushed to GitHub main/master branch
- [ ] Verified no `.env` file in git history

### 6. Vercel Configuration
- [ ] Linked GitHub repository to Vercel
- [ ] Verified production branch is selected
- [ ] Added DATABASE_URL to Environment Variables
- [ ] Added JWT_SECRET to Environment Variables
- [ ] Added ALLOWED_ORIGINS to Environment Variables
- [ ] All vars set for Production environment

### 7. Deployment
- [ ] Vercel redeploy triggered from GitHub push
- [ ] Build completed successfully
- [ ] No build errors in Vercel dashboard
- [ ] Deployment shows "Ready" status

---

## Post-Deployment Testing

### 1. API Endpoints
- [ ] `https://your-api.vercel.app/api` returns 200
- [ ] `https://your-api.vercel.app/api/health` returns database connected
- [ ] Check `vercel logs your-project` for errors
- [ ] No 500 errors in logs

### 2. Database Connection
- [ ] Health endpoint shows: `"connected": true`
- [ ] Database response time displayed
- [ ] Can query data from routes

### 3. CORS Configuration
- [ ] Frontend can make requests without CORS errors
- [ ] OPTIONS preflight requests respond 200
- [ ] Credentials: true is working

### 4. Authentication
- [ ] Can register new user at `/api/auth/register`
- [ ] Can login at `/api/auth/login`
- [ ] JWT token is returned
- [ ] Token can be used for authenticated requests

### 5. Main Functionality
- [ ] Can fetch courses at `/api/courses`
- [ ] Can fetch schedule at `/api/schedule`
- [ ] Can upload materials at `/api/materials`
- [ ] Can create announcements at `/api/announcements`
- [ ] All endpoints working as expected

---

## Troubleshooting

### If getting 500 errors:

1. **Check Vercel Logs**
   ```bash
   vercel logs <project> --follow --tail=50
   ```

2. **Verify Environment Variables**
   ```bash
   vercel env list
   ```

3. **Test Health Endpoint**
   ```bash
   curl https://your-api.vercel.app/api/health
   ```

4. **Check Database is Running**
   - Go to Neon dashboard
   - Verify database status

5. **Review DATABASE_URL**
   - Should start with: `postgresql://`
   - Should include: `?sslmode=require`
   - No spaces or special characters

6. **Check Logs for Specific Errors**
   - Connection timeout → Database unreachable
   - 3D000 → Database doesn't exist
   - 42P01 → Tables don't exist (run migrations)
   - ECONNREFUSED → Database not running

### If CORS Errors:

1. **Check ALLOWED_ORIGINS**
   ```bash
   curl https://your-api.vercel.app/api/cors
   ```

2. **Add Frontend URL to ALLOWED_ORIGINS**
   - Go to Vercel Settings → Environment Variables
   - Update ALLOWED_ORIGINS value
   - Redeploy

3. **Test CORS Request**
   ```bash
   curl -H "Origin: https://your-frontend.vercel.app" \
        https://your-api.vercel.app/api
   ```

### If Authentication Fails:

1. **Verify JWT_SECRET is set**
   - In Vercel: Settings → Environment Variables
   - Should have a strong random string

2. **Check token generation**
   - Register new user
   - Check response has "token" field
   - Token should be a long string

3. **Verify token validation**
   - Try authenticated request
   - Include: `Authorization: Bearer <token>`

---

## Success Criteria

✅ All tests passing  
✅ No 500 errors in logs  
✅ `/api/health` shows database connected  
✅ Frontend can login and use app  
✅ All routes returning data  
✅ CORS working correctly  

---

## Monitoring & Maintenance

### Regular Checks
- [ ] Weekly: Check Vercel deployment status
- [ ] Weekly: Review error logs
- [ ] Monthly: Check database performance
- [ ] Monthly: Update dependencies (npm update)

### Scaling
- If getting rate limited:
  - Increase RATE_LIMIT_MAX_REQUESTS in Vercel env
  
- If database pool exhausted:
  - Increase max pool size in `config/database.js`
  - Monitor Neon connection usage

### Backups
- [ ] Neon auto-backups enabled
- [ ] Periodic manual exports of data
- [ ] Git repository backed up

---

## Support & References

- **DEBUG_REPORT.md** - Full analysis of issues
- **VERCEL_SETUP.md** - Detailed setup guide
- **IMPLEMENTATION_GUIDE.md** - Step-by-step fixes
- **Neon Docs** - https://neon.tech/docs
- **Vercel Docs** - https://vercel.com/docs

---

**Checklist Created:** 2025-12-18  
**Last Updated:** 2025-12-18  
**Status:** Ready to Use
