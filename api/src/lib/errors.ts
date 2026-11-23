export type FieldErrors = Partial<Record<string, string[]>>;

// errors thrown on purpose, the error handler turns them into json responses
export class AppError extends Error {
  status: number;
  code: string;
  fields?: FieldErrors;

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// postgres error 23505 = unique constraint violated, drizzle wraps it in `cause`
export function isUniqueViolation(err: unknown): boolean {
  const pgError = (err as { cause?: { code?: string } })?.cause ?? err;
  return (pgError as { code?: string })?.code === '23505';
}
