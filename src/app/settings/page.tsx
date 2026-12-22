"use client";

import React, { useEffect, useMemo, useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { CalendarDays, CalendarPlus, KeyRound, LogOut, MapPin, Shield, User, Users } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import PageHeader from "@/components/ui/PageHeader";
import Notice from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { DayChips, RolePicker, ScheduleEditor } from "@/components/ProfileFields";
import { useApp, type Role } from "@/context/AppContext";
import { auth, signOutAndClear } from "@/lib/firebase";
import { buildScheduleIcs } from "@/lib/calendar";
import { downloadBlob } from "@/lib/reportShare";
import { authErrorMessage } from "@/lib/authErrors";
import { isEmail } from "@/lib/validation";

interface FormState {
  name: string;
  role: Role;
  overseerName: string;
  overseerEmail: string;
  overseerPhone: string;
  congregationSchedule: { day: string; startTime: string }[];
  preferredDays: string[];
}

const EMPTY: FormState = {
  name: "",
  role: "baptised",
  overseerName: "",
  overseerEmail: "",
  overseerPhone: "",
  congregationSchedule: [],
  preferredDays: [],
};

const fromProfile = (user: ReturnType<typeof useApp>["user"]): FormState => ({
  name: user?.name || "",
  role: user?.role || "baptised",
  overseerName: user?.overseerName || "",
  overseerEmail: user?.overseerEmail || "",
  overseerPhone: user?.overseerPhone || "",
  congregationSchedule: user?.congregationSchedule || [],
  preferredDays: user?.preferredDays || [],
});

function SettingsForm() {
  const { user, fbUser, updateUser } = useApp();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saved, setSaved] = useState<FormState>(EMPTY);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resetState, setResetState] = useState<"idle" | "sending" | "sent">("idle");

  // Fill the form once the profile arrives (not on every live update, so typing isn't overwritten).
  useEffect(() => {
    const key = fbUser?.uid;
    if (!user || !key || loadedFor === key) return;
    const initial = fromProfile(user);
    setForm(initial);
    setSaved(initial);
    setLoadedFor(key);
  }, [user, fbUser, loadedFor]);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Enter your name.");
    if (form.overseerEmail.trim() && !isEmail(form.overseerEmail.trim())) {
      return setError("The overseer's email address doesn't look right.");
    }
    const clean: FormState = {
      ...form,
      name: form.name.trim(),
      overseerName: form.overseerName.trim(),
      overseerEmail: form.overseerEmail.trim(),
      overseerPhone: form.overseerPhone.trim(),
    };
    setSaving(true);
    try {
      await updateUser(clean);
      setForm(clean);
      setSaved(clean);
      toast("Settings saved");
    } catch (err) {
      setError(`Couldn't save: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const addToCalendar = () => {
    const ics = buildScheduleIcs(form.congregationSchedule);
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "field-service-schedule.ics");
  };

  const sendReset = async () => {
    if (!fbUser?.email) return;
    setResetState("sending");
    try {
      await sendPasswordResetEmail(auth, fbUser.email);
      setResetState("sent");
    } catch (err) {
      setResetState("idle");
      toast(authErrorMessage(err), "error");
    }
  };

  const handleSignOut = () => {
    signOutAndClear().catch(err => toast(`Couldn't sign out: ${(err as Error).message}`, "error"));
  };

  return (
    <div className="page page-narrow" style={{ maxWidth: 760 }}>
      <PageHeader title="Settings" subtitle="Your role, your group overseer and your congregation's schedule." />

      <form onSubmit={handleSubmit} className="stack" noValidate>
        <section className="card card-pad-lg" aria-labelledby="profile-heading">
          <h2 id="profile-heading" className="card-title mb-3">
            <User size={18} /> Profile
          </h2>
          <div className="field">
            <label htmlFor="name">Your full name</label>
            <input id="name" maxLength={200} value={form.name} onChange={e => set("name", e.target.value)} placeholder="Enter your name" autoComplete="name" />
          </div>
          <div className="field">
            <span className="label">Publisher role</span>
            <RolePicker value={form.role} onChange={role => set("role", role)} />
          </div>
        </section>

        <section id="overseer" className="card card-pad-lg" aria-labelledby="overseer-heading" style={{ scrollMarginTop: 90 }}>
          <h2 id="overseer-heading" className="card-title">
            <Users size={18} /> Group overseer
          </h2>
          <p className="card-subtitle mb-3">When you send your monthly report, MyReport opens your email or WhatsApp with these details filled in.</p>
          <div className="field">
            <label htmlFor="overseerName">Name</label>
            <input id="overseerName" maxLength={200} value={form.overseerName} onChange={e => set("overseerName", e.target.value)} placeholder="e.g. Brother Adeyemi" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="overseerEmail">Email</label>
              <input id="overseerEmail" type="email" inputMode="email" value={form.overseerEmail} onChange={e => set("overseerEmail", e.target.value)} placeholder="overseer@example.com" />
            </div>
            <div className="field">
              <label htmlFor="overseerPhone">WhatsApp number</label>
              <input id="overseerPhone" type="tel" inputMode="tel" value={form.overseerPhone} onChange={e => set("overseerPhone", e.target.value)} placeholder="+234 801 234 5678" maxLength={40} />
            </div>
          </div>
          <p className="hint">Include the country code in the WhatsApp number.</p>
        </section>

        <section className="card card-pad-lg" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading" className="card-title">
            <MapPin size={18} /> Meetings for field service
          </h2>
          <p className="card-subtitle mb-2">Set the start time for each day your congregation meets.</p>
          <ScheduleEditor schedule={form.congregationSchedule} onChange={s => set("congregationSchedule", s)} />

          <div className="field mt-3">
            <span className="label row" style={{ gap: 6 }}>
              <CalendarDays size={16} /> Days you like to go
            </span>
            <DayChips value={form.preferredDays} onChange={d => set("preferredDays", d)} label="Days you like to go" />
          </div>

          <Notice
            tone="brand"
            icon={<CalendarPlus size={18} />}
            title="Get reminders in your calendar"
            className="mt-2"
            actions={
              <button type="button" className="btn btn-secondary btn-sm" onClick={addToCalendar} disabled={!form.congregationSchedule.length}>
                <CalendarPlus size={16} /> Add to calendar
              </button>
            }
          >
            {form.congregationSchedule.length
              ? "Your phone's calendar reminds you an hour before each meeting, even when MyReport is closed."
              : "Set at least one day and time above, then add them to your phone's calendar."}
          </Notice>
        </section>

        {error && <Notice tone="error">{error}</Notice>}

        <div className={`form-actions${dirty ? " form-actions-sticky" : ""}`}>
          {dirty && <span className="text-sm muted grow">Unsaved changes</span>}
          <button type="button" className="btn btn-secondary" disabled={!dirty || saving} onClick={() => setForm(saved)}>
            Discard
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || !dirty} style={{ minWidth: 150 }}>
            {saving && <span className="spinner spinner-sm" style={{ borderTopColor: "#fff" }} />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>

      <section className="card card-pad-lg mt-3" aria-labelledby="account-heading">
        <h2 id="account-heading" className="card-title mb-2">
          <KeyRound size={18} /> Account
        </h2>
        <div className="row row-wrap" style={{ gap: 12 }}>
          <div className="grow" style={{ flexBasis: 220, minWidth: 0 }}>
            <p className="text-sm muted">Signed in as</p>
            <p className="strong" style={{ overflowWrap: "anywhere" }}>{fbUser?.email}</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={sendReset} disabled={resetState !== "idle"}>
            {resetState === "sent" ? "Reset email sent" : resetState === "sending" ? "Sending…" : "Change password"}
          </button>
          <button type="button" className="btn btn-danger-ghost btn-sm" onClick={handleSignOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
        {resetState === "sent" && <p className="hint mt-1">Check your inbox for a link to choose a new password.</p>}
      </section>

      <Notice tone="info" icon={<Shield size={18} />} title="Your data" className="mt-3">
        Your reports and students are stored in your own private account, and your report numbers are encrypted. Nothing is shared until you send a report yourself.
      </Notice>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsForm />
    </AppShell>
  );
}
