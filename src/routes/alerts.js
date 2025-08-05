const express = require('express');
const router = express.Router();
const AlertService = require('../services/alert');

// This will be initialized when the server starts
let alertService = null;

// Initialize alert service (called from server.js)
router.init = (service) => {
  alertService = service;
};

// Get all alert rules
router.get('/rules', (req, res) => {
  try {
    const rules = alertService.getAlertRules();
    res.json({
      success: true,
      data: rules,
      count: rules.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Add new alert rule
router.post('/rules', (req, res) => {
  try {
    const { name, condition, threshold, recipients, enabled, cooldown } = req.body;
    
    // Validation
    if (!name || !condition) {
      return res.status(400).json({
        success: false,
        error: 'Name and condition are required'
      });
    }

    const validConditions = ['endpoint_down', 'high_response_time', 'error_rate_high'];
    if (!validConditions.includes(condition)) {
      return res.status(400).json({
        success: false,
        error: `Invalid condition. Must be one of: ${validConditions.join(', ')}`
      });
    }

    const rule = {
      id: Date.now().toString(),
      name,
      condition,
      threshold,
      recipients: recipients || [],
      enabled: enabled !== false,
      cooldown: cooldown || 300000 // 5 minutes default
    };

    alertService.addAlertRule(rule);
    
    res.status(201).json({
      success: true,
      message: 'Alert rule added successfully',
      data: rule
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update alert rule
router.put('/rules/:id', (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const updatedRule = alertService.updateAlertRule(id, updates);
    
    if (!updatedRule) {
      return res.status(404).json({
        success: false,
        error: 'Alert rule not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Alert rule updated successfully',
      data: updatedRule
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete alert rule
router.delete('/rules/:id', (req, res) => {
  try {
    const { id } = req.params;
    alertService.removeAlertRule(id);
    
    res.json({
      success: true,
      message: 'Alert rule removed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test alert system
router.post('/test', async (req, res) => {
  try {
    const { recipients } = req.body;
    
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Recipients array is required'
      });
    }

    const result = await alertService.testAlert(recipients);
    
    res.json({
      success: result.success,
      message: result.message
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Trigger manual alert
router.post('/trigger', async (req, res) => {
  try {
    const { type, endpoint, url, error, responseTime, errorRate } = req.body;
    
    if (!type) {
      return res.status(400).json({
        success: false,
        error: 'Alert type is required'
      });
    }

    const alertData = {
      type,
      endpoint: endpoint || 'Test Endpoint',
      url: url || 'https://test.example.com',
      error: error || 'Manual test alert',
      responseTime,
      errorRate,
      timestamp: new Date().toISOString()
    };

    await alertService.sendAlert(alertData);
    
    res.json({
      success: true,
      message: 'Manual alert triggered successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get alert history (mock data for now)
router.get('/history', (req, res) => {
  try {
    const { limit = 50, type, endpoint } = req.query;
    
    // Generate mock alert history
    const alerts = [];
    const alertTypes = ['endpoint_down', 'high_response_time', 'error_rate_high'];
    const endpoints = ['API Gateway', 'User Service', 'Payment API', 'Analytics Service'];
    
    for (let i = 0; i < parseInt(limit); i++) {
      const randomType = type || alertTypes[Math.floor(Math.random() * alertTypes.length)];
      const randomEndpoint = endpoint || endpoints[Math.floor(Math.random() * endpoints.length)];
      const timestamp = new Date(Date.now() - (i * 60 * 60 * 1000)); // Every hour back
      
      alerts.push({
        id: Date.now() + i,
        type: randomType,
        endpoint: randomEndpoint,
        message: `Alert triggered for ${randomEndpoint}`,
        severity: randomType === 'endpoint_down' ? 'critical' : 'warning',
        timestamp: timestamp.toISOString(),
        resolved: Math.random() > 0.3, // 70% resolved
        resolvedAt: Math.random() > 0.3 ? new Date(timestamp.getTime() + (30 * 60 * 1000)).toISOString() : null
      });
    }
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length,
      filters: { type, endpoint, limit }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get alert statistics
router.get('/stats', (req, res) => {
  try {
    const rules = alertService.getAlertRules();
    
    // Mock statistics
    const stats = {
      totalRules: rules.length,
      enabledRules: rules.filter(rule => rule.enabled).length,
      disabledRules: rules.filter(rule => !rule.enabled).length,
      alertsLast24h: Math.floor(Math.random() * 50) + 10,
      alertsLast7d: Math.floor(Math.random() * 200) + 50,
      criticalAlerts: Math.floor(Math.random() * 10) + 2,
      warningAlerts: Math.floor(Math.random() * 30) + 10,
      resolvedAlerts: Math.floor(Math.random() * 80) + 20,
      responseTimeRules: rules.filter(rule => rule.condition === 'high_response_time').length,
      endpointDownRules: rules.filter(rule => rule.condition === 'endpoint_down').length,
      errorRateRules: rules.filter(rule => rule.condition === 'error_rate_high').length
    };
    
    res.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
