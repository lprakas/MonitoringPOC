const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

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
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// Simple in-memory storage for demo
let endpoints = [];
let metrics = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  averageResponseTime: 0
};

// Basic monitoring endpoints
app.get('/api/monitoring/endpoints', (req, res) => {
  res.json({
    success: true,
    data: endpoints,
    count: endpoints.length
  });
});

app.post('/api/monitoring/endpoints', (req, res) => {
  const { name, url, method = 'GET', expectedStatus = 200, timeout = 5000 } = req.body;
  
  if (!name || !url) {
    return res.status(400).json({
      success: false,
      error: 'Name and URL are required'
    });
  }

  const endpoint = {
    id: Date.now().toString(),
    name,
    url,
    method,
    expectedStatus,
    timeout,
    status: 'unknown',
    lastCheck: null,
    responseTime: null,
    error: null
  };

  endpoints.push(endpoint);
  
  res.status(201).json({
    success: true,
    message: 'Endpoint added successfully',
    data: endpoint
  });
});

app.delete('/api/monitoring/endpoints/:id', (req, res) => {
  const { id } = req.params;
  const index = endpoints.findIndex(ep => ep.id === id);
  
  if (index !== -1) {
    endpoints.splice(index, 1);
  }
  
  res.json({
    success: true,
    message: 'Endpoint removed successfully'
  });
});

// Apigee test connection
app.get('/api/monitoring/apigee/test-connection', async (req, res) => {
  try {
    // Simple test - just check if credentials are configured
    const hasCredentials = process.env.APIGEE_ORG && (process.env.APIGEE_USERNAME || process.env.APIGEE_TOKEN);
    
    if (hasCredentials) {
      res.json({
        success: true,
        data: {
          success: true,
          organization: process.env.APIGEE_ORG,
          message: 'Credentials configured'
        }
      });
    } else {
      res.json({
        success: false,
        data: {
          success: false,
          error: 'Apigee credentials not configured'
        }
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Mock Apigee proxies endpoint
app.get('/api/monitoring/apigee/proxies', (req, res) => {
  const mockProxies = [
    'customer-api',
    'payment-service',
    'user-management',
    'notification-api',
    'analytics-service'
  ];
  
  res.json({
    success: true,
    data: mockProxies,
    count: mockProxies.length
  });
});

// Mock deployed proxies
app.get('/api/monitoring/apigee/deployed/:environment', (req, res) => {
  const { environment } = req.params;
  
  const mockDeployed = [
    { name: 'customer-api', environment, revision: '1' },
    { name: 'payment-service', environment, revision: '2' },
    { name: 'user-management', environment, revision: '1' }
  ];
  
  res.json({
    success: true,
    data: mockDeployed,
    count: mockDeployed.length
  });
});

// Generate endpoints
app.post('/api/monitoring/apigee/generate-endpoints', (req, res) => {
  const { environment = 'test' } = req.body;
  
  const newEndpoints = [
    {
      id: `apigee-customer-api-${environment}`,
      name: `Customer API (${environment})`,
      url: `https://${process.env.APIGEE_ORG}-${environment}.apigee.net/customer-api`,
      method: 'GET',
      expectedStatus: 200,
      timeout: 5000,
      status: 'unknown',
      lastCheck: null,
      responseTime: null,
      error: null
    },
    {
      id: `apigee-payment-service-${environment}`,
      name: `Payment Service (${environment})`,
      url: `https://${process.env.APIGEE_ORG}-${environment}.apigee.net/payment-service`,
      method: 'GET',
      expectedStatus: 200,
      timeout: 5000,
      status: 'unknown',
      lastCheck: null,
      responseTime: null,
      error: null
    }
  ];
  
  endpoints.push(...newEndpoints);
  
  res.json({
    success: true,
    message: `Generated and added ${newEndpoints.length} endpoints for monitoring`,
    data: {
      generated: newEndpoints.length,
      added: newEndpoints.length,
      environment
    }
  });
});

// Metrics endpoints
app.get('/api/metrics/summary', (req, res) => {
  const healthyEndpoints = endpoints.filter(ep => ep.status === 'healthy').length;
  const unhealthyEndpoints = endpoints.filter(ep => ep.status === 'unhealthy').length;
  
  res.json({
    success: true,
    data: {
      overview: {
        totalEndpoints: endpoints.length,
        healthyEndpoints,
        unhealthyEndpoints,
        overallUptime: endpoints.length > 0 ? (healthyEndpoints / endpoints.length) * 100 : 100
      },
      performance: {
        totalRequests: metrics.totalRequests,
        successfulRequests: metrics.successfulRequests,
        failedRequests: metrics.failedRequests,
        averageResponseTime: Math.round(metrics.averageResponseTime),
        successRate: metrics.totalRequests > 0 ? (metrics.successfulRequests / metrics.totalRequests * 100) : 0
      },
      endpoints: endpoints.map(ep => ({
        id: ep.id,
        name: ep.name,
        status: ep.status,
        responseTime: ep.responseTime,
        lastCheck: ep.lastCheck
      }))
    }
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
  
  socket.on('subscribe-to-monitoring', (data) => {
    console.log(`Client ${socket.id} subscribed to monitoring updates`);
    socket.join('monitoring-updates');
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

server.listen(PORT, () => {
  console.log(`✅ Apigee Monitoring Server running on port ${PORT}`);
  console.log(`🌐 Dashboard: http://localhost:${PORT}`);
  console.log(`🏢 Apigee Org: ${process.env.APIGEE_ORG || 'Not configured'}`);
});

module.exports = app;
