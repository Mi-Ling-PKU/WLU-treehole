export type AuthUser = {
  id: string;
  email: string;
  isAdmin: boolean;
  needsEmailReverification: boolean;
};
