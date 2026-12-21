import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, History, Mail } from "lucide-react";
import { useDungeon } from "@/game/dungeon/store";
import { rupiah } from "@/game/warung/model";
import { openWarungPanel, useWarung } from "@/game/warung/store";
import { inboxText, noticeLine } from "@/game/warung/notices";
import { useHud, type FeedTab } from "@/state/hud-store";
import { worldRequest } from "@/services/world/client";
import { activityRows, type ActivityEntry } from "./activity-log";
import { usePhoneNotices } from "./use-phone-notices";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { GameReleaseNotes } from "./GameReleaseNotes";
import "./feed-panel.css";

function InboxRow({
  icon,
  title,
  children,
  action,
  onOpen,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: string;
  onOpen: () => void;
  disabled: boolean;
}) {
  const content = (
    <>
      <span className="inbox-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="inbox-message">
        <strong className="inbox-title">{title}</strong>
        {children}
      </span>
    </>
  );
  if (action) {
    return (
      <li className="inbox-row inbox-bill-row">
        {content}
        <button type="button" className="inbox-action" disabled={disabled} onClick={onOpen}>
          {action}
        </button>
      </li>
    );
  }
  return (
    <li className="inbox-row">
      <button type="button" className="inbox-row-open" disabled={disabled} onClick={onOpen}>
        {content}
        <ChevronRight className="inbox-chevron" aria-hidden="true" />
      </button>
    </li>
  );
}

const feedTabs = [
  { id: "inbox", label: "Kotak Masuk", Icon: Mail },
  { id: "activity", label: "Aktivitas", Icon: History },
] as const;

export function ActivityFeedPanel({
  onCloseAutoFocus,
}: {
  onCloseAutoFocus: (event: Event, opener: FeedTab) => void;
}) {
  const tab = useHud((s) => s.feedTab);
  const [opener] = useState(tab);
  const [reading, setReading] = useState(false);
  const showNotes = reading && tab === "inbox";
  const openFeed = useHud((s) => s.openFeed);
  const inDungeon = useDungeon((s) => !!s.data?.instance);
  const {
    notices,
    catalog,
    cards,
    payday,
    worldNotices,
    pendingCount,
    dismissChat,
    acknowledgeNotices,
  } = usePhoneNotices();
  // Log Aktivitas: the player's own actions from the server journal, refetched each time the tab opens.
  const [activity, setActivity] = useState<ReturnType<typeof activityRows> | null>(null);
  useEffect(() => {
    if (tab !== "activity") return;
    let live = true;
    worldRequest<{ activity: ActivityEntry[] }>("warung", { action: "activity" })
      .then((r) => live && setActivity(activityRows(r.activity)))
      .catch(() => live && setActivity((rows) => rows ?? []));
    return () => {
      live = false;
    };
  }, [tab]);
  const groupId = useId();
  const tabId = (id: FeedTab) => `${groupId}-${id}`;
  const releaseHeader = (
    <>
      <button
        type="button"
        autoFocus
        className="inbox-back"
        aria-label="Kembali ke Kotak Masuk"
        onClick={() => {
          setReading(false);
          requestAnimationFrame(() =>
            document
              .getElementById(groupId)
              ?.querySelector<HTMLButtonElement>(".inbox-row-open")
              ?.focus(),
          );
        }}
      >
        <ArrowLeft aria-hidden />
      </button>
      <strong id={tabId("inbox")}>Catatan Pembaruan</strong>
    </>
  );
  const tabs = (
    <div className="inbox-tabs" role="tablist" aria-label="Notifikasi handphone">
      {feedTabs.map(({ id, label, Icon }) => (
        <button
          key={id}
          id={tabId(id)}
          type="button"
          role="tab"
          aria-selected={tab === id}
          tabIndex={tab === id ? 0 : -1}
          aria-controls={tab === id ? groupId : undefined}
          onClick={() => openFeed(id)}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            e.preventDefault();
            e.stopPropagation();
            const next =
              e.key === "Home"
                ? "inbox"
                : e.key === "End"
                  ? "activity"
                  : tab === "inbox"
                    ? "activity"
                    : "inbox";
            openFeed(next);
            document.getElementById(tabId(next))?.focus();
          }}
        >
          <Icon aria-hidden />
          {label}
          {id === "inbox" && pendingCount > 0 && <span aria-hidden="true">{pendingCount}</span>}
        </button>
      ))}
    </div>
  );
  return (
    <GameModal
      title={showNotes ? "Catatan Pembaruan" : "Notifikasi"}
      className="game-inbox-popup"
      bodyClassName="game-scroll-flush inbox-popup-body"
      headerAccessory={showNotes ? releaseHeader : tabs}
      onClose={() => useHud.getState().setSheet("phone")}
      onCloseAutoFocus={(event) => onCloseAutoFocus(event, opener)}
    >
      <div className="activity-feed-panel" data-activity-feed>
        <div
          key={showNotes ? "releases" : tab}
          id={groupId}
          role={showNotes ? "region" : "tabpanel"}
          aria-labelledby={tabId(tab)}
          className="inbox-scroll"
          tabIndex={0}
        >
          {tab === "inbox" ? (
            showNotes ? (
              <GameReleaseNotes />
            ) : (
              <>
                {inDungeon && pendingCount > 0 && (
                  <p className="inbox-location-hint">Aksi tersedia setelah kamu kembali ke kota.</p>
                )}
                <ul className="inbox-list" aria-label="Pesan masuk">
                  <InboxRow
                    icon={<PhoneAppArtwork kind="notes" />}
                    title="Catatan Pembaruan"
                    onOpen={() => setReading(true)}
                    disabled={false}
                  >
                    <span className="inbox-preview">
                      Lihat fitur baru, cara memakainya, dan perbaikan di setiap pembaruan.
                    </span>
                  </InboxRow>
                  {notices.length > 0 && (
                    <InboxRow
                      icon={<PhoneAppArtwork kind="warung" />}
                      title="Kabar warung"
                      onOpen={() => {
                        acknowledgeNotices();
                        openWarungPanel("catatan");
                        useWarung.setState({ ledgerHighlight: true });
                      }}
                      disabled={inDungeon}
                    >
                      {notices.map((notice) => (
                        <span className="inbox-preview" key={notice.kind}>
                          {noticeLine(notice, catalog)}
                        </span>
                      ))}
                    </InboxRow>
                  )}
                  {payday && (
                    <InboxRow
                      icon={<PhoneAppArtwork kind="warung" />}
                      title="Penjualan karyawan selama kamu pergi"
                      onOpen={() => {
                        openWarungPanel("catatan");
                        useWarung.setState({ payday: null, ledgerHighlight: true });
                      }}
                      disabled={inDungeon}
                    >
                      <span className="inbox-preview">
                        <b>{rupiah(payday.revenue)} masuk Kas usaha</b> · {payday.pieces} barang
                        terjual dalam {payday.minutes} menit
                      </span>
                      {payday.items && (
                        <span className="inbox-preview">Terjual {inboxText(payday.items)}</span>
                      )}
                      {payday.restock && (
                        <span className="inbox-preview">{inboxText(payday.restock)}</span>
                      )}
                    </InboxRow>
                  )}
                  {worldNotices.map((notice) => (
                    <InboxRow
                      key={notice.key}
                      icon={
                        <PhoneAppArtwork
                          kind={
                            notice.kind === "town"
                              ? "quest"
                              : notice.kind === "sale"
                                ? "tokocung"
                                : "map"
                          }
                        />
                      }
                      title={inboxText(notice.title)}
                      onOpen={() =>
                        useHud
                          .getState()
                          .setSheet(
                            notice.kind === "town"
                              ? "quests"
                              : notice.kind === "sale"
                                ? "tokocung"
                                : "map",
                          )
                      }
                      disabled={inDungeon}
                    >
                      <span className="inbox-preview">{inboxText(notice.text)}</span>
                    </InboxRow>
                  ))}
                  {cards.map((card) =>
                    card.kind === "bill" ? (
                      <InboxRow
                        key={card.key}
                        icon={<PhoneAppArtwork kind="cngbank" />}
                        title="Tagihan listrik & iuran RT"
                        action="Bayar"
                        onOpen={() => useHud.getState().openFromInbox({ app: "cngbank" })}
                        disabled={inDungeon}
                      >
                        <span className="inbox-preview">
                          <b>{rupiah(card.bill.amount)}</b> ·{" "}
                          {card.bill.owedDays > 1
                            ? `Telat ${card.bill.owedDays} hari`
                            : "Jatuh tempo hari ini"}
                        </span>
                      </InboxRow>
                    ) : (
                      <InboxRow
                        key={card.key}
                        icon={<PhoneAppArtwork kind="cungchat" />}
                        title={inboxText(card.chat.name) || "Pesan masuk"}
                        onOpen={() => {
                          dismissChat(card.chat);
                          useHud
                            .getState()
                            .openFromInbox({ app: "cungchat", threadId: card.chat.id });
                        }}
                        disabled={inDungeon}
                      >
                        <span className="inbox-preview">
                          {inboxText(card.chat.preview) || "Pesan baru"}
                        </span>
                      </InboxRow>
                    ),
                  )}
                </ul>
              </>
            )
          ) : activity?.length ? (
            <ul className="inbox-list" aria-label="Aktivitasmu">
              {activity.map((row) => (
                <li key={row.key} className="inbox-activity-row">
                  <time dateTime={row.dateTime}>{row.when}</time>
                  <p>{row.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="inbox-empty">
              <History aria-hidden />
              <p>{activity ? "Belum ada aktivitas yang kamu lakukan." : "Memuat aktivitas…"}</p>
            </div>
          )}
        </div>
      </div>
    </GameModal>
  );
}
