import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../utils/errors';

export const validateTransferRequest = (req: Request, res: Response, next: NextFunction) => {
  const { fromUserId, toUserId, amount, idempotencyKey } = req.body;

  const errors: string[] = [];

  if (!fromUserId || typeof fromUserId !== 'string') {
    errors.push('fromUserId is required and must be a string');
  }

  if (!toUserId || typeof toUserId !== 'string') {
    errors.push('toUserId is required and must be a string');
  }

  if (!amount) {
    errors.push('amount is required');
  }

  if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
    errors.push('amount must be a positive number');
  }

  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    errors.push('idempotencyKey is required and must be a string');
  }

  if (fromUserId === toUserId) {
    errors.push('Cannot transfer to the same wallet');
  }

  if (errors.length > 0) {
    throw new ValidationError(errors.join(', '));
  }

  next();
};
