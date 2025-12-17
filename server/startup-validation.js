import pool from './database.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Comprehensive startup validation for the CSSC backend
 * Ensures all critical components are configured and working
 */
export const validateStartup = async () => {
  console.log('\n🔍 Starting CSSC Backend Validation...\n');

  const results = {
    valid: true,
    warnings: [],
    errors: [],
    info: {},
  };

  // 1. Check environment
  console.log('📌 1. Checking environment variables...');
  
  if (!process.env.JWT_SECRET) {
    results.errors.push('JWT_SECRET is not set');
  } else {
    results.info.jwt_secret_set = true;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  results.info.environment = process.env.NODE_ENV || 'development';
  results.info.serverless = !!process.env.VERCEL;

  if (process.env.DATABASE_URL) {
    results.info.using_database_url = true;
    console.log('   ✓ Using DATABASE_URL (recommended for Vercel)');
  } else if (process.env.DB_HOST && process.env.DB_USER && process.env.DB_PASSWORD) {
    results.info.using_individual_vars = true;
    console.log('   ✓ Using individual DB environment variables');
  } else {
    results.warnings.push('Database configuration incomplete - using defaults');
  }

  if (!process.env.FRONTEND_URL && isProduction) {
    results.warnings.push('FRONTEND_URL not set - CORS might fail');
  } else {
    results.info.frontend_url = process.env.FRONTEND_URL || 'http://localhost:5173';
  }

  // 2. Test database connection
  console.log('📌 2. Testing database connection...');
  
  try {
    const startTime = Date.now();
    const result = await pool.query('SELECT NOW() as current_time, version() as db_version');
    const duration = Date.now() - startTime;
    
    results.info.database = {
      connected: true,
      response_time_ms: duration,
      server_time: result.rows[0].current_time,
      postgres_version: result.rows[0].db_version.split(' ')[0],
    };
    
    console.log(`   ✓ Database connected in ${duration}ms`);
    console.log(`   ✓ PostgreSQL version: ${result.rows[0].db_version.split(' ')[0]}`);
  } catch (error) {
    results.errors.push(`Database connection failed: ${error.message}`);
    results.valid = false;
    
    console.error(`   ✗ Connection failed: ${error.message}`);
    console.error(`   ✗ Error code: ${error.code}`);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('   💡 Suggestion: PostgreSQL is not running or unreachable');
    } else if (error.code === '3D000') {
      console.error('   💡 Suggestion: Database does not exist - run migrations');
    } else if (error.code === '42P01') {
      console.error('   💡 Suggestion: Tables do not exist - run migrations');
    } else if (error.code === 'ENOTFOUND') {
      console.error('   💡 Suggestion: Database host is not resolvable - check DATABASE_URL');
    }
    
    throw error; // Don't continue if database is down
  }

  // 3. Check critical tables exist
  console.log('📌 3. Checking database tables...');
  
  const requiredTables = ['users', 'courses', 'class_schedules'];
  
  for (const table of requiredTables) {
    try {
      const result = await pool.query(
        `SELECT COUNT(*) as count FROM ${table}`
      );
      const count = result.rows[0].count;
      console.log(`   ✓ Table '${table}' exists (${count} records)`);
    } catch (error) {
      results.warnings.push(`Table '${table}' does not exist or is not accessible`);
      console.warn(`   ⚠ Table '${table}' check failed: ${error.message}`);
    }
  }

  // 4. Test CORS configuration
  console.log('📌 4. Checking CORS configuration...');
  
  const allowedOrigins = (process.env.ALLOWED_ORIGINS ||
    'https://cssc-lyart.vercel.app, http://localhost:5173,http://localhost:5174,https://csscayamgeprek.vercel.app,https://csscayamgeprek-tau.vercel.app'
  )
    .split(',')
    .map((s) => s.trim());
  
  results.info.cors_origins = allowedOrigins;
  console.log(`   ✓ Allowed origins: ${allowedOrigins.length} configured`);

  // 5. Summary
  console.log('\n' + '='.repeat(60));
  if (results.valid) {
    console.log('✅ ALL CHECKS PASSED - Server ready to start\n');
  } else {
    console.log('❌ VALIDATION FAILED - Critical errors found\n');
  }

  if (results.errors.length > 0) {
    console.log('ERRORS:');
    results.errors.forEach((e) => console.log(`  ❌ ${e}`));
  }

  if (results.warnings.length > 0) {
    console.log('\nWARNINGS:');
    results.warnings.forEach((w) => console.log(`  ⚠️  ${w}`));
  }

  console.log('\nINFO:');
  console.log(`  Environment: ${results.info.environment}`);
  console.log(`  Serverless: ${results.info.serverless}`);
  if (results.info.database?.connected) {
    console.log(`  Database: Connected (${results.info.database.response_time_ms}ms)`);
  }
  console.log('='.repeat(60) + '\n');

  return results;
};

// Run validation if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const results = await validateStartup();
    if (!results.valid) {
      process.exit(1);
    }
  } catch (error) {
    console.error('Fatal validation error:', error);
    process.exit(1);
  }
}

export default validateStartup;
