declare global {
  namespace Express {
    interface Request {
      // set by the requireAuth middleware
      userId?: string;
    }
  }
}

export {};
