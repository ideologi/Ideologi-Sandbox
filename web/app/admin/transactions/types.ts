export type Transaction = {
  id: string;
  amount: string;
  status: string;
  type: string;
  createdAt: string;
  userId: string;
  txHash: string | null;
  user: {
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    username: string | null;
  } | null;
};
