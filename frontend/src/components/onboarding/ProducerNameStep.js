import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { ArrowRight, Loader2 } from "lucide-react";
import { API } from "@/App";
import { setAuthToken } from "@/lib/auth";
import { track } from "@/lib/analytics";
import {
  PRODUCER_NAME_MAX,
  PRODUCER_NAME_MIN,
  hasDroppedChars,
  producerNameErrorMessage,
  validateProducerName,
} from "@/components/onboarding/producerName";
import "./ProducerNameStep.css";

// First-run step for brand-new accounts: before the guided tour, they pick the producer name
// they go by. It looks like a console channel strip: the name lights up on a display as they
// type (in the form it will be saved in), and a level meter fills with each character.
// There's no skip: the account has a temporary name until this is set.

const METER_SEGMENTS = PRODUCER_NAME_MAX;

const ProducerNameStep = ({ open, suggestedName, onDone }) => {
  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const ids = useId();
  const titleId = `${ids}-title`;
  const inputId = `${ids}-input`;
  const hintId = `${ids}-hint`;
  const statusId = `${ids}-status`;

  const check = validateProducerName(value);
  const name = check.name;
  const dropped = hasDroppedChars(value);
  const changed = value.trim() !== "" && value !== name;
  const canSubmit = check.ok && !saving;

  // Opening: focus the input and keep the page behind from scrolling.
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Keep Tab inside the dialog. Escape does nothing: this step can't be dismissed.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = dialogRef.current.querySelectorAll("input:not([disabled]), button:not([disabled])");
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const handleChange = (event) => {
    setValue(event.target.value);
    if (serverError) setServerError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit) return;
    setSaving(true);
    setServerError("");
    try {
      // The normalized form, so what's saved is exactly what the display shows.
      const response = await axios.post(`${API}/auth/producer-name`, { name });
      const { access_token: token, user } = response.data || {};
      if (token) setAuthToken(token);
      track("producer_name_set");
      // The response carries the updated account; read it back if it ever doesn't.
      const nextUser = user || (await axios.get(`${API}/auth/me`)).data;
      onDone?.(nextUser);
    } catch (error) {
      // A 409 can also mean the name was set meanwhile (another tab). If so, move on.
      if (error?.response?.status === 409) {
        try {
          const me = await axios.get(`${API}/auth/me`);
          if (me.data && !me.data.needs_producer_name) {
            onDone?.(me.data);
            return;
          }
        } catch {
          // Fall through to the message.
        }
      }
      setServerError(producerNameErrorMessage(error));
      setSaving(false);
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    }
  };

  const showInline = touched || value.trim() !== "";
  const message = serverError || (showInline ? check.message : "");
  const tone = serverError || (showInline && !check.ok && value.trim() !== "") ? "is-error" : check.ok ? "is-ok" : "";
  const lit = Math.min(name.length, METER_SEGMENTS);
  const meterState = name.length > PRODUCER_NAME_MAX ? "is-over" : check.ok ? "is-ok" : name.length ? "is-low" : "";

  return createPortal(
    <div className="smb-pn" data-testid="producer-name-step">
      <div className="smb-pn-backdrop" aria-hidden="true">
        <span className="smb-pn-glow" />
        <span className="smb-pn-grid" />
      </div>

      <div
        ref={dialogRef}
        className="smb-pn-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
      >
        <div className="smb-pn-strip" aria-hidden="true">
          <span className="smb-pn-ch">CH 01</span>
          <span className="smb-pn-label">New artist</span>
          <span className={`smb-pn-lamp ${check.ok ? "is-on" : ""}`}>
            <i />
            {check.ok ? "Ready" : "Standby"}
          </span>
        </div>

        <header className="smb-pn-head">
          <h1 id={titleId} className="smb-pn-title">What do they call you?</h1>
          <p className="smb-pn-sub">
            Pick your producer name. It&apos;s the name SendMyBeat shows for you.
          </p>
        </header>

        {/* The display: the name in lights, exactly as it will be saved. */}
        <div className={`smb-pn-display ${name ? "has-name" : ""}`} aria-hidden="true">
          <span className="smb-pn-display-kicker">Prod. by</span>
          <span className="smb-pn-display-name" key={name ? "on" : "off"}>
            {name || "yourname"}
          </span>
          <span className="smb-pn-display-scan" />
        </div>

        <form className="smb-pn-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor={inputId} className="smb-pn-input-label">Producer name</label>
          <div className={`smb-pn-field ${tone}`}>
            <span className="smb-pn-at" aria-hidden="true">@</span>
            <input
              ref={inputRef}
              id={inputId}
              className="smb-pn-input"
              type="text"
              value={value}
              onChange={handleChange}
              onBlur={() => setTouched(true)}
              placeholder={suggestedName || "metroboomin"}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              maxLength={64}
              disabled={saving}
              aria-invalid={Boolean(message) && tone === "is-error"}
              aria-describedby={`${statusId} ${hintId}`}
              data-testid="producer-name-input"
            />
          </div>

          <div className={`smb-pn-meter ${meterState}`} aria-hidden="true">
            {Array.from({ length: METER_SEGMENTS }, (_, i) => (
              <span key={i} className={`${i < lit ? "is-lit" : ""} ${i < PRODUCER_NAME_MIN ? "is-min" : ""}`} />
            ))}
          </div>

          <div className="smb-pn-status">
            <p id={statusId} className={`smb-pn-message ${tone}`} aria-live="polite">
              {message
                || (changed && name
                  ? `Shows as “${name}”${dropped ? " (some characters aren't allowed)" : ""}.`
                  : `${PRODUCER_NAME_MIN}–${PRODUCER_NAME_MAX} characters: letters, numbers, _ . -`)}
            </p>
            <span className="smb-pn-count" aria-hidden="true">
              {name.length}/{PRODUCER_NAME_MAX}
            </span>
          </div>

          <button
            type="submit"
            className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full smb-pn-submit"
            disabled={!canSubmit}
            data-testid="producer-name-submit"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 smb-pn-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                That&apos;s me
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>

          <p id={hintId} className="smb-pn-hint smb-t2">
            Spaces and capitals are dropped, so “Metro Boomin” becomes “metroboomin”. You can change
            the rest of your profile any time in Settings.
          </p>
        </form>
      </div>
    </div>,
    document.body,
  );
};

export default ProducerNameStep;
