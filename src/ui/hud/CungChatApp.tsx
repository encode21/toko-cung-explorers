import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useHud } from "@/state/hud-store";
import { openCommunity } from "@/game/social/community";
import { ArrowLeft, ChevronRight, Search, Users } from "lucide-react";
import { staffCommand, useStaff } from "@/game/staff/store";
import { loadContacts, useWarung, warungCommand } from "@/game/warung/store";
import { deliveryCommand, useDelivery } from "@/game/delivery/store";
import { adminRequest, type DeliveryChat } from "@/game/delivery/model";
import {
  rupiah,
  type NpcContact,
  type WarungDebt,
  type WarungDebtHistory,
} from "@/game/warung/model";
import { NpcContactView } from "./NpcContactView";
import { DebtChat } from "./WarungPanel";
import { RentCard } from "./WarungLifeCards";
import { WarungDebtThread } from "./WarungDebtHistory";
import { CungChatDashboard } from "./CungChatDashboard";
import { billConversation } from "./cung-chat-inbox";
import "./warung-panel.css";
import "./cung-chat-app.css";

type Conversation =
  | { kind: "rent"; id: string; name: string; preview: string; status: string; at?: string }
  | {
      kind: "debt";
      id: string;
      name: string;
      preview: string;
      status: string;
      at?: string;
      debt: WarungDebt;
    }
  | {
      kind: "history";
      id: string;
      name: string;
      preview: string;
      status: string;
      at?: string;
      debt: WarungDebtHistory;
    }
  | { kind: "staff"; id: string; name: string; preview: string; status: string; at?: string }
  | {
      kind: "npc";
      id: string;
      name: string;
      preview: string;
      status: string;
      at?: string;
      contact: NpcContact;
    }
  | {
      kind: "admin";
      id: string;
      name: string;
      preview: string;
      status: string;
      at: string;
    }
  | {
      kind: "delivery";
      id: string;
      name: string;
      preview: string;
      status: string;
      at?: string;
      chat: DeliveryChat;
    };

const dateLabel = (iso?: string) =>
  iso && Number.isFinite(Date.parse(iso))
    ? new Date(iso).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Jakarta",
      })
    : "";
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

function ContactAvatar({ name, kind }: { name: string; kind: Conversation["kind"] }) {
  return (
    <span className="cung-chat-avatar" data-kind={kind} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** Inbox and separate conversation views use the existing rent/debt/staff actions. */
export function CungChatApp() {
  const data = useWarung((s) => s.data);
  const error = useWarung((s) => s.error);
  const staff = useStaff((s) => s.data);
  const contacts = useWarung((s) => s.contacts);
  const requestedContact = useWarung((s) => s.chatContactId);
  const [open, setOpen] = useState<Conversation | string | null>(() => {
    const destination = useHud.getState().inboxDestination;
    return destination?.app === "cungchat" ? destination.threadId : null;
  });
  const [search, setSearch] = useState("");
  const [dashboardExpanded, setDashboardExpanded] = useState(false);
  const returnTo = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const inbox = useRef<HTMLDivElement>(null);
  const inboxScroll = useRef(0);
  useEffect(() => {
    const current = useWarung.getState().data;
    if (!current) void warungCommand("read");
    else if (current.warung) void loadContacts();
    void staffCommand("state");
  }, []);
  useEffect(() => {
    const contact = contacts?.find((c) => c.id === requestedContact);
    if (contact) {
      setOpen({
        kind: "npc",
        id: `npc-${contact.id}`,
        name: contact.name,
        preview: contact.lastMessage ?? contact.role,
        status: contact.affinityLabel,
        contact,
      });
      useWarung.setState({ chatContactId: null });
    }
  }, [requestedContact, contacts]);
  useLayoutEffect(() => {
    if (open) back.current?.focus();
    else if (returnTo.current) {
      if (inbox.current) inbox.current.scrollTop = inboxScroll.current;
      if (returnTo.current === "dashboard-bill") {
        root.current?.querySelector<HTMLButtonElement>("[data-chat-open-bill]")?.focus();
        return;
      }
      const trigger = [
        ...(root.current?.querySelectorAll<HTMLButtonElement>("[data-conversation]") ?? []),
      ].find((button) => button.dataset["conversation"] === returnTo.current);
      (trigger ?? root.current?.querySelector<HTMLInputElement>("input[type=search]"))?.focus({
        preventScroll: true,
      });
    }
  }, [open]);

  const friends = (
    <button type="button" className="bareng-link" onClick={() => openCommunity("people")}>
      <Users size={18} /> Teman dan undangan
    </button>
  );
  if (!data)
    return (
      <div className="cung-chat-empty" role={error ? "alert" : "status"}>
        {friends}
        <p>{error || "Memuat percakapan…"}</p>
        {error && (
          <button type="button" onClick={() => void warungCommand("read")}>
            Coba lagi
          </button>
        )}
      </div>
    );
  if (!data.warung)
    return (
      <div className="cung-chat-empty">
        {friends}
        <p>Buka warung untuk mengobrol dengan pelanggan.</p>
      </div>
    );
  const rent = data.rent;
  const conversations: Conversation[] = [
    {
      kind: "rent",
      id: "rent",
      name: rent?.landlord ?? "Koko Cung",
      preview:
        rent && rent.owedDays > 0
          ? `${rent.text?.["due"] ?? "Tagihan belum dibayar"} · ${rupiah(rent.owed)}`
          : (rent?.text?.["paid"] ?? "Sewa lunas. Semoga laris!"),
      status: rent?.owedDays ? `${rent.owedDays} hari` : "Lunas",
    },
  ];
  for (const debt of data.debts.filter((d) => d.kind !== "pinjam_uang"))
    conversations.push({
      kind: "debt",
      id: `debt-${debt.id}`,
      name: debt.npc,
      debt,
      preview: `Utang ${rupiah(debt.amount)} · Ketuk untuk menagih`,
      status: "Belum lunas",
      ...(debt.lastRemindedAt ? { at: debt.lastRemindedAt } : {}),
    });
  for (const debt of data.debtHistory ?? []) {
    if (debt.kind === "pinjam_uang") continue;
    if (debt.status === "ACCEPTED" || data.debts.some((active) => active.id === debt.id)) continue;
    conversations.push({
      kind: "history",
      id: `history-${debt.id}`,
      name: debt.npc,
      debt,
      preview:
        debt.status === "PAID"
          ? `Utang ${rupiah(debt.amount)} sudah lunas`
          : `Utang ${rupiah(debt.amount)} tidak dibayar`,
      status: debt.status === "PAID" ? "Lunas" : "Tidak dibayar",
      at: debt.resolvedAt ?? debt.askedAt,
    });
  }
  const staffNames = new Set((staff?.messages ?? []).map((message) => message.name));
  for (const name of staffNames) {
    const latest = staff!.messages
      .filter((message) => message.name === name)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]!;
    conversations.push({
      kind: "staff",
      id: `staff-${name}`,
      name,
      preview: latest.text,
      status: "Karyawan",
      at: latest.at,
    });
  }
  const request = adminRequest(data.delivery?.orders);
  if (request) conversations.push({ kind: "admin", status: "Menunggu izin", ...request });
  for (const chat of data.delivery?.chats ?? []) {
    conversations.push({
      kind: "delivery",
      id: `delivery-${chat.id}`,
      name: chat.npcName,
      chat,
      preview: chat.message,
      status: `Pesan Antar · ${chat.area === "kota" ? "Kota" : "Kampung"}`,
      at: new Date().toISOString(),
    });
  }
  // Kontak: regulars who shopped here, newest visit first.
  for (const contact of contacts ?? [])
    conversations.push({
      kind: "npc",
      id: `npc-${contact.id}`,
      name: contact.name,
      contact,
      preview: contact.lastMessage ?? "Sapa pelanggan dan mulai ngobrol.",
      status: `${contact.affinityLabel} · ${contact.affinity}/10`,
      ...(contact.lastAt ? { at: contact.lastAt } : {}),
    });
  // Copy before sorting: "Tagihan" opens the rent thread by kind, never whichever chat is newest.
  const visible = [...conversations]
    .sort((a, b) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0))
    .filter((conversation) =>
      conversation.name
        .toLocaleLowerCase("id-ID")
        .includes(search.trim().toLocaleLowerCase("id-ID")),
    );
  const current =
    typeof open === "string"
      ? conversations.find((conversation) => conversation.id === open)
      : open
        ? (conversations.find((conversation) => conversation.id === open.id) ?? open)
        : null;
  const resolvedDebt =
    current?.kind === "debt" && !data.debts.some((debt) => debt.id === current.debt.id)
      ? data.debtHistory?.find((debt) => debt.id === current.debt.id)
      : undefined;
  const currentStatus = resolvedDebt
    ? resolvedDebt.status === "PAID"
      ? "Lunas"
      : "Tidak dibayar"
    : current?.status;
  const choose = (conversation: Conversation, fromDashboard = false) => {
    inboxScroll.current = inbox.current?.scrollTop ?? 0;
    returnTo.current = fromDashboard ? "dashboard-bill" : conversation.id;
    setOpen(conversation);
  };
  return (
    <div
      ref={root}
      className="warung-panel cung-chat-app"
      data-cungchat
      data-chat-view={current ? "conversation" : "inbox"}
    >
      {current ? (
        <>
          <header className="cung-chat-contact">
            <button
              ref={back}
              type="button"
              aria-label="Kembali ke daftar chat"
              onClick={() => setOpen(null)}
            >
              <ArrowLeft aria-hidden="true" />
            </button>
            <ContactAvatar name={current.name} kind={current.kind} />
            <div>
              <strong>{current.name}</strong>
              <small>
                {current.kind === "debt" || current.kind === "history"
                  ? `${rupiah(current.debt.amount)} · ${currentStatus}`
                  : currentStatus}
              </small>
            </div>
          </header>
          <div className="cung-chat-conversation" key={current.id}>
            {current.kind === "npc" ? (
              <NpcContactView contact={current.contact} />
            ) : current.kind === "debt" ? (
              <DebtChat debt={current.debt} embedded onBack={() => setOpen(null)} />
            ) : current.kind === "history" ? (
              <WarungDebtThread debt={current.debt} />
            ) : current.kind === "rent" ? (
              rent && (rent.owedDays > 0 || rent.kind === "gang") ? (
                <RentCard embedded />
              ) : (
                <ol className="warung-chat-thread">
                  <li data-from="koko">
                    {rent?.text?.["paid"] ?? "Sewa aman, sudah lunas. Makasih ya, semoga laris!"}
                  </li>
                </ol>
              )
            ) : current.kind === "admin" ? (
              <div className="delivery-card">
                <p>{current.preview}</p>
                <button
                  type="button"
                  className="delivery-btn delivery-btn--primary"
                  onClick={() => {
                    setOpen(null);
                    useWarung.setState({ panelTab: "antar" });
                    useHud.getState().setSheet("warung");
                  }}
                >
                  Tinjau pesanan
                </button>
              </div>
            ) : current.kind === "delivery" ? (
              <div className="delivery-card" style={{ marginTop: 12 }}>
                <p style={{ margin: 0 }}>{current.chat.message}</p>
                <p className="delivery-muted" style={{ margin: 0 }}>
                  Alamat: {current.chat.addressLabel} ({current.chat.area})
                  <br />
                  Total barang: {rupiah(current.chat.goodsTotal)} · Ongkir:{" "}
                  {rupiah(current.chat.ongkir)} ({current.chat.boxes} dus)
                </p>
                <div className="delivery-actions">
                  <button
                    type="button"
                    className="delivery-btn delivery-btn--primary"
                    disabled={useDelivery.getState().busy}
                    onClick={async () => {
                      const ok = await deliveryCommand("delivery_accept", {
                        chatId: current.chat.id,
                      });
                      if (ok) {
                        setOpen(null);
                        useWarung.setState({ panelTab: "antar" });
                        useHud.getState().setSheet("warung");
                      }
                    }}
                  >
                    Terima &amp; Atur Pengantaran
                  </button>
                  <button
                    type="button"
                    className="delivery-btn delivery-btn--secondary"
                    disabled={useDelivery.getState().busy}
                    onClick={async () => {
                      await deliveryCommand("delivery_reject", { chatId: current.chat.id });
                      setOpen(null);
                    }}
                  >
                    Tolak
                  </button>
                </div>
              </div>
            ) : (
              <>
                <ol className="warung-chat-thread">
                  {(staff?.messages ?? [])
                    .filter((message) => message.name === current.name)
                    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id)
                    .map((message) => (
                      <li key={message.id} data-from="staff">
                        <p>{message.text}</p>
                        <time dateTime={message.at}>
                          {new Date(message.at).toLocaleString("id-ID", {
                            timeZone: "Asia/Jakarta",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          WIB
                        </time>
                      </li>
                    ))}
                </ol>
                {staff?.staff
                  .filter((e) => e.name === current.name && e.amountDue > 0)
                  .map((e) => (
                    <button
                      key={e.kind}
                      type="button"
                      className="warung-cta"
                      onClick={() => useHud.getState().openStaffPayment(e.kind)}
                    >
                      Bayar gaji {rupiah(e.amountDue)} di CngBank
                    </button>
                  ))}
              </>
            )}
          </div>
        </>
      ) : (
        <div
          ref={inbox}
          className="cung-chat-inbox"
          onScroll={(event) => {
            inboxScroll.current = event.currentTarget.scrollTop;
          }}
        >
          <div className="cung-chat-dashboard">
            <CungChatDashboard
              onOpenBill={() => choose(billConversation(conversations), true)}
              expanded={dashboardExpanded}
              onExpandedChange={setDashboardExpanded}
            />
          </div>
          <section className="cung-chat-sheet" aria-label="Percakapan">
            <div className="cung-chat-sheet-top">
              <span className="cung-chat-sheet-handle" aria-hidden="true" />
              <label className="cung-chat-search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Cari percakapan"
                  placeholder="Cari nama"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>
            {friends}
            {[
              { label: "Percakapan", rows: visible.filter((c) => c.kind !== "npc") },
              { label: "Kontak pelanggan", rows: visible.filter((c) => c.kind === "npc") },
            ].map(
              (group, g) =>
                (g === 0 || group.rows.length > 0) && (
                  <div key={group.label}>
                    {g > 0 && <h3 className="cung-chat-list-heading">{group.label}</h3>}
                    <ul className="cung-chat-list" aria-label={group.label}>
                      {group.rows.map((conversation) => (
                        <li key={conversation.id}>
                          <button
                            type="button"
                            data-conversation={conversation.id}
                            onClick={() => choose(conversation)}
                          >
                            <ContactAvatar name={conversation.name} kind={conversation.kind} />
                            <span className="cung-chat-summary">
                              <span>
                                <strong>{conversation.name}</strong>
                                {dateLabel(conversation.at) && (
                                  <time dateTime={conversation.at}>
                                    {dateLabel(conversation.at)}
                                  </time>
                                )}
                              </span>
                              <small>{conversation.preview}</small>
                              <span
                                className="cung-chat-status"
                                data-pending={
                                  conversation.kind === "debt" ||
                                  (conversation.kind === "rent" && !!rent?.owedDays) ||
                                  undefined
                                }
                              >
                                {conversation.status}
                              </span>
                            </span>
                            <ChevronRight className="cung-chat-chevron" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )}
            {!visible.length && (
              <p className="cung-chat-empty" role="status">
                Tidak ada percakapan dengan nama itu.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
