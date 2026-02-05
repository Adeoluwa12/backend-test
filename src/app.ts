import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import transferRoutes from './routes/transferRoutes';
import walletRoutes from './routes/walletRoutes';
import interestRoutes from './routes/interestRoutes';
import { errorHandler } from './middleware/errorHandler';

const app: Application = express();

// Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api', transferRoutes);
app.use('/api', walletRoutes);
app.use('/api', interestRoutes);

// Error handler 
app.use(errorHandler);

export default app;
