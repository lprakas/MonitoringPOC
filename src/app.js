const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
const axios = require('axios');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3001",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Email configuration
const emailTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Simple in-memory storage
let endpoints = [];
let metrics = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  averageResponseTime: 0
};

// Alert configuration
let alertConfig = {
  enabled: false,
  emailRecipients: [],
  cooldownPeriod: 300000, // 5 minutes in milliseconds
  lastAlerts: {} // Track last alert time for each endpoint
};

// Email alert functions
async function sendAlert(endpoint, status, error = null) {
  if (!alertConfig.enabled || alertConfig.emailRecipients.length === 0) {
    return;
  }

  // Check cooldown period to avoid spam
  const now = Date.now();
  const lastAlert = alertConfig.lastAlerts[endpoint.id];
  
  if (lastAlert && (now - lastAlert) < alertConfig.cooldownPeriod) {
    console.log(`⏳ Alert cooldown active for ${endpoint.name}, skipping email`);
    return;
  }

  const subject = `🚨 API Alert: ${endpoint.name} is ${status}`;
  const statusEmoji = status === 'healthy' ? '✅' : '❌';
  const statusColor = status === 'healthy' ? '#4CAF50' : '#F44336';
  
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: ${statusColor}; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
        <h2 style="margin: 0;">${statusEmoji} API Monitoring Alert</h2>
      </div>
      <div style="background: #f9f9f9; padding: 20px; border-radius: 0 0 8px 8px;">
        <h3 style="color: #333; margin-top: 0;">Endpoint Status Change</h3>
        <div style="background: white; padding: 15px; border-radius: 4px; margin: 10px 0;">
          <p><strong>API Name:</strong> ${endpoint.name}</p>
          <p><strong>URL:</strong> ${endpoint.url}</p>
          <p><strong>Status:</strong> <span style="color: ${statusColor}; font-weight: bold;">${status.toUpperCase()}</span></p>
          <p><strong>Last Check:</strong> ${new Date(endpoint.lastCheck).toLocaleString()}</p>
          <p><strong>Response Time:</strong> ${endpoint.responseTime}ms</p>
          ${error ? `<p><strong>Error:</strong> <span style="color: #F44336;">${error}</span></p>` : ''}
        </div>
        <div style="margin-top: 20px; padding: 15px; background: #e3f2fd; border-radius: 4px;">
          <p style="margin: 0; color: #1976d2;">
            <strong>Dashboard:</strong> <a href="http://localhost:${PORT}" style="color: #1976d2;">View Monitoring Dashboard</a>
          </p>
        </div>
      </div>
    </div>
  `;

  const textContent = `
API Monitoring Alert

Endpoint: ${endpoint.name}
URL: ${endpoint.url}
Status: ${status.toUpperCase()}
Last Check: ${new Date(endpoint.lastCheck).toLocaleString()}
Response Time: ${endpoint.responseTime}ms
${error ? `Error: ${error}` : ''}

Dashboard: http://localhost:${PORT}
  `;

  try {
    await emailTransporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: alertConfig.emailRecipients.join(', '),
      subject: subject,
      text: textContent,
      html: htmlContent
    });

    alertConfig.lastAlerts[endpoint.id] = now;
    console.log(`📧 Alert sent for ${endpoint.name} (${status})`);
    
    // Emit alert to connected clients
    io.to('monitoring-updates').emit('alert-sent', {
      endpointId: endpoint.id,
      endpointName: endpoint.name,
      status: status,
      timestamp: new Date().toISOString(),
      recipients: alertConfig.emailRecipients.length
    });

  } catch (emailError) {
    console.error(`❌ Failed to send alert email: ${emailError.message}`);
  }
}

async function testEmailConnection() {
  try {
    await emailTransporter.verify();
    console.log('✅ Email connection verified');
    return { success: true, message: 'Email connection verified' };
  } catch (error) {
    console.error(`❌ Email connection failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// Health check function
async function checkEndpoint(endpoint) {
  const startTime = Date.now();
  const previousStatus = endpoint.status;
  
  try {
    console.log(`🔍 Checking ${endpoint.name}: ${endpoint.url}`);
    
    const response = await axios({
      method: endpoint.method,
      url: endpoint.url,
      timeout: endpoint.timeout,
      validateStatus: (status) => status === endpoint.expectedStatus
    });

    const responseTime = Date.now() - startTime;
    
    // Update endpoint
    endpoint.status = 'healthy';
    endpoint.lastCheck = new Date().toISOString();
    endpoint.responseTime = responseTime;
    endpoint.error = null;
    
    // Update metrics
    metrics.totalRequests++;
    metrics.successfulRequests++;
    updateAverageResponseTime(responseTime);

    console.log(`✅ ${endpoint.name} is healthy (${responseTime}ms)`);
    
    // Send recovery alert if endpoint was previously unhealthy
    if (previousStatus === 'unhealthy') {
      await sendAlert(endpoint, 'healthy');
    }
    
    // Emit real-time update
    io.to('monitoring-updates').emit('endpoint-update', {
      id: endpoint.id,
      status: 'healthy',
      responseTime,
      timestamp: endpoint.lastCheck
    });

  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    // Update endpoint
    endpoint.status = 'unhealthy';
    endpoint.lastCheck = new Date().toISOString();
    endpoint.responseTime = responseTime;
    endpoint.error = error.message;
    
    // Update metrics
    metrics.totalRequests++;
    metrics.failedRequests++;
    
    console.log(`❌ ${endpoint.name} is unhealthy: ${error.message}`);
    
    // Send alert for unhealthy endpoint
    if (previousStatus !== 'unhealthy') {
      await sendAlert(endpoint, 'unhealthy', error.message);
    }
    
    // Emit real-time update
    io.to('monitoring-updates').emit('endpoint-update', {
      id: endpoint.id,
      status: 'unhealthy',
      error: error.message,
      responseTime,
      timestamp: endpoint.lastCheck
    });
  }
}

function updateAverageResponseTime(newResponseTime) {
  if (metrics.totalRequests === 1) {
    metrics.averageResponseTime = newResponseTime;
  } else {
    metrics.averageResponseTime = 
      (metrics.averageResponseTime * (metrics.totalRequests - 1) + newResponseTime) / metrics.totalRequests;
  }
}

// Start monitoring all endpoints
function startMonitoring() {
  setInterval(() => {
    endpoints.forEach(endpoint => {
      checkEndpoint(endpoint);
    });
  }, 30000); // Check every 30 seconds
  
  console.log('🔄 Monitoring started - checking endpoints every 30 seconds');
}

// API Routes
app.get('/api/monitoring/endpoints', (req, res) => {
  res.json({ success: true, data: endpoints, count: endpoints.length });
});

app.post('/api/monitoring/endpoints', (req, res) => {
  const { name, url, method = 'GET', expectedStatus = 200, timeout = 5000 } = req.body;
  
  if (!name || !url) {
    return res.status(400).json({ success: false, error: 'Name and URL are required' });
  }

  const endpoint = {
    id: Date.now().toString(),
    name, url, method, expectedStatus, timeout,
    status: 'unknown', lastCheck: null, responseTime: null, error: null
  };

  endpoints.push(endpoint);
  console.log(`➕ Added endpoint: ${name} - ${url}`);
  
  res.status(201).json({ success: true, message: 'Endpoint added successfully', data: endpoint });
});

app.post('/api/monitoring/endpoints/:id/check', async (req, res) => {
  try {
    const { id } = req.params;
    const endpoint = endpoints.find(ep => ep.id === id);
    
    if (!endpoint) {
      return res.status(404).json({ success: false, error: 'Endpoint not found' });
    }
    
    await checkEndpoint(endpoint);
    
    res.json({
      success: true,
      message: 'Manual check completed',
      data: {
        id: endpoint.id,
        name: endpoint.name,
        status: endpoint.status,
        responseTime: endpoint.responseTime,
        lastCheck: endpoint.lastCheck,
        error: endpoint.error
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/monitoring/endpoints/:id', (req, res) => {
  const { id } = req.params;
  const index = endpoints.findIndex(ep => ep.id === id);
  
  if (index !== -1) {
    const removed = endpoints.splice(index, 1)[0];
    console.log(`🗑️ Removed endpoint: ${removed.name}`);
  }
  
  res.json({ success: true, message: 'Endpoint removed successfully' });
});

app.get('/api/monitoring/apigee/test-connection', (req, res) => {
  const hasCredentials = process.env.APIGEE_ORG && process.env.APIGEE_USERNAME;
  
  if (hasCredentials) {
    res.json({
      success: true,
      data: { success: true, organization: process.env.APIGEE_ORG, message: 'Credentials configured' }
    });
  } else {
    res.json({
      success: false, 
      data: { success: false, error: 'Apigee credentials not configured' }
    });
  }
});

app.get('/api/monitoring/apigee/proxies', (req, res) => {
  const mockProxies = ['customer-api', 'payment-service', 'user-management', 'notification-api'];
  res.json({ success: true, data: mockProxies, count: mockProxies.length });
});

app.post('/api/monitoring/apigee/generate-endpoints', (req, res) => {
  const { environment = 'test' } = req.body;
  
  const newEndpoints = [
    {
      id: `apigee-customer-api-${environment}`,
      name: `Customer API (${environment})`,
      url: `https://${process.env.APIGEE_ORG}-${environment}.apigee.net/customer-api`,
      method: 'GET', expectedStatus: 200, timeout: 5000,
      status: 'unknown', lastCheck: null, responseTime: null, error: null
    },
    {
      id: `apigee-payment-service-${environment}`,
      name: `Payment Service (${environment})`,
      url: `https://${process.env.APIGEE_ORG}-${environment}.apigee.net/payment-service`,
      method: 'GET', expectedStatus: 200, timeout: 5000,
      status: 'unknown', lastCheck: null, responseTime: null, error: null
    }
  ];
  
  endpoints.push(...newEndpoints);
  
  res.json({
    success: true,
    message: `Generated and added ${newEndpoints.length} endpoints for monitoring`,
    data: { generated: newEndpoints.length, added: newEndpoints.length, environment }
  });
});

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
      }
    }
  });
});

// Email Alert API Routes
app.get('/api/alerts/config', (req, res) => {
  res.json({
    success: true,
    data: {
      enabled: alertConfig.enabled,
      emailRecipients: alertConfig.emailRecipients,
      cooldownPeriod: alertConfig.cooldownPeriod,
      lastAlerts: alertConfig.lastAlerts,
      emailConfigured: !!(process.env.SMTP_HOST && process.env.SMTP_USER)
    }
  });
});

app.post('/api/alerts/config', (req, res) => {
  const { enabled, emailRecipients, cooldownPeriod } = req.body;
  
  if (enabled !== undefined) alertConfig.enabled = enabled;
  if (emailRecipients !== undefined) alertConfig.emailRecipients = emailRecipients;
  if (cooldownPeriod !== undefined) alertConfig.cooldownPeriod = cooldownPeriod;
  
  console.log(`📧 Alert configuration updated: enabled=${alertConfig.enabled}, recipients=${alertConfig.emailRecipients.length}`);
  
  res.json({
    success: true,
    message: 'Alert configuration updated',
    data: {
      enabled: alertConfig.enabled,
      emailRecipients: alertConfig.emailRecipients,
      cooldownPeriod: alertConfig.cooldownPeriod
    }
  });
});

app.post('/api/alerts/test', async (req, res) => {
  try {
    if (!alertConfig.emailRecipients.length) {
      return res.status(400).json({
        success: false,
        error: 'No email recipients configured'
      });
    }

    // Test email connection first
    const connectionTest = await testEmailConnection();
    if (!connectionTest.success) {
      return res.status(500).json({
        success: false,
        error: `Email connection failed: ${connectionTest.error}`
      });
    }

    // Send test email
    const testEmail = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: alertConfig.emailRecipients.join(', '),
      subject: '🧪 Test Alert - Apigee Monitoring System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #2196F3; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
            <h2 style="margin: 0;">🧪 Test Email Alert</h2>
          </div>
          <div style="background: #f9f9f9; padding: 20px; border-radius: 0 0 8px 8px;">
            <p>This is a test email to verify that your Apigee monitoring system can send alerts successfully.</p>
            <div style="background: white; padding: 15px; border-radius: 4px; margin: 15px 0;">
              <p><strong>Test Details:</strong></p>
              <p>• Email configuration: ✅ Working</p>
              <p>• Alert system: ✅ Active</p>
              <p>• Timestamp: ${new Date().toLocaleString()}</p>
            </div>
            <p style="color: #666;">If you received this email, your alert system is configured correctly!</p>
          </div>
        </div>
      `,
      text: `Test Alert - Apigee Monitoring System\n\nThis is a test email to verify that your monitoring system can send alerts successfully.\n\nTimestamp: ${new Date().toLocaleString()}`
    };

    await emailTransporter.sendMail(testEmail);

    res.json({
      success: true,
      message: 'Test email sent successfully',
      data: {
        recipients: alertConfig.emailRecipients,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error(`❌ Test email failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get('/api/alerts/test-connection', async (req, res) => {
  const result = await testEmailConnection();
  res.json({ success: true, data: result });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Socket.io
io.on('connection', (socket) => {
  console.log(`✅ Client connected: ${socket.id}`);
  socket.on('disconnect', () => console.log(`❌ Client disconnected: ${socket.id}`));
  socket.on('subscribe-to-monitoring', () => {
    console.log(`📡 Client ${socket.id} subscribed to monitoring`);
    socket.join('monitoring-updates');
  });
});

server.listen(PORT, () => {
  console.log(`\n🚀 Apigee Monitoring Server running on port ${PORT}`);
  console.log(`🌐 Dashboard: http://localhost:${PORT}`);
  console.log(`🏢 Apigee Org: ${process.env.APIGEE_ORG || 'Not configured'}`);
  console.log(`📊 Ready to monitor your APIs!\n`);
  
  // Start monitoring
  startMonitoring();
});

module.exports = app;
