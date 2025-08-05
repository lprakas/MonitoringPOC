const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

class AlertService {
  constructor() {
    this.emailTransporter = null;
    this.alertRules = [];
    this.setupEmailTransporter();
  }

  // Setup email transporter
  setupEmailTransporter() {
    if (process.env.SMTP_HOST) {
      this.emailTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      
      logger.info('Email transporter configured');
    } else {
      logger.warn('SMTP configuration not found. Email alerts will be disabled.');
    }
  }

  // Add alert rule
  addAlertRule(rule) {
    this.alertRules.push({
      id: rule.id || Date.now().toString(),
      name: rule.name,
      condition: rule.condition, // 'endpoint_down', 'high_response_time', 'error_rate_high'
      threshold: rule.threshold,
      recipients: rule.recipients || [],
      enabled: rule.enabled !== false,
      cooldown: rule.cooldown || 300000, // 5 minutes default
      lastTriggered: null
    });
    
    logger.info(`Added alert rule: ${rule.name}`);
  }

  // Remove alert rule
  removeAlertRule(id) {
    const index = this.alertRules.findIndex(rule => rule.id === id);
    if (index !== -1) {
      const rule = this.alertRules[index];
      this.alertRules.splice(index, 1);
      logger.info(`Removed alert rule: ${rule.name}`);
    }
  }

  // Send alert
  async sendAlert(alertData) {
    const { type, endpoint, url, error, responseTime, errorRate, timestamp } = alertData;
    
    // Check if there are applicable alert rules
    const applicableRules = this.alertRules.filter(rule => 
      rule.enabled && this.isRuleApplicable(rule, alertData)
    );

    for (const rule of applicableRules) {
      // Check cooldown
      if (rule.lastTriggered && 
          (Date.now() - new Date(rule.lastTriggered).getTime()) < rule.cooldown) {
        continue;
      }

      // Send the alert
      await this.processAlert(rule, alertData);
      rule.lastTriggered = new Date().toISOString();
    }
  }

  // Check if alert rule is applicable
  isRuleApplicable(rule, alertData) {
    switch (rule.condition) {
      case 'endpoint_down':
        return alertData.type === 'endpoint_down';
      
      case 'high_response_time':
        return alertData.responseTime && alertData.responseTime > rule.threshold;
      
      case 'error_rate_high':
        return alertData.errorRate && alertData.errorRate > rule.threshold;
      
      default:
        return false;
    }
  }

  // Process alert based on rule
  async processAlert(rule, alertData) {
    const alertMessage = this.generateAlertMessage(rule, alertData);
    
    try {
      // Send email alerts
      if (rule.recipients && rule.recipients.length > 0) {
        await this.sendEmailAlert(rule.recipients, alertMessage);
      }

      // Log the alert
      logger.warn(`Alert triggered: ${rule.name}`, { rule, alertData });

      // You can add more alert channels here (Slack, Teams, SMS, etc.)
      
    } catch (error) {
      logger.error('Error processing alert:', error);
    }
  }

  // Generate alert message
  generateAlertMessage(rule, alertData) {
    const { type, endpoint, url, error, responseTime, errorRate, timestamp } = alertData;
    
    let subject = `🚨 ${rule.name} - Alert Triggered`;
    let body = `Alert Rule: ${rule.name}\n`;
    body += `Triggered at: ${timestamp}\n\n`;

    switch (type) {
      case 'endpoint_down':
        subject = `🚨 Endpoint Down: ${endpoint}`;
        body += `Endpoint: ${endpoint}\n`;
        body += `URL: ${url}\n`;
        body += `Error: ${error}\n`;
        body += `Status: DOWN ❌\n`;
        break;
      
      case 'high_response_time':
        subject = `⚠️ High Response Time: ${endpoint}`;
        body += `Endpoint: ${endpoint}\n`;
        body += `URL: ${url}\n`;
        body += `Response Time: ${responseTime}ms\n`;
        body += `Threshold: ${rule.threshold}ms\n`;
        break;
      
      case 'error_rate_high':
        subject = `⚠️ High Error Rate: ${endpoint}`;
        body += `Endpoint: ${endpoint}\n`;
        body += `Error Rate: ${errorRate}%\n`;
        body += `Threshold: ${rule.threshold}%\n`;
        break;
    }

    body += `\nPlease investigate immediately.\n`;
    body += `\n---\n`;
    body += `Apigee Monitoring Tool\n`;
    body += `${new Date().toLocaleString()}`;

    return { subject, body };
  }

  // Send email alert
  async sendEmailAlert(recipients, message) {
    if (!this.emailTransporter) {
      logger.warn('Email transporter not configured. Cannot send email alert.');
      return;
    }

    try {
      const mailOptions = {
        from: process.env.SMTP_FROM || 'noreply@apigee-monitoring.com',
        to: recipients.join(', '),
        subject: message.subject,
        text: message.body,
        html: this.convertToHtml(message.body)
      };

      const result = await this.emailTransporter.sendMail(mailOptions);
      logger.info(`Email alert sent successfully to: ${recipients.join(', ')}`);
      
    } catch (error) {
      logger.error('Error sending email alert:', error);
      throw error;
    }
  }

  // Convert plain text to HTML
  convertToHtml(text) {
    return text
      .replace(/\n/g, '<br>')
      .replace(/🚨/g, '<span style="color: red; font-size: 1.2em;">🚨</span>')
      .replace(/⚠️/g, '<span style="color: orange; font-size: 1.2em;">⚠️</span>')
      .replace(/❌/g, '<span style="color: red;">❌</span>')
      .replace(/Alert Rule:/g, '<strong>Alert Rule:</strong>')
      .replace(/Endpoint:/g, '<strong>Endpoint:</strong>')
      .replace(/URL:/g, '<strong>URL:</strong>')
      .replace(/Error:/g, '<strong>Error:</strong>')
      .replace(/Status:/g, '<strong>Status:</strong>')
      .replace(/Response Time:/g, '<strong>Response Time:</strong>')
      .replace(/Threshold:/g, '<strong>Threshold:</strong>')
      .replace(/Error Rate:/g, '<strong>Error Rate:</strong>');
  }

  // Get all alert rules
  getAlertRules() {
    return this.alertRules;
  }

  // Update alert rule
  updateAlertRule(id, updates) {
    const ruleIndex = this.alertRules.findIndex(rule => rule.id === id);
    if (ruleIndex !== -1) {
      this.alertRules[ruleIndex] = { ...this.alertRules[ruleIndex], ...updates };
      logger.info(`Updated alert rule: ${this.alertRules[ruleIndex].name}`);
      return this.alertRules[ruleIndex];
    }
    return null;
  }

  // Test alert system
  async testAlert(recipients) {
    const testAlertData = {
      type: 'test',
      endpoint: 'Test Endpoint',
      url: 'https://test.example.com',
      error: 'This is a test alert',
      timestamp: new Date().toISOString()
    };

    const testMessage = {
      subject: '🧪 Test Alert - Apigee Monitoring Tool',
      body: `This is a test alert from the Apigee Monitoring Tool.\n\nIf you received this email, the alert system is working correctly.\n\nTime: ${new Date().toLocaleString()}`
    };

    try {
      await this.sendEmailAlert(recipients, testMessage);
      logger.info('Test alert sent successfully');
      return { success: true, message: 'Test alert sent successfully' };
    } catch (error) {
      logger.error('Error sending test alert:', error);
      return { success: false, message: error.message };
    }
  }
}

module.exports = AlertService;
