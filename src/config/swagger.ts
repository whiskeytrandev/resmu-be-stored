import { Application } from 'express';
import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

import { apiUrl } from '.';
import { factory } from '../utils/wrapper';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Cresmu Backend API',
      version: '1.0.0',
      description:
        'A comprehensive backend API for betting platform with user management, referral system, match management, and betting functionality',
      contact: {
        name: 'API Support',
        email: 'support@cresmu.com',
      },
    },
    servers: [
      {
        url: apiUrl,
        description: factory({
          production: 'Production server',
          development: 'Development server',
        }),
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token in the format: Bearer <token>',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: [
    './src/routes/*.ts', // Path to the API routes
  ],
};

const specs = swaggerJSDoc(options);

export const setupSwagger = (app: Application): void => {
  // Only setup Swagger in development environment
  // if (process.env.NODE_ENV !== 'development') {
  //   console.log('Swagger documentation disabled in production environment');
  //   return;
  // }

  // Swagger JSON endpoint
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(specs);
  });

  // Swagger UI
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(specs, {
      explorer: true,
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Cresmu Backend API Documentation',
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        docExpansion: 'none',
        filter: true,
        showRequestHeaders: true,
        tryItOutEnabled: true,
        // Force reload server list to prevent cache
        urls: null,
        url: '/api-docs.json',
      },
    })
  );
};

export default specs;
