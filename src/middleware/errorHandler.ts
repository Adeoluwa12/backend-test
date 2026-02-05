// import { Request, Response, NextFunction } from 'express';
// import { AppError } from '../utils/errors';

// export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
//   console.error('Error:', err);

//   if (err instanceof AppError) {
//     return res.status(err.statusCode).json({
//       success: false,
//       error: {
//         message: err.message,
//         code: err.code,
//       },
//     });
//   }

//   // This is to handle Sequelize unique constraint violations
//   if (err.name === 'SequelizeUniqueConstraintError') {
//     return res.status(409).json({
//       success: false,
//       error: {
//         message: 'Duplicate transaction detected',
//         code: 'DUPLICATE_TRANSACTION',
//       },
//     });
//   }

//   // This handles Sequelize validation errors
//   if (err.name === 'SequelizeValidationError') {
//     return res.status(400).json({
//       success: false,
//       error: {
//         message: err.message,
//         code: 'VALIDATION_ERROR',
//       },
//     });
//   }

//   // Default error handling
//   return res.status(500).json({
//     success: false,
//     error: {
//       message: 'Internal server error',
//       code: 'INTERNAL_ERROR',
//     },
//   });
// };


import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error(err);

  // Custom app errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        code: err.code,
      },
    });
  }

  // Sequelize unique constraint (idempotency)
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      error: {
        message: 'Duplicate transaction detected',
        code: 'DUPLICATE_TRANSACTION',
      },
    });
  }

  // Sequelize validation error
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      error: {
        message: err.message,
        code: 'VALIDATION_ERROR',
      },
    });
  }

  // Fallback
  return res.status(500).json({
    success: false,
    error: {
      message: 'Internal server error',
      code: 'INTERNAL_ERROR',
    },
  });
};
