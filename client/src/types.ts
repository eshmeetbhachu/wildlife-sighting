export type PublicUser = {
  id: string;
  username: string;
  createdAt: string;
};

export type CurrentUser = PublicUser & {
  email: string;
};

export type Session = {
  user: CurrentUser;
  accessToken: string;
};
