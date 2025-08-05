const cron = require('node-cron');
const axios = require('axios');
const logger = require('../utils/logger');
const AlertService = require('./alert');

class MonitoringService {
  constructor(io) {
    this.io = io;
    this.alertService = new AlertService();
    this.monitoringJobs = new Map();
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      uptime: 0
    };
    this.apiEndpoints = [];
    this.isRunning = false;
  }

  // Add API endpoint to monitor
  addEndpoint(endpoint) {
    const { id, name, url, method = 'GET', headers = {}, expectedStatus = 200, timeout = 5000, interval = '*/5 * * * *' } = endpoint;
    
    this.apiEndpoints.push({
      id,
      name,
      url,
      method,
      headers,
      expectedStatus,
      timeout,
      interval,
      status: 'unknown',
      lastCheck: null,
      responseTime: null,
      error: null,
      uptime: 100
    });

    logger.info(`Added endpoint for monitoring: ${name} (${url})`);
    this.startEndpointMonitoring(endpoint);
  }

  // Remove API endpoint from monitoring
  removeEndpoint(id) {
    const index = this.apiEndpoints.findIndex(ep => ep.id === id);
    if (index !== -1) {
      const endpoint = this.apiEndpoints[index];
      this.stopEndpointMonitoring(id);
      this.apiEndpoints.splice(index, 1);
      logger.info(`Removed endpoint from monitoring: ${endpoint.name}`);
    }
  }

  // Start monitoring a specific endpoint
  startEndpointMonitoring(endpoint) {
    const { id, interval } = endpoint;
    
    if (this.monitoringJobs.has(id)) {
      this.monitoringJobs.get(id).stop();
    }

    const job = cron.schedule(interval, async () => {
      await this.checkEndpoint(id);
    }, {
      scheduled: false
    });

    this.monitoringJobs.set(id, job);
    
    if (this.isRunning) {
      job.start();
    }
  }

  // Stop monitoring a specific endpoint
  stopEndpointMonitoring(id) {
    if (this.monitoringJobs.has(id)) {
      this.monitoringJobs.get(id).stop();
      this.monitoringJobs.delete(id);
    }
  }

  // Check endpoint health
  async checkEndpoint(id) {
    const endpoint = this.apiEndpoints.find(ep => ep.id === id);
    if (!endpoint) return;

    const startTime = Date.now();
    
    try {
      logger.info(`Checking endpoint: ${endpoint.name} (${endpoint.url})`);
      
      const response = await axios({
        method: endpoint.method,
        url: endpoint.url,
        headers: endpoint.headers,
        timeout: endpoint.timeout,
        validateStatus: (status) => status === endpoint.expectedStatus
      });

      const responseTime = Date.now() - startTime;
      
      // Update endpoint status
      endpoint.status = 'healthy';
      endpoint.lastCheck = new Date().toISOString();
      endpoint.responseTime = responseTime;
      endpoint.error = null;
      
      // Update metrics
      this.metrics.totalRequests++;
      this.metrics.successfulRequests++;
      this.updateAverageResponseTime(responseTime);

      // Emit real-time update
      this.io.to('monitoring-updates').emit('endpoint-update', {
        id: endpoint.id,
        status: 'healthy',
        responseTime,
        timestamp: endpoint.lastCheck
      });

      logger.info(`Endpoint ${endpoint.name} is healthy (${responseTime}ms)`);

    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      // Update endpoint status
      endpoint.status = 'unhealthy';
      endpoint.lastCheck = new Date().toISOString();
      endpoint.responseTime = responseTime;
      endpoint.error = error.message;
      
      // Update metrics
      this.metrics.totalRequests++;
      this.metrics.failedRequests++;
      
      // Emit real-time update
      this.io.to('monitoring-updates').emit('endpoint-update', {
        id: endpoint.id,
        status: 'unhealthy',
        error: error.message,
        responseTime,
        timestamp: endpoint.lastCheck
      });

      // Send alert
      await this.alertService.sendAlert({
        type: 'endpoint_down',
        endpoint: endpoint.name,
        url: endpoint.url,
        error: error.message,
        timestamp: endpoint.lastCheck
      });

      logger.error(`Endpoint ${endpoint.name} is unhealthy: ${error.message}`);
    }
  }

  // Update average response time
  updateAverageResponseTime(newResponseTime) {
    if (this.metrics.totalRequests === 1) {
      this.metrics.averageResponseTime = newResponseTime;
    } else {
      this.metrics.averageResponseTime = 
        (this.metrics.averageResponseTime * (this.metrics.totalRequests - 1) + newResponseTime) / this.metrics.totalRequests;
    }
  }

  // Get all endpoints status
  getEndpointsStatus() {
    return this.apiEndpoints.map(endpoint => ({
      id: endpoint.id,
      name: endpoint.name,
      url: endpoint.url,
      status: endpoint.status,
      lastCheck: endpoint.lastCheck,
      responseTime: endpoint.responseTime,
      error: endpoint.error,
      uptime: this.calculateUptime(endpoint.id)
    }));
  }

  // Calculate uptime percentage
  calculateUptime(endpointId) {
    // This is a simplified calculation
    // In a real-world scenario, you'd track historical data
    const endpoint = this.apiEndpoints.find(ep => ep.id === endpointId);
    if (!endpoint) return 0;
    
    return endpoint.status === 'healthy' ? 100 : 0;
  }

  // Get metrics
  getMetrics() {
    return {
      ...this.metrics,
      totalEndpoints: this.apiEndpoints.length,
      healthyEndpoints: this.apiEndpoints.filter(ep => ep.status === 'healthy').length,
      unhealthyEndpoints: this.apiEndpoints.filter(ep => ep.status === 'unhealthy').length,
      uptimePercentage: this.calculateOverallUptime()
    };
  }

  // Calculate overall uptime
  calculateOverallUptime() {
    if (this.apiEndpoints.length === 0) return 100;
    
    const healthyCount = this.apiEndpoints.filter(ep => ep.status === 'healthy').length;
    return (healthyCount / this.apiEndpoints.length) * 100;
  }

  // Start monitoring service
  start() {
    logger.info('Starting monitoring service...');
    this.isRunning = true;
    
    // Start all endpoint monitoring jobs
    this.monitoringJobs.forEach(job => {
      job.start();
    });

    // Start metrics collection job
    this.metricsJob = cron.schedule('*/1 * * * *', () => {
      this.collectMetrics();
    });

    logger.info('Monitoring service started successfully');
  }

  // Stop monitoring service
  stop() {
    logger.info('Stopping monitoring service...');
    this.isRunning = false;
    
    // Stop all endpoint monitoring jobs
    this.monitoringJobs.forEach(job => {
      job.stop();
    });

    // Stop metrics job
    if (this.metricsJob) {
      this.metricsJob.stop();
    }

    logger.info('Monitoring service stopped');
  }

  // Collect and emit metrics
  collectMetrics() {
    const metrics = this.getMetrics();
    
    // Emit metrics to connected clients
    this.io.to('monitoring-updates').emit('metrics-update', {
      metrics,
      timestamp: new Date().toISOString()
    });
  }

  // Get Apigee-specific analytics
  async getApigeeAnalytics(organization, environment, apiProxy) {
    try {
      // This would integrate with Apigee Management API
      // For now, returning mock data
      return {
        totalRequests: Math.floor(Math.random() * 10000),
        errorRate: Math.random() * 5,
        averageResponseTime: Math.floor(Math.random() * 500) + 100,
        p95ResponseTime: Math.floor(Math.random() * 1000) + 200,
        topErrors: [
          { code: '500', count: Math.floor(Math.random() * 100) },
          { code: '404', count: Math.floor(Math.random() * 50) },
          { code: '429', count: Math.floor(Math.random() * 25) }
        ]
      };
    } catch (error) {
      logger.error('Error fetching Apigee analytics:', error);
      throw error;
    }
  }
}

module.exports = MonitoringService;
