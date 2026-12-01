// Adds the authenticated user to Express requests (set by middleware/require-auth.ts).
declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
    }
  }
}

export {};
