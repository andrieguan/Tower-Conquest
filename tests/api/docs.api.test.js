'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('yaml');
const { app, request } = require('../setup/helpers');

const root = path.resolve(__dirname, '../..');
const openapiFile = path.join(root, 'src/docs/openapi.yaml');
const spec = yaml.parse(fs.readFileSync(openapiFile, 'utf8'));
const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

function normalizePath(value) {
  return value.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}').replace(/\/+$/, '') || '/';
}

function implementedOperations() {
  const routeDirectory = path.join(root, 'src/routes');
  const indexSource = fs.readFileSync(path.join(routeDirectory, 'index.js'), 'utf8');
  const mounts = [...indexSource.matchAll(/router\.use\(\s*(['"])([^'"]+)\1\s*,\s*require\(['"]\.\/([^'"]+)\.routes['"]\)\s*\)/g)]
    .map((match) => ({ mount: match[2], moduleName: match[3] }));
  const operations = new Set();

  for (const { mount, moduleName } of mounts) {
    const routeFile = path.join(routeDirectory, `${moduleName}.routes.js`);
    const source = fs.readFileSync(routeFile, 'utf8');
    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\s*\(\s*(['"])([^'"]+)\2/g)) {
      const subPath = match[3] === '/' ? '' : match[3];
      operations.add(`${match[1].toUpperCase()} ${normalizePath(`${mount}${subPath}`)}`);
    }
  }

  // Swagger UI is mounted as middleware rather than a router.get handler.
  operations.add('GET /docs');
  return operations;
}

function resolveReference(reference) {
  if (!reference.startsWith('#/')) return false;
  return reference.slice(2).split('/').map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((value, key) => (value && Object.hasOwn(value, key) ? value[key] : undefined), spec) !== undefined;
}

describe('OpenAPI and Swagger UI', () => {
  test('Swagger UI is served at the documented local route', async () => {
    const response = await request(app).get('/api/v1/docs/');
    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
    expect(response.text).toContain('Swagger UI');
  });

  test('raw OpenAPI YAML is served and parses as OpenAPI 3', async () => {
    const response = await request(app).get('/api/v1/docs/openapi.yaml');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/yaml/);
    const served = yaml.parse(response.text);
    expect(served.openapi).toMatch(/^3\./);
    expect(served.info.title).toBe('Bibliopolis Tower-Conquest API');
    expect(served).toEqual(spec);
  });

  test('documents every implemented method with a summary and responses', () => {
    const documented = new Set();
    for (const [routePath, pathItem] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (!HTTP_METHODS.has(method)) continue;
        documented.add(`${method.toUpperCase()} ${normalizePath(routePath)}`);
        expect(operation.tags?.length).toBeGreaterThan(0);
        expect(operation.summary).toEqual(expect.any(String));
        expect(Object.keys(operation.responses || {}).length).toBeGreaterThan(0);
        expect(Object.keys(operation.responses).some((code) => /^2\d\d$/.test(code))).toBe(true);
      }
    }

    expect(documented.size).toBeGreaterThanOrEqual(15);
    const actual = implementedOperations();
    expect([...actual].filter((operation) => !documented.has(operation))).toEqual([]);
    expect([...documented].filter((operation) => !actual.has(operation))).toEqual([]);
  });

  test('defines and references both authentication schemes correctly', () => {
    expect(spec.components.securitySchemes.bearerAuth).toMatchObject({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' });
    expect(spec.components.securitySchemes.hubKey).toMatchObject({ type: 'apiKey', in: 'header', name: 'X-Hub-Key' });

    for (const pathItem of Object.values(spec.paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (!HTTP_METHODS.has(method)) continue;
        for (const requirement of operation.security || []) {
          for (const scheme of Object.keys(requirement)) {
            expect(spec.components.securitySchemes[scheme]).toBeDefined();
          }
        }
      }
    }
  });

  test('all local component references resolve', () => {
    const visit = (value) => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (!value || typeof value !== 'object') return;
      if (typeof value.$ref === 'string') expect(resolveReference(value.$ref)).toBe(true);
      for (const child of Object.values(value)) visit(child);
    };
    visit(spec);
  });
});
