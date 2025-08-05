const express = require('express');
const router = express.Router();
const MonitoringService = require('../services/monitoring');
const ApigeeService = require('../services/apigee');

// This will be initialized when the server starts
let monitoringService = null;
const apigeeService = new ApigeeService();

// Initialize monitoring service (called from server.js)
router.init = (service) => {
  monitoringService = service;
};

// Get all monitored endpoints
router.get('/endpoints', (req, res) => {
  try {
    const endpoints = monitoringService.getEndpointsStatus();
    res.json({
      success: true,
      data: endpoints,
      count: endpoints.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Add new endpoint to monitor
router.post('/endpoints', (req, res) => {
  try {
    const { name, url, method, headers, expectedStatus, timeout, interval } = req.body;
    
    // Validation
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
      method: method || 'GET',
      headers: headers || {},
      expectedStatus: expectedStatus || 200,
      timeout: timeout || 5000,
      interval: interval || '*/5 * * * *' // Every 5 minutes by default
    };

    monitoringService.addEndpoint(endpoint);
    
    res.status(201).json({
      success: true,
      message: 'Endpoint added successfully',
      data: endpoint
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update endpoint
router.put('/endpoints/:id', (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove old endpoint
    monitoringService.removeEndpoint(id);
    
    // Add updated endpoint
    const updatedEndpoint = { id, ...updates };
    monitoringService.addEndpoint(updatedEndpoint);
    
    res.json({
      success: true,
      message: 'Endpoint updated successfully',
      data: updatedEndpoint
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Remove endpoint
router.delete('/endpoints/:id', (req, res) => {
  try {
    const { id } = req.params;
    monitoringService.removeEndpoint(id);
    
    res.json({
      success: true,
      message: 'Endpoint removed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Trigger manual check for specific endpoint
router.post('/endpoints/:id/check', async (req, res) => {
  try {
    const { id } = req.params;
    await monitoringService.checkEndpoint(id);
    
    res.json({
      success: true,
      message: 'Manual check triggered successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get Apigee-specific analytics
router.get('/apigee/analytics', async (req, res) => {
  try {
    const { organization, environment, apiProxy } = req.query;
    
    if (!organization || !environment) {
      return res.status(400).json({
        success: false,
        error: 'Organization and environment are required'
      });
    }

    const analytics = await monitoringService.getApigeeAnalytics(organization, environment, apiProxy);
    
    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get Apigee API proxies
router.get('/apigee/proxies', async (req, res) => {
  try {
    const proxies = await apigeeService.getApiProxies();
    
    res.json({
      success: true,
      data: proxies,
      count: proxies.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get Apigee environments
router.get('/apigee/environments', async (req, res) => {
  try {
    const environments = await apigeeService.getEnvironments();
    
    res.json({
      success: true,
      data: environments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get deployed proxies in an environment
router.get('/apigee/deployed/:environment', async (req, res) => {
  try {
    const { environment } = req.params;
    const deployedProxies = await apigeeService.getDeployedProxies(environment);
    
    res.json({
      success: true,
      data: deployedProxies,
      count: deployedProxies.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Generate monitoring endpoints from Apigee proxies
router.post('/apigee/generate-endpoints', async (req, res) => {
  try {
    const { environment = 'test' } = req.body;
    const endpoints = await apigeeService.generateMonitoringEndpoints(environment);
    
    // Add generated endpoints to monitoring service
    let addedCount = 0;
    for (const endpoint of endpoints) {
      try {
        monitoringService.addEndpoint(endpoint);
        addedCount++;
      } catch (error) {
        console.error(`Error adding endpoint ${endpoint.name}:`, error.message);
      }
    }
    
    res.json({
      success: true,
      message: `Generated and added ${addedCount} endpoints for monitoring`,
      data: {
        generated: endpoints.length,
        added: addedCount,
        environment
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test Apigee connection
router.get('/apigee/test-connection', async (req, res) => {
  try {
    const result = await apigeeService.testConnection();
    
    res.json({
      success: result.success,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get proxy analytics
router.get('/apigee/proxy/:proxyName/analytics', async (req, res) => {
  try {
    const { proxyName } = req.params;
    const { environment = 'test', timeRange = '1d' } = req.query;
    
    const analytics = await apigeeService.getProxyAnalytics(proxyName, environment, timeRange);
    
    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get monitoring status
router.get('/status', (req, res) => {
  try {
    const metrics = monitoringService.getMetrics();
    const endpoints = monitoringService.getEndpointsStatus();
    
    res.json({
      success: true,
      data: {
        metrics,
        endpoints: endpoints.length,
        healthyEndpoints: endpoints.filter(ep => ep.status === 'healthy').length,
        isRunning: monitoringService.isRunning
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
