import { AdventureShell } from "@/ui/adventure/AdventureShell";
import { ActionButton } from "@/ui/adventure/ActionButton";
import { EntryKeypad } from "@/ui/entry/EntryKeypad";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ClipboardEvent, type FocusEvent } from "react";
import { createGamePin, loginAccount, registerAccount, useSession } from "@/auth/useSession";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { Eye, EyeOff, X } from "lucide-react";
import "./auth.css";

type Mode = "login" | "register" | "link" | "reset";
type CodeSource = "app" | "admin" | "activation";
type NumericField = "phone" | "pin" | "confirmation" | "code";
type ActiveField = NumericField | "name" | null;

const FIELD_LIMIT: Record<NumericField, number> = {
  phone: 16,
  pin: 6,
  confirmation: 6,
  code: 48,
};

export function AuthScreen({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  const session = useSession();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(initialMode);
  const guestSignup = initialMode === "register" && !!session.user?.guest;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visiblePin, setVisiblePin] = useState<"pin" | "confirmation" | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const resendAt = useRef(0);
  const [activeField, setActiveField] = useState<ActiveField>(null);
  const [codeSource, setCodeSource] = useState<CodeSource | null>(null);
  const pending = useRef(false);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const creating = mode !== "login";
  const verifying = mode === "link" || mode === "reset";
  const locked = busy || sending || session.loading;
  const keypadField: NumericField | null =
    activeField && activeField !== "name" ? activeField : null;
  const title =
    mode === "register"
      ? "Daftar baru"
      : mode === "link"
        ? "Buat PIN game"
        : mode === "reset"
          ? "Atur ulang PIN"
          : "Masuk";
  const label = verifying
    ? codeSource
      ? "Simpan PIN"
      : "Kirim kode ke App"
    : mode === "register"
      ? "Daftar & masuk"
      : "Masuk";
  const phoneValid = /^[0-9]{9,16}$/.test(phone);
  const resendLabel = `Kirim ulang dalam ${cooldown >= 60 ? `${Math.floor(cooldown / 60)} mnt ` : ""}${cooldown % 60} dtk`;

  const values: Record<NumericField, string> = { phone, pin, confirmation, code };
  const setters: Record<NumericField, (value: string) => void> = {
    phone: (value) => {
      setPhone(value);
      setCooldown(0);
      setError("");
      setCode("");
      setNotice("");
    },
    pin: setPin,
    confirmation: setConfirmation,
    code: setCode,
  };

  const changeMode = (next: Mode) => {
    setMode(next);
    setCodeSource(null);
    setVisiblePin(null);
    setPin("");
    setConfirmation("");
    setCode("");
    setError("");
    setNotice("");
    setActiveField(null);
  };

  const enterCode = (source: CodeSource) => {
    if (!phoneValid) {
      setError("Masukkan nomor telepon yang valid, 9–16 angka.");
      return;
    }
    // Player dashboard codes always belong to reset, even from the first-PIN screen.
    changeMode(source === "admin" ? "reset" : mode);
    setCodeSource(source);
  };

  const waitToResend = (seconds: number) => {
    resendAt.current = Date.now() + seconds * 1000;
    setCooldown(seconds);
  };

  const requestCode = async () => {
    if (locked || pending.current || cooldown > 0) return;
    setError("");
    setNotice("");
    if (!phoneValid) {
      setError("Masukkan nomor telepon yang valid, 9–16 angka.");
      return;
    }
    pending.current = true;
    setSending(true);
    try {
      const result = await worldRequest<{ message: string; retryAfter: number }>("pin-request", {
        phone,
        purpose: mode === "reset" ? "reset" : "setup",
      });
      setNotice(result.message);
      waitToResend(result.retryAfter);
      setCodeSource("app");
      setActiveField(null);
    } catch (e) {
      if (e instanceof WorldApiError && e.status === 429 && e.retryAfter) {
        waitToResend(e.retryAfter);
        setError(
          "Permintaan kode dibatasi. Gunakan kode yang masih berlaku atau tunggu hingga bisa kirim ulang.",
        );
        return;
      }
      setError(e instanceof Error ? e.message : "Kode belum terkirim. Coba lagi.");
    } finally {
      pending.current = false;
      setSending(false);
    }
  };

  useEffect(() => {
    messageRef.current?.scrollIntoView({ block: "nearest" });
  }, [error, notice]);

  const appendDigit = (digit: string, field = keypadField) => {
    if (locked || !field) return;
    const current = values[field];
    if (current.length >= FIELD_LIMIT[field]) return;
    if (field !== "code" && !/^[0-9]$/.test(digit)) return;
    if (field === "code" && !/^[0-9a-f]$/i.test(digit)) return;
    setters[field](current + (field === "code" ? digit.toLowerCase() : digit));
  };

  const backspace = (field = keypadField) => {
    if (locked || !field) return;
    setters[field](values[field].slice(0, -1));
  };

  const clearField = (field = keypadField) => {
    if (locked || !field) return;
    setters[field]("");
  };

  useEffect(() => {
    if (session.user && !guestSignup) void navigate({ to: "/world", replace: true });
  }, [session.user, guestSignup, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    // A background tab can sleep while the player reads the notification.
    const timer = window.setTimeout(
      () => setCooldown(Math.max(0, Math.round((resendAt.current - Date.now()) / 1000))),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    let frame = 0;
    const keepInputVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const input = document.activeElement;
          if (!(input instanceof HTMLInputElement) || !input.matches(".entry-input")) return;
          const area = input.closest<HTMLElement>(".entry-form-scroll");
          if (!area) return;
          const field = input.getBoundingClientRect();
          const bounds = area.getBoundingClientRect();
          if (field.bottom > bounds.bottom - 8) area.scrollTop += field.bottom - bounds.bottom + 8;
          else if (field.top < bounds.top + 8) area.scrollTop -= bounds.top - field.top + 8;
        });
      });
    };
    window.visualViewport?.addEventListener("resize", keepInputVisible);
    document.addEventListener("focusin", keepInputVisible);
    return () => {
      cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener("resize", keepInputVisible);
      document.removeEventListener("focusin", keepInputVisible);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (locked || !keypadField) return;
      const target = event.target;
      if (target instanceof HTMLInputElement && !target.readOnly) return;
      if (event.key >= "0" && event.key <= "9") {
        event.preventDefault();
        appendDigit(event.key, keypadField);
      } else if (/^[a-f]$/i.test(event.key) && keypadField === "code") {
        event.preventDefault();
        appendDigit(event.key, keypadField);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        backspace(keypadField);
      } else if (event.key === "Escape") {
        event.preventDefault();
        clearField(keypadField);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const blurNumeric = (event: FocusEvent<HTMLInputElement>) => {
    const next = event.relatedTarget;
    if (next instanceof HTMLElement) {
      if (next.closest(".entry-keypad-dock")) return;
      if (next.matches("button, a, summary") && next.closest(".entry-auth-panel")) return;
      if (next.matches("[data-entry-keypad]")) return;
      if (next.matches(".entry-input:not([data-entry-keypad])")) {
        setActiveField("name");
        return;
      }
    }
    // Keep keypad while pressing a key (mousedown preventDefault); clear after true blur.
    window.setTimeout(() => {
      const focused = document.activeElement;
      if (focused instanceof HTMLElement) {
        if (focused.closest(".entry-keypad-dock")) return;
        if (focused.matches("button, a, summary") && focused.closest(".entry-auth-panel")) return;
        if (focused.matches("[data-entry-keypad]")) return;
        if (focused.matches(".entry-input:not([data-entry-keypad])")) {
          setActiveField("name");
          return;
        }
      }
      setActiveField(null);
    }, 0);
  };

  const numericProps = (field: NumericField) => ({
    readOnly: true as const,
    inputMode: "none" as const,
    enterKeyHint: "done" as const,
    autoCorrect: "off" as const,
    spellCheck: false,
    "data-entry-keypad": field,
    "aria-describedby": keypadField === field ? "entry-keypad" : undefined,
    className: `entry-input entry-input-keypad${activeField === field ? " is-active" : ""}`,
    disabled: locked,
    onFocus: () => setActiveField(field),
    onClick: () => setActiveField(field),
    onBlur: blurNumeric,
    onPaste: (event: ClipboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      const raw = event.clipboardData.getData("text");
      const cleaned =
        field === "code" ? raw.replace(/[^0-9a-f]/gi, "").toLowerCase() : raw.replace(/\D/g, "");
      setters[field](cleaned.slice(0, FIELD_LIMIT[field]));
      setActiveField(field);
    },
  });

  const pinField = (field: "pin" | "confirmation", label: string) => {
    const visible = visiblePin === field;
    return (
      <div className="entry-field">
        <label htmlFor={`entry-${field}`}>{label}</label>
        <div className="entry-pin">
          <input
            id={`entry-${field}`}
            autoComplete={creating ? "new-password" : "current-password"}
            type={visible ? "text" : "password"}
            value={values[field]}
            required
            minLength={6}
            maxLength={6}
            placeholder={field === "pin" ? "6 angka" : "Ulangi PIN"}
            {...numericProps(field)}
          />
          <button
            type="button"
            className="entry-pin-toggle"
            aria-label={`${visible ? "Sembunyikan" : "Tampilkan"} ${label}`}
            disabled={locked}
            onClick={() => setVisiblePin(visible ? null : field)}
          >
            {visible ? <EyeOff aria-hidden size={21} /> : <Eye aria-hidden size={21} />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <AdventureShell chapter="" entry allowPortrait chrome={false} className="entry-account-shell">
      <section
        className="entry-auth-panel"
        aria-labelledby="auth-title"
        data-mode={mode}
        onMouseDownCapture={(event) => {
          // Keep the keypad layout stable until the pressed control receives its click.
          if (
            keypadField &&
            event.target instanceof Element &&
            event.target.closest("button, a, summary")
          ) {
            event.preventDefault();
          }
        }}
      >
        <header className="entry-auth-header">
          <h1 id="auth-title">{title}</h1>
          <Link
            to={guestSignup ? "/world" : "/"}
            className="entry-auth-close"
            aria-label={guestSignup ? "Kembali ke dunia" : "Kembali ke halaman depan"}
            disabled={locked}
          >
            <X aria-hidden />
          </Link>
        </header>
        <form
          className="entry-auth-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (locked || pending.current) return;
            setActiveField(null);
            setVisiblePin(null);
            if (verifying && !codeSource) {
              await requestCode();
              return;
            }
            setError("");
            setNotice("");
            if (mode === "register" && !name.trim()) {
              setError("Isi nama pemain terlebih dahulu.");
              return;
            }
            if (!phoneValid) {
              setError("Masukkan nomor telepon yang valid, 9–16 angka.");
              return;
            }
            if (codeSource === "activation" && !/^[a-f0-9]{48}$/.test(code)) {
              setError(
                "Masukkan kode aktivasi panjang. Untuk kode 6 angka, pilih Pakai kode admin.",
              );
              return;
            }
            if (verifying && !/^(?:[0-9]{6}|[a-f0-9]{48})$/.test(code.trim())) {
              setError(
                codeSource === "admin"
                  ? "Masukkan kode dari admin."
                  : "Masukkan kode verifikasi dari notifikasi App.",
              );
              return;
            }
            if (mode === "reset" && pin === code) {
              setError("Pilih PIN baru yang berbeda dari kode verifikasi.");
              return;
            }
            if (!/^[0-9]{6}$/.test(pin)) {
              setError("PIN game harus berisi 6 angka.");
              return;
            }
            if (creating && pin !== confirmation) {
              setError("Konfirmasi PIN tidak sama.");
              return;
            }
            pending.current = true;
            setBusy(true);
            try {
              if (mode === "register") await registerAccount(name.trim(), phone, pin, confirmation);
              else if (verifying)
                await createGamePin(phone, code.trim(), pin, confirmation, mode === "reset");
              else await loginAccount(phone, pin);
              setPin("");
              setConfirmation("");
              setCode("");
            } catch (e) {
              if (mode === "register" && e instanceof WorldApiError && e.status === 409) {
                setMode("link");
                setCodeSource(null);
                setActiveField(null);
                setCode("");
                setNotice(
                  "Nomor sudah terdaftar di Toko Cung App. Kirim kode untuk membuat PIN game.",
                );
              } else setError(e instanceof Error ? e.message : "Gagal masuk. Coba lagi.");
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="entry-form-scroll">
            {verifying && (
              <div className="entry-auth-context">
                <p>
                  {codeSource === "admin"
                    ? "Masukkan kode dari admin. Rahasiakan PIN barumu, termasuk dari admin."
                    : codeSource === "activation"
                      ? "Masukkan kode aktivasi panjang dari dukungan Toko Cung."
                      : codeSource === "app"
                        ? "Masukkan kode dari notifikasi Toko Cung App."
                        : mode === "reset"
                          ? "Kode dari Toko Cung App berlaku 5 menit. Tanpa App, hubungi admin untuk verifikasi akun dan minta kode."
                          : "Kode dikirim ke notifikasi Toko Cung App dan berlaku 5 menit."}
                </p>
                {codeSource && (
                  <div className="entry-verified-phone">
                    <span>{phone}</span>
                    <button type="button" disabled={locked} onClick={() => changeMode(mode)}>
                      Ubah nomor
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="entry-fields">
              {mode === "register" && (
                <label className="entry-field entry-field-name">
                  Nama pemain
                  <input
                    autoComplete="nickname"
                    value={name}
                    required
                    maxLength={18}
                    disabled={locked}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={() => setActiveField("name")}
                    className="entry-input"
                  />
                </label>
              )}
              {(!verifying || !codeSource) && (
                <label className="entry-field">
                  Nomor telepon
                  <input
                    autoComplete="tel"
                    type="text"
                    value={phone}
                    required
                    maxLength={16}
                    placeholder="08…"
                    {...numericProps("phone")}
                  />
                </label>
              )}
              {verifying && !codeSource && (
                <button
                  type="button"
                  className="entry-recovery-code"
                  disabled={locked}
                  onClick={() => enterCode("admin")}
                >
                  Pakai kode admin
                </button>
              )}
              {verifying && !codeSource && cooldown > 0 && (
                <button
                  type="button"
                  className="entry-recovery-code"
                  disabled={locked}
                  onClick={() => enterCode("app")}
                >
                  Pakai kode dari App
                </button>
              )}
              {verifying && codeSource && (
                <label className="entry-field">
                  Kode verifikasi
                  <input
                    autoComplete="one-time-code"
                    type="text"
                    value={code}
                    required
                    maxLength={48}
                    autoCapitalize="none"
                    placeholder={
                      codeSource === "app" ? "Kode dari notifikasi App" : "Kode dari admin"
                    }
                    {...numericProps("code")}
                  />
                </label>
              )}
              {(!verifying || codeSource) && (
                <>
                  {pinField("pin", creating ? "PIN game baru" : "PIN game")}
                  {creating && pinField("confirmation", "Konfirmasi PIN game")}
                </>
              )}
            </div>
            {mode === "login" && (
              <button
                type="button"
                className="entry-forgot-pin"
                disabled={locked}
                onClick={() => changeMode("reset")}
              >
                Lupa PIN game?
              </button>
            )}
            {codeSource === "app" && (
              <button
                type="button"
                className="entry-resend-code"
                disabled={locked || cooldown > 0}
                onClick={() => void requestCode()}
              >
                {cooldown > 0 ? resendLabel : "Kirim ulang kode"}
              </button>
            )}
            {(error || session.error || notice) && (
              <p ref={messageRef} role={error || session.error ? "alert" : "status"}>
                {error || session.error || notice}
              </p>
            )}
            {mode === "link" && !codeSource && (
              <details className="entry-recovery-help">
                <summary>Tidak bisa membuka App?</summary>
                <p>Hubungi dukungan Toko Cung untuk pemulihan akun.</p>
                <button
                  type="button"
                  className="entry-recovery-code"
                  disabled={locked}
                  onClick={() => enterCode("activation")}
                >
                  Pakai kode aktivasi panjang
                </button>
              </details>
            )}
          </div>
          {keypadField && (
            <div id="entry-keypad" className="entry-keypad-dock">
              <p className="entry-keypad-hint">
                {keypadField === "phone"
                  ? "Nomor telepon"
                  : keypadField === "code"
                    ? "Kode verifikasi"
                    : keypadField === "confirmation"
                      ? "Konfirmasi PIN"
                      : "PIN game · 6 angka"}
              </p>
              <EntryKeypad
                disabled={locked}
                onDigit={(digit) => appendDigit(digit)}
                onBackspace={() => backspace()}
                onClear={() => clearField()}
              />
            </div>
          )}
          <footer className="entry-form-footer">
            <ActionButton
              type="submit"
              busy={busy || sending || session.loading}
              busyLabel={
                session.loading
                  ? "Memuat…"
                  : sending
                    ? "Mengirim kode…"
                    : mode === "login"
                      ? "Masuk…"
                      : mode === "register"
                        ? "Mendaftar…"
                        : "Menyimpan PIN…"
              }
              disabled={verifying && !codeSource && cooldown > 0}
              outcome={error ? "error" : undefined}
              showIcon={false}
              className="entry-submit w-full"
            >
              {verifying && !codeSource && cooldown > 0 ? resendLabel : label}
            </ActionButton>
            <nav className="entry-auth-options" aria-label="Pilihan akun">
              {mode === "login" ? (
                <>
                  <p>
                    Belum punya akun?{" "}
                    <button type="button" disabled={locked} onClick={() => changeMode("register")}>
                      Daftar baru
                    </button>
                  </p>
                  <button type="button" disabled={locked} onClick={() => changeMode("link")}>
                    Punya akun App? Buat PIN game
                  </button>
                </>
              ) : (
                <button type="button" disabled={locked} onClick={() => changeMode("login")}>
                  Kembali ke masuk
                </button>
              )}
            </nav>
          </footer>
        </form>
      </section>
    </AdventureShell>
  );
}
