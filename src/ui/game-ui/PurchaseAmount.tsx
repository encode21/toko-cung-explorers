import { KasMoneyIcon } from "./KasMoneyIcon";

/** Only the price is visible. The button supplies the accessible action and context. */
export function PurchaseAmount({
  amount,
  iconClassName = "",
}: {
  amount: number;
  iconClassName?: string;
}) {
  return (
    <data className="game-purchase-amount" value={amount}>
      <KasMoneyIcon className={iconClassName} />
      {amount.toLocaleString("id-ID")}
    </data>
  );
}
