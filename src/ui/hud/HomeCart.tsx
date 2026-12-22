import { useState } from "react";
import { X } from "lucide-react";
import { homeItem, type homeCart } from "@/game/home/design";
import {
  checkoutHomeCart,
  quoteHomeCart,
  removeFromCart,
  stopDesign,
  useHomeDesign,
  useHomeFunds,
} from "@/game/home/design-store";
import { rupiah } from "@/game/warung/model";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import { PurchaseConfirmation } from "./PurchaseConfirmation";
import { Price, Product } from "./HomeCatalog";

type Cart = ReturnType<typeof homeCart>;

export function HomeCartButton({ cart, onClick }: { cart: Cart; onClick: () => void }) {
  const { balance } = useHomeFunds();
  return (
    <GameButton
      className="house-cart house-primary"
      aria-label={`Beli ${cart.count} barang, ${rupiah(cart.total)}`}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <Price amount={cart.total} />
      <span className="house-cart-count" aria-hidden>
        {cart.count}
      </span>
      {cart.total > balance && <span className="house-shortfall">Saldo kurang</span>}
    </GameButton>
  );
}

export function HomeOrder({
  cart,
  finish,
  close,
}: {
  cart: Cart;
  finish: boolean;
  close: () => void;
}) {
  const { busy, error, conflict, shopSelection } = useHomeDesign();
  const { balance, wallet } = useHomeFunds();
  const [quote, setQuote] = useState(quoteHomeCart);
  const left = balance - cart.total;
  function dismiss() {
    if (error && !conflict) useHomeDesign.setState({ error: "" });
    close();
  }
  return (
    <PurchaseConfirmation
      className="house-dialog house-order"
      total={cart.total}
      error={error}
      summary={`${cart.count} barang · ${left < 0 ? "Kurang" : "Sisa " + wallet.toLowerCase()} ${rupiah(Math.abs(left))}`}
      busy={busy}
      disabled={conflict || left < 0 || !cart.total}
      onClose={dismiss}
      onPay={async () => {
        if (await checkoutHomeCart(quote)) {
          close();
          if (finish) stopDesign();
        }
      }}
    >
      <ul className="house-order-lines" aria-label="Perabot yang dibeli">
        {cart.lines.map(({ itemId, quantity, expectedPrice }) => {
          const item = homeItem(itemId)!;
          return (
            <li key={itemId} aria-label={item.label + " × " + quantity} title={item.label}>
              <div className="house-sample" data-tier={item.tier}>
                <Product item={item} />
                {quantity > 1 && <small>×{quantity}</small>}
                <GameIconButton
                  label={"Hapus " + item.label}
                  disabled={busy || conflict}
                  onClick={() => {
                    removeFromCart(itemId);
                    const next = quoteHomeCart();
                    if (next.length) setQuote(next);
                    else close();
                  }}
                >
                  <X aria-hidden />
                </GameIconButton>
              </div>
              <Price amount={quantity * expectedPrice} />
            </li>
          );
        })}
      </ul>
      <p>
        {shopSelection
          ? "Barang yang masih dicoba belum termasuk."
          : "Beli perabot dan simpan tata letak?"}
      </p>
    </PurchaseConfirmation>
  );
}
