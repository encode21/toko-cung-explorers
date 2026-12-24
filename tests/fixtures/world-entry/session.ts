import { create } from "zustand";
export const useSession = create(() => ({
  user: { id: "alice", guest: location.search.includes("guest") },
  loading: false,
  initialized: true,
}));
export async function logoutAccount() {
  useSession.setState({ user: null });
}
export const useAccount = useSession;
