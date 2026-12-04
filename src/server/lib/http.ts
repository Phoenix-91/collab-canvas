import type { Response } from 'express';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
export const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ data });
