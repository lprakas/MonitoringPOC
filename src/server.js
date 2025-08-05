const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const logger = require('./utils/logger');
const apigeemonitoringRoutes = require('./routes/monitoring-simple');
const metricsRoutes = require('./routes/metrics');
const alertsRoutes = require('./routes/alerts');
const MonitoringService = require('./services/monitoring');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) }}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// Initialize monitoring service with socket.io
const monitoringService = new MonitoringService(io);

// Initialize routes with services
if (typeof apigeemonitoringRoutes.init === 'function') {
  apigeemonitoringRoutes.init(monitoringService);
}
if (typeof metricsRoutes.init === 'function') {
  metricsRoutes.init(monitoringService);
}
if (typeof alertsRoutes.init === 'function') {
  alertsRoutes.init(monitoringService.alertService);
}

// Routes
app.use('/api/monitoring', apigeemonitoringRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/alerts', alertsRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
  
  socket.on('subscribe-to-monitoring', (data) => {
    logger.info(`Client ${socket.id} subscribed to monitoring updates`);
    socket.join('monitoring-updates');
  });
});

// Start monitoring service
monitoringService.start();

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  monitoringService.stop();
  server.close(() => {
    logger.info('Process terminated');
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  monitoringService.stop();
  server.close(() => {
    logger.info('Process terminated');
  });
});

server.listen(PORT, () => {
  logger.info(`Apigee Monitoring Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
