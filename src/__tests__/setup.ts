// Enhanced setup for Jest test database reliability, with error handling.

import sequelize from '../config/database';

beforeAll(async () => {
  try {
    await sequelize.authenticate();
    // Optionally, sync models here if needed:
    // await sequelize.sync({ force: true });
    console.log('Test database connected');
  } catch (error) {
    console.error(' Unable to connect to test database:', error);
    // Exit process with failure if DB connection isn't possible
    process.exit(1);
  }
});

afterAll(async () => {
  try {
    await sequelize.close();
    console.log('Test database disconnected');
  } catch (error) {
    console.error('Error disconnecting test database:', error);
  }
});
