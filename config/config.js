module.exports = {
  // Server configuration
  server: {
    port: process.env.PORT || 3001,
    host: process.env.HOST || 'localhost',
    env: process.env.NODE_ENV || 'development'
  },

  // Database configuration (for future use)
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    name: process.env.DB_NAME || 'apigee_monitoring',
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password'
  },

  // Apigee configuration
  apigee: {
    managementAPI: process.env.APIGEE_MANAGEMENT_API || 'https://api.enterprise.apigee.com',
    organization: process.env.APIGEE_ORG || '',
    username: process.env.APIGEE_USERNAME || '',
    password: process.env.APIGEE_PASSWORD || '',
    token: process.env.APIGEE_TOKEN || ''
  },

  // Email/SMTP configuration
  email: {
    host: process.env.SMTP_HOST || '',
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'noreply@apigee-monitoring.com'
  },

  // Monitoring configuration
  monitoring: {
    defaultInterval: process.env.DEFAULT_MONITORING_INTERVAL || '*/5 * * * *', // Every 5 minutes
    defaultTimeout: parseInt(process.env.DEFAULT_TIMEOUT) || 5000,
    maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
    alertCooldown: parseInt(process.env.ALERT_COOLDOWN) || 300000 // 5 minutes
  },

  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5,
    maxSize: process.env.LOG_MAX_SIZE || '5m'
  },

  // Security configuration
  security: {
    jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
    jwtExpiration: process.env.JWT_EXPIRATION || '24h',
    corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['http://localhost:3000']
  },

  // Frontend configuration
  frontend: {
    url: process.env.FRONTEND_URL || 'http://localhost:3000',
    buildPath: process.env.FRONTEND_BUILD_PATH || '../public'
  }
};
