<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# Apigee API Monitoring Tool - Copilot Instructions

This is a comprehensive Apigee API monitoring tool built with Node.js, Express.js, Socket.IO, and a web-based dashboard.

## Project Structure

- `src/server.js` - Main Express server with Socket.IO integration
- `src/services/monitoring.js` - Core monitoring service for API health checks
- `src/services/alert.js` - Alert service for email notifications and alerting rules
- `src/routes/` - API route handlers for monitoring, metrics, and alerts
- `src/utils/logger.js` - Winston-based logging utility
- `config/config.js` - Application configuration
- `public/index.html` - Web dashboard with real-time monitoring interface

## Key Features

1. **Real-time API Monitoring**: Monitors multiple API endpoints with configurable intervals
2. **Health Checks**: HTTP status monitoring with response time tracking
3. **Alerting System**: Email alerts with customizable rules and cooldown periods
4. **Live Dashboard**: Real-time web interface with Socket.IO updates
5. **Metrics Collection**: Performance metrics, uptime tracking, and analytics
6. **Apigee Integration**: Designed specifically for monitoring Apigee API proxies

## Technology Stack

- **Backend**: Node.js, Express.js, Socket.IO
- **Monitoring**: Axios for HTTP requests, node-cron for scheduling
- **Alerting**: Nodemailer for email notifications
- **Logging**: Winston for structured logging
- **Frontend**: Vanilla JavaScript with Chart.js for visualization

## Code Guidelines

- Use async/await for asynchronous operations
- Follow RESTful API conventions for route handlers
- Implement proper error handling with try-catch blocks
- Use Winston logger instead of console.log
- Follow the existing service pattern for new features
- Ensure Socket.IO events are properly emitted for real-time updates
- Use environment variables for configuration
- Include proper validation for API endpoints

## Environment Variables

- Set up SMTP configuration for email alerts
- Configure Apigee API credentials for integration
- Use appropriate logging levels for different environments
- Configure monitoring intervals and timeouts

## Development Patterns

- Services should be stateful and manage their own lifecycle
- Routes should be thin and delegate to services
- Use middleware for common functionality like authentication
- Emit Socket.IO events for real-time dashboard updates
- Follow the error response format: `{ success: boolean, error?: string, data?: any }`

## Security Considerations

- Validate all input parameters
- Use helmet.js for security headers
- Implement rate limiting for API endpoints
- Secure Socket.IO connections with proper CORS configuration
- Use environment variables for sensitive configuration
