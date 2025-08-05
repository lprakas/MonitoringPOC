const axios = require('axios');
const logger = require('../utils/logger');

class ApigeeService {
  constructor() {
    this.baseURL = process.env.APIGEE_MANAGEMENT_API || 'https://api.enterprise.apigee.com';
    this.organization = process.env.APIGEE_ORG;
    this.username = process.env.APIGEE_USERNAME;
    this.password = process.env.APIGEE_PASSWORD;
    this.token = process.env.APIGEE_TOKEN;
    this.authHeader = null;
    this.setupAuth();
  }

  // Setup authentication
  setupAuth() {
    if (this.token) {
      this.authHeader = `Bearer ${this.token}`;
    } else if (this.username && this.password) {
      const credentials = Buffer.from(`${this.username}:${this.password}`).toString('base64');
      this.authHeader = `Basic ${credentials}`;
    } else {
      logger.warn('No Apigee credentials configured');
    }
  }

  // Get all API proxies in the organization
  async getApiProxies() {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      const url = `${this.baseURL}/v1/organizations/${this.organization}/apis`;
      
      logger.info(`Fetching API proxies from: ${url}`);
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      logger.info(`Found ${response.data.length} API proxies`);
      return response.data;
      
    } catch (error) {
      logger.error('Error fetching API proxies:', error.message);
      if (error.response) {
        logger.error(`HTTP ${error.response.status}: ${error.response.statusText}`);
        logger.error('Response data:', error.response.data);
      }
      throw error;
    }
  }

  // Get API proxy details
  async getApiProxyDetails(proxyName) {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      const url = `${this.baseURL}/v1/organizations/${this.organization}/apis/${proxyName}`;
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      return response.data;
      
    } catch (error) {
      logger.error(`Error fetching details for proxy ${proxyName}:`, error.message);
      throw error;
    }
  }

  // Get deployed API proxies in an environment
  async getDeployedProxies(environment = 'test') {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      const url = `${this.baseURL}/v1/organizations/${this.organization}/environments/${environment}/deployments`;
      
      logger.info(`Fetching deployed proxies from environment: ${environment}`);
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      const deployments = response.data.deployments || [];
      const deployedProxies = deployments.map(deployment => ({
        name: deployment.apiProxy,
        environment: deployment.environment,
        revision: deployment.revision,
        deployedAt: deployment.deployStartTime
      }));

      logger.info(`Found ${deployedProxies.length} deployed proxies in ${environment}`);
      return deployedProxies;
      
    } catch (error) {
      logger.error(`Error fetching deployed proxies for environment ${environment}:`, error.message);
      throw error;
    }
  }

  // Get API proxy deployments
  async getProxyDeployments(proxyName) {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      const url = `${this.baseURL}/v1/organizations/${this.organization}/apis/${proxyName}/deployments`;
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      return response.data.environment || [];
      
    } catch (error) {
      logger.error(`Error fetching deployments for proxy ${proxyName}:`, error.message);
      throw error;
    }
  }

  // Get analytics data for an API proxy
  async getProxyAnalytics(proxyName, environment = 'test', timeRange = '1d') {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      // Calculate time range
      const endTime = new Date();
      const startTime = new Date();
      
      switch (timeRange) {
        case '1h':
          startTime.setHours(startTime.getHours() - 1);
          break;
        case '1d':
          startTime.setDate(startTime.getDate() - 1);
          break;
        case '7d':
          startTime.setDate(startTime.getDate() - 7);
          break;
        default:
          startTime.setDate(startTime.getDate() - 1);
      }

      const timeunit = timeRange === '1h' ? 'minute' : 'hour';
      const select = 'sum(message_count),avg(total_response_time),sum(is_error)';
      const filter = `(apiproxy eq '${proxyName}')`;

      const url = `${this.baseURL}/v1/organizations/${this.organization}/environments/${environment}/stats/apis`;
      
      const params = {
        select,
        timeRange: `${startTime.toISOString()}~${endTime.toISOString()}`,
        timeUnit: timeunit,
        filter
      };

      logger.info(`Fetching analytics for proxy: ${proxyName} in environment: ${environment}`);
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        params,
        timeout: 15000
      });

      return this.parseAnalyticsData(response.data);
      
    } catch (error) {
      logger.error(`Error fetching analytics for proxy ${proxyName}:`, error.message);
      // Return mock data if analytics fails
      return this.getMockAnalytics();
    }
  }

  // Parse analytics data
  parseAnalyticsData(data) {
    try {
      const stats = data.environments?.[0]?.dimensions?.[0]?.metrics || [];
      
      let totalRequests = 0;
      let totalErrors = 0;
      let avgResponseTime = 0;
      const dataPoints = [];

      stats.forEach(metric => {
        const requests = metric.values?.[0]?.value || 0;
        const responseTime = metric.values?.[1]?.value || 0;
        const errors = metric.values?.[2]?.value || 0;

        totalRequests += parseInt(requests);
        totalErrors += parseInt(errors);
        avgResponseTime += parseFloat(responseTime);

        dataPoints.push({
          timestamp: metric.timestamp,
          requests: parseInt(requests),
          responseTime: parseFloat(responseTime),
          errors: parseInt(errors)
        });
      });

      const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;
      avgResponseTime = stats.length > 0 ? avgResponseTime / stats.length : 0;

      return {
        totalRequests,
        totalErrors,
        errorRate: Math.round(errorRate * 100) / 100,
        averageResponseTime: Math.round(avgResponseTime),
        successRate: Math.round((100 - errorRate) * 100) / 100,
        dataPoints
      };
    } catch (error) {
      logger.error('Error parsing analytics data:', error);
      return this.getMockAnalytics();
    }
  }

  // Get mock analytics data (fallback)
  getMockAnalytics() {
    return {
      totalRequests: Math.floor(Math.random() * 10000) + 1000,
      totalErrors: Math.floor(Math.random() * 100),
      errorRate: Math.round((Math.random() * 5) * 100) / 100,
      averageResponseTime: Math.floor(Math.random() * 500) + 100,
      successRate: Math.round((95 + Math.random() * 5) * 100) / 100,
      dataPoints: []
    };
  }

  // Get environments
  async getEnvironments() {
    try {
      if (!this.authHeader) {
        throw new Error('Apigee credentials not configured');
      }

      const url = `${this.baseURL}/v1/organizations/${this.organization}/environments`;
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      logger.info(`Found environments: ${response.data.join(', ')}`);
      return response.data;
      
    } catch (error) {
      logger.error('Error fetching environments:', error.message);
      return ['test', 'prod']; // Default environments
    }
  }

  // Generate monitoring endpoints from API proxies
  async generateMonitoringEndpoints(environment = 'test') {
    try {
      const proxies = await this.getApiProxies();
      const deployedProxies = await this.getDeployedProxies(environment);
      
      const endpoints = [];
      
      for (const proxyName of proxies) {
        const deployment = deployedProxies.find(d => d.name === proxyName);
        
        if (deployment) {
          // Construct the proxy URL
          // Note: You may need to adjust this based on your Apigee configuration
          const baseUrl = `https://${this.organization}-${environment}.apigee.net`;
          const proxyUrl = `${baseUrl}/${proxyName}`;
          
          endpoints.push({
            id: `apigee-${proxyName}-${environment}`,
            name: `${proxyName} (${environment})`,
            url: proxyUrl,
            method: 'GET',
            expectedStatus: 200,
            timeout: 10000,
            interval: '*/5 * * * *', // Every 5 minutes
            source: 'apigee',
            environment: environment,
            proxyName: proxyName
          });
        }
      }
      
      logger.info(`Generated ${endpoints.length} monitoring endpoints for environment: ${environment}`);
      return endpoints;
      
    } catch (error) {
      logger.error('Error generating monitoring endpoints:', error.message);
      return [];
    }
  }

  // Test Apigee connection
  async testConnection() {
    try {
      const url = `${this.baseURL}/v1/organizations/${this.organization}`;
      
      const response = await axios.get(url, {
        headers: {
          'Authorization': this.authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      logger.info('Apigee connection test successful');
      return {
        success: true,
        organization: response.data.name,
        type: response.data.type
      };
      
    } catch (error) {
      logger.error('Apigee connection test failed:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = ApigeeService;
