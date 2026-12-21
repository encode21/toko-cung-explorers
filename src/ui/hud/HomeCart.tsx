import { useState } from "react";
import { ShoppingCart, Trash2 } from "lucide-react";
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
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { Price, Product, Tier } from "./HomeCatalog";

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
      <ShoppingCart aria-hidden />
      Beli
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
  const [quote] = useState(quoteHomeCart);
  const left = balance - cart.total;
  function dismiss() {
    if (busy) return;
    if (error && !conflict) useHomeDesign.setState({ error: "" });
    close();
  }
  return (
    <GameModal
      title="Beli perabot?"
      className="game-light house-dialog house-order"
      onClose={dismiss}
      footer={
        <>
          <GameButton disabled={busy} onClick={dismiss}>
            Batal
          </GameButton>
          <GameButton
            className="house-primary"
            disabled={busy || conflict || left < 0 || !cart.total}
            onClick={async () => {
              if (await checkoutHomeCart(quote)) {
                close();
                if (finish) stopDesign();
              }
            }}
          >
            {busy ? "Membeli…" : "Konfirmasi beli"}
          </GameButton>
        </>
      }
    >
      <ul className="house-order-lines">
        {cart.lines.map(({ itemId, quantity, expectedPrice }) => {
          const item = homeItem(itemId)!;
          return (
            <li key={itemId}>
              <div className="house-sample" data-tier={item.tier}>
                <Product item={item} />
              </div>
              <div>
                <strong>{item.label}</strong>
                <small>
                  <Tier item={item} /> {quantity} × {expectedPrice.toLocaleString("id-ID")}
                </small>
              </div>
              <Price amount={quantity * expectedPrice} />
              <GameIconButton
                label={"Hapus " + item.label}
                disabled={busy || conflict}
                onClick={() => {
                  removeFromCart(itemId);
                  close();
                }}
              >
                <Trash2 />
              </GameIconButton>
            </li>
          );
        })}
      </ul>
      <div className="house-order-total">
        <strong>Total · {cart.count} barang</strong>
        <Price amount={cart.total} />
      </div>
      <p>
        {wallet} {rupiah(balance)} · {left < 0 ? "Kurang " : "Sisa "}
        {rupiah(Math.abs(left))}
      </p>
      <p>
        Tata letak rumah ikut tersimpan saat kamu membeli.
        {shopSelection && " Barang yang masih dicoba belum masuk total."}
      </p>
      {error && <p role="alert">{error}</p>}
    </GameModal>
  );
}
