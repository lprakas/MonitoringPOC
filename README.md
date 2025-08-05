# 🚀 Apigee API Monitoring Tool

A comprehensive real-time monitoring solution for Apigee API proxies and endpoints. This tool provides health checks, performance monitoring, alerting, and a beautiful web dashboard to keep track of your API infrastructure.

## ✨ Features

- **Real-time Monitoring**: Monitor multiple API endpoints with configurable intervals
- **Health Checks**: HTTP status monitoring with response time tracking
- **Live Dashboard**: Beautiful web interface with real-time updates via Socket.IO
- **Alerting System**: Email notifications with customizable rules and cooldown periods
- **Performance Metrics**: Track response times, success rates, and uptime
- **Apigee Integration**: Designed specifically for Apigee API proxy monitoring
- **Historical Data**: Track trends and performance over time
- **Easy Configuration**: Environment-based configuration for different environments

## 🛠️ Technology Stack

- **Backend**: Node.js, Express.js, Socket.IO
- **Monitoring**: Axios, node-cron
- **Alerting**: Nodemailer
- **Logging**: Winston
- **Frontend**: HTML5, CSS3, JavaScript, Chart.js
- **Real-time**: WebSocket connections via Socket.IO

## 📋 Prerequisites

- Node.js 14.x or higher
- npm or yarn
- SMTP server access (for email alerts)
- Apigee organization access (optional, for enhanced integration)

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd MonitoringPoC
npm install
```

### 2. Configure Environment

```bash
# Copy the example environment file
npm run setup

# Edit the .env file with your configuration
# Update SMTP settings, Apigee credentials, etc.
```

### 3. Start the Application

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

### 4. Access the Dashboard

Open your browser and navigate to: `http://localhost:3001`

## ⚙️ Configuration

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Server Configuration
NODE_ENV=development
PORT=3001
HOST=localhost

# Apigee Configuration
APIGEE_MANAGEMENT_API=https://api.enterprise.apigee.com
APIGEE_ORG=your-organization
APIGEE_USERNAME=your-username
APIGEE_PASSWORD=your-password

# Email/SMTP Configuration (for alerts)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=apigee-monitoring@yourcompany.com

# Monitoring Configuration
DEFAULT_MONITORING_INTERVAL=*/5 * * * *
DEFAULT_TIMEOUT=5000
ALERT_COOLDOWN=300000

# Logging Configuration
LOG_LEVEL=info
```

### Adding Endpoints to Monitor

You can add endpoints through the web dashboard or via API:

```bash
curl -X POST http://localhost:3001/api/monitoring/endpoints \
  -H "Content-Type: application/json" \
  -d '{
    "name": "User API",
    "url": "https://api.example.com/users",
    "method": "GET",
    "expectedStatus": 200,
    "timeout": 5000,
    "interval": "*/5 * * * *"
  }'
```

## 📊 API Documentation

### Monitoring Endpoints

- `GET /api/monitoring/endpoints` - Get all monitored endpoints
- `POST /api/monitoring/endpoints` - Add new endpoint
- `PUT /api/monitoring/endpoints/:id` - Update endpoint
- `DELETE /api/monitoring/endpoints/:id` - Remove endpoint
- `POST /api/monitoring/endpoints/:id/check` - Trigger manual check

### Metrics Endpoints

- `GET /api/metrics` - Get overall metrics
- `GET /api/metrics/summary` - Get metrics summary
- `GET /api/metrics/history` - Get historical metrics
- `GET /api/metrics/endpoint/:id` - Get endpoint-specific metrics

### Alert Endpoints

- `GET /api/alerts/rules` - Get alert rules
- `POST /api/alerts/rules` - Add alert rule
- `PUT /api/alerts/rules/:id` - Update alert rule
- `DELETE /api/alerts/rules/:id` - Remove alert rule
- `POST /api/alerts/test` - Test alert system

## 🔔 Setting Up Alerts

### Email Alerts

1. Configure SMTP settings in your `.env` file
2. Add alert rules via the dashboard or API:

```bash
curl -X POST http://localhost:3001/api/alerts/rules \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Endpoint Down Alert",
    "condition": "endpoint_down",
    "recipients": ["admin@company.com"],
    "enabled": true,
    "cooldown": 300000
  }'
```

### Alert Conditions

- `endpoint_down` - Triggered when an endpoint becomes unavailable
- `high_response_time` - Triggered when response time exceeds threshold
- `error_rate_high` - Triggered when error rate exceeds threshold

## 🏗️ Project Structure

```
MonitoringPoC/
├── src/
│   ├── server.js              # Main Express server
│   ├── services/
│   │   ├── monitoring.js      # Core monitoring service
│   │   └── alert.js          # Alert service
│   ├── routes/
│   │   ├── monitoring.js      # Monitoring API routes
│   │   ├── metrics.js        # Metrics API routes
│   │   └── alerts.js         # Alert API routes
│   └── utils/
│       └── logger.js         # Winston logger configuration
├── config/
│   └── config.js             # Application configuration
├── public/
│   └── index.html            # Web dashboard
├── logs/                     # Log files (auto-created)
├── .env.example             # Environment template
├── .github/
│   └── copilot-instructions.md
└── package.json
```

## 🔧 Development

### Running in Development Mode

```bash
npm run dev
```

This starts the server with nodemon for automatic restarts on file changes.

### Adding New Features

1. Create services in `src/services/` for business logic
2. Add API routes in `src/routes/`
3. Use the logger utility for consistent logging
4. Emit Socket.IO events for real-time dashboard updates

### Logging

The application uses Winston for structured logging:

```javascript
const logger = require('./utils/logger');

logger.info('Information message');
logger.warn('Warning message');
logger.error('Error message', { error });
```

## 🔒 Security

- Uses Helmet.js for security headers
- CORS configuration for cross-origin requests
- Input validation on all API endpoints
- Environment-based configuration for sensitive data

## 📈 Monitoring Best Practices

1. **Set Appropriate Intervals**: Don't monitor too frequently to avoid overwhelming your APIs
2. **Configure Proper Timeouts**: Set realistic timeout values based on your API performance
3. **Use Alert Cooldowns**: Prevent alert spam with appropriate cooldown periods
4. **Monitor Key Endpoints**: Focus on critical business APIs
5. **Set Up Multiple Alert Channels**: Email, Slack, SMS for different severity levels

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

1. Check the logs in the `logs/` directory
2. Verify your environment configuration
3. Test your SMTP settings using the alert test endpoint
4. Check the console for any JavaScript errors in the dashboard

## 🔮 Future Enhancements

- [ ] Database integration for persistent storage
- [ ] Advanced analytics and reporting
- [ ] Slack/Teams integration for alerts
- [ ] Custom dashboards and widgets
- [ ] API authentication and user management
- [ ] Docker containerization
- [ ] Kubernetes deployment manifests
- [ ] Advanced Apigee analytics integration

---

Built with ❤️ for reliable API monitoring
