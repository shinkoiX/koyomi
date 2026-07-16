import type {Response} from 'express';
import type {Logger} from 'pino';

interface ExpectedRouteErrorMapping {
  errorClass: new (...args: never[]) => Error;
  statusCode: number;
}

export function respondToRouteError(input: {
  error: unknown;
  expectedErrors: ExpectedRouteErrorMapping[];
  fallbackMessage: string;
  loggerMessage: string;
  requestLogger: Logger;
  response: Response;
}) {
  const expectedError = input.expectedErrors.find(({errorClass}) => input.error instanceof errorClass);

  if (expectedError && input.error instanceof Error) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(expectedError.statusCode).json({error: input.error.message});
    return;
  }

  input.requestLogger.error({err: input.error}, input.loggerMessage);
  input.response.status(500).json({error: input.fallbackMessage});
}
