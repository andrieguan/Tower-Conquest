'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Router } = require('express');
const swaggerUi = require('swagger-ui-express');
const yaml = require('yaml');

const router = Router();
const openapiPath = path.resolve(__dirname, '../docs/openapi.yaml');
const openapiSource = fs.readFileSync(openapiPath, 'utf8');
const openapiDocument = yaml.parse(openapiSource);

router.get('/openapi.yaml', (req, res) => {
  res.type('application/yaml').send(openapiSource);
});

router.get('/', (req, res, next) => next());
router.use('/', swaggerUi.serve, swaggerUi.setup(openapiDocument, {
  swaggerOptions: { persistAuthorization: false },
}));

module.exports = router;
