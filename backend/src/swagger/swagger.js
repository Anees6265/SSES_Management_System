const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');

const swaggerDocument = YAML.load(path.join(__dirname, 'swagger.yaml'));

const setupSwagger = (app) => {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    // In production, restrict API documentation to authenticated superadmin/admin users
    app.use(
      '/api-docs',
      verifyToken,
      checkRole(['superadmin', 'admin']),
      swaggerUi.serve,
      swaggerUi.setup(swaggerDocument)
    );
  } else {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
    console.log('✅ Swagger UI available at http://localhost:5000/api-docs');
  }
};

module.exports = setupSwagger;
