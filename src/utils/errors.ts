export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class InsufficientFundsError extends AppError {
  constructor(message: string = 'Insufficient funds') {
    super(message, 400, 'INSUFFICIENT_FUNDS');
  }
}

export class WalletNotFoundError extends AppError {
  constructor(message: string = 'Wallet not found') {
    super(message, 404, 'WALLET_NOT_FOUND');
  }
}

export class DuplicateTransactionError extends AppError {
  constructor(message: string = 'Transaction already processed') {
    super(message, 409, 'DUPLICATE_TRANSACTION');
  }
}
