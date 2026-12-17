'use strict';

// Fail closed to an unmistakably separate database name if a future test
// accidentally opens a connection. This setup does not create or modify it.
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'tower_conquest_week14_safe_test';
