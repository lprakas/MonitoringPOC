const express = require('express');
const router = express.Router();

// This will be initialized when the server starts
let monitoringService = null;

// Initialize monitoring service (called from server.js)
router.init = (service) => {
  monitoringService = service;
};

// Get overall metrics
router.get('/', (req, res) => {
  try {
    const metrics = monitoringService.getMetrics();
    res.json({
      success: true,
      data: metrics,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get metrics for specific endpoint
router.get('/endpoint/:id', (req, res) => {
  try {
    const { id } = req.params;
    const endpoints = monitoringService.getEndpointsStatus();
    const endpoint = endpoints.find(ep => ep.id === id);
    
    if (!endpoint) {
      return res.status(404).json({
        success: false,
        error: 'Endpoint not found'
      });
    }
    
    res.json({
      success: true,
      data: {
        id: endpoint.id,
        name: endpoint.name,
        status: endpoint.status,
        responseTime: endpoint.responseTime,
        uptime: endpoint.uptime,
        lastCheck: endpoint.lastCheck,
        error: endpoint.error
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get historical metrics (mock data for now)
router.get('/history', (req, res) => {
  try {
    const { period = '24h', endpoint } = req.query;
    
    // Generate mock historical data
    const now = new Date();
    const dataPoints = [];
    const intervals = period === '24h' ? 24 : period === '7d' ? 168 : 30 * 24; // hours
    
    for (let i = intervals; i >= 0; i--) {
      const timestamp = new Date(now.getTime() - (i * 60 * 60 * 1000));
      dataPoints.push({
        timestamp: timestamp.toISOString(),
        responseTime: Math.floor(Math.random() * 500) + 100,
        uptime: Math.random() > 0.1 ? 100 : 0, // 90% uptime simulation
        requestCount: Math.floor(Math.random() * 1000) + 100,
        errorRate: Math.random() * 5 // 0-5% error rate
      });
    }
    
    res.json({
      success: true,
      data: {
        period,
        endpoint: endpoint || 'all',
        dataPoints,
        summary: {
          averageResponseTime: dataPoints.reduce((sum, dp) => sum + dp.responseTime, 0) / dataPoints.length,
          overallUptime: dataPoints.filter(dp => dp.uptime > 0).length / dataPoints.length * 100,
          totalRequests: dataPoints.reduce((sum, dp) => sum + dp.requestCount, 0),
          averageErrorRate: dataPoints.reduce((sum, dp) => sum + dp.errorRate, 0) / dataPoints.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get real-time metrics summary
router.get('/summary', (req, res) => {
  try {
    const metrics = monitoringService.getMetrics();
    const endpoints = monitoringService.getEndpointsStatus();
    
    const summary = {
      overview: {
        totalEndpoints: metrics.totalEndpoints,
        healthyEndpoints: metrics.healthyEndpoints,
        unhealthyEndpoints: metrics.unhealthyEndpoints,
        overallUptime: metrics.uptimePercentage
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
    };
    
    res.json({
      success: true,
      data: summary,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Reset metrics
router.post('/reset', (req, res) => {
  try {
    // Reset metrics (in a real application, you might want to be more careful about this)
    monitoringService.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      uptime: 0
    };
    
    res.json({
      success: true,
      message: 'Metrics reset successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
