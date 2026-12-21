import { useWarung } from "@/game/warung/store";
import { useOjek } from "@/game/ojek/store";
import { useUsaha } from "@/game/usaha/store";

export type KasSnapshot = { cash: number | null; savings: number };

export function publishKas({ cash, savings }: KasSnapshot) {
  useWarung.setState(({ data }) =>
    data
      ? {
          data: {
            ...data,
            savings,
            warung: data.warung && cash !== null ? { ...data.warung, cash } : data.warung,
          },
        }
      : {},
  );
  useOjek.setState(({ data }) =>
    data ? { data: { ...data, ojek: { ...data.ojek, cash, savings } } } : {},
  );
  if (cash !== null)
    useUsaha.setState(({ data }) => (data ? { data: { ...data, kas: cash } } : {}));
}
