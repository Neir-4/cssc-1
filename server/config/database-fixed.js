import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';

dotenv.config();

let poolConfig;

// Determine database configuration based on environment
if (process.env.DATABASE_URL) {
  // For production/Vercel with DATABASE_URL
  console.log('📍 Using DATABASE_URL for connection (production mode)');
  poolConfig = {
    connectionString: process.env.DATABASE_URL,
    max: 3, // Lower pool size for serverless (Vercel)
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    ssl: { rejectUnauthorized: false }, // Required for Neon
  };
} else {
  // For local development
  console.log('📍 Using individual DB env vars for connection (development mode)');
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

// Connection event handlers
pool.on('connect', () => {
  console.log('✅ Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('❌ Database connection error:', err);
  console.error('   Error Code:', err.code);
  console.error('   Error Message:', err.message);
  // Emit to allow upstream handlers to deal with it
});

// Log pool status
pool.on('acquire', () => {
  pool.waitingCount > 0 && console.warn(`⚠️  Database pool waiting: ${pool.waitingCount} queries`);
});

export default pool;
