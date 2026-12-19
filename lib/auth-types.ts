export type AuthUser = {
  id: string;
  email: string;
  isAdmin: boolean;
  needsEmailVerification: boolean;
  needsEmailReverification: boolean;
};
