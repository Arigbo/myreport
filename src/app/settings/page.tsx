"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Calendar, CalendarPlus, Check, MapPin, Shield, User, Users, X } from "lucide-react";
import LayoutWrapper from "@/components/LayoutWrapper";
import { useApp, type Role } from "@/context/AppContext";
import { buildScheduleIcs } from "@/lib/calendar";
import { downloadBlob } from "@/lib/reportShare";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface FormState {
  name: string;
  role: Role;
  overseerName: string;
  overseerEmail: string;
  overseerPhone: string;
  congregationSchedule: { day: string; startTime: string }[];
  preferredDays: string[];
}

const divider = <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "36px 0" }} />;
const sectionTitle = { fontSize: "1.25rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" } as const;

export default function Settings() {
  const { user, updateUser } = useApp();
  const [formData, setFormData] = useState<FormState>({
    name: "",
    role: "baptised",
    overseerName: "",
    overseerEmail: "",
    overseerPhone: "",
    congregationSchedule: [],
    preferredDays: [],
  });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  // Fill the form once the profile arrives (not on every live update, so typing isn't overwritten).
  useEffect(() => {
    if (!user || loadedFor === (user.email ?? "")) return;
    setFormData({
      name: user.name || "",
      role: user.role || "baptised",
      overseerName: user.overseerName || "",
      overseerEmail: user.overseerEmail || "",
      overseerPhone: user.overseerPhone || "",
      congregationSchedule: user.congregationSchedule || [],
      preferredDays: user.preferredDays || [],
    });
    setLoadedFor(user.email ?? "");
  }, [user, loadedFor]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setStatus("idle");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.name.trim()) return setError("Enter your name.");
    if (formData.overseerEmail && !/^\S+@\S+\.\S+$/.test(formData.overseerEmail.trim())) {
      return setError("The overseer's email address doesn't look right.");
    }
    setStatus("saving");
    try {
      await updateUser({
        ...formData,
        name: formData.name.trim(),
        overseerName: formData.overseerName.trim(),
        overseerEmail: formData.overseerEmail.trim(),
        overseerPhone: formData.overseerPhone.trim(),
      });
      setStatus("saved");
      window.setTimeout(() => setStatus("idle"), 3000);
    } catch (err) {
      setError(`Couldn't save: ${(err as Error).message}`);
      setStatus("idle");
    }
  };

  const updateSchedule = (day: string, startTime: string) => {
    setStatus("idle");
    setFormData((prev) => {
      const schedule = prev.congregationSchedule.filter((s) => s.day !== day);
      return { ...prev, congregationSchedule: startTime ? [...schedule, { day, startTime }] : schedule };
    });
  };

  const togglePreferredDay = (day: string) => {
    setStatus("idle");
    setFormData((prev) => ({
      ...prev,
      preferredDays: prev.preferredDays.includes(day) ? prev.preferredDays.filter((d) => d !== day) : [...prev.preferredDays, day],
    }));
  };

  const addToCalendar = () => {
    const ics = buildScheduleIcs(formData.congregationSchedule);
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "field-service-schedule.ics");
  };

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <header style={{ marginBottom: "32px" }}>
          <h2 style={{ fontSize: "1.75rem" }}>Account Settings</h2>
          <p style={{ color: "var(--text-muted)" }}>Your role, your group overseer, and your congregation&apos;s schedule.</p>
        </header>

        <form onSubmit={handleSubmit} className="glass card" style={{ padding: "36px" }} noValidate>
          <section>
            <h3 style={sectionTitle}>
              <User size={20} color="var(--primary)" /> Personal information
            </h3>
            <div className="form-group">
              <label htmlFor="name">Your full name</label>
              <input id="name" type="text" name="name" value={formData.name} onChange={handleChange} placeholder="Enter your name" />
            </div>
            <div className="form-group">
              <label htmlFor="role">Publisher role</label>
              <select id="role" name="role" value={formData.role} onChange={handleChange} style={{ padding: "12px" }}>
                <option value="baptised">Publisher</option>
                <option value="auxiliary">Auxiliary pioneer</option>
                <option value="regular">Regular pioneer</option>
                <option value="special">Special pioneer</option>
              </select>
              <p className="field-hint">Pioneers also report hours and publications.</p>
            </div>
          </section>

          {divider}

          <section>
            <h3 style={sectionTitle}>
              <Users size={20} color="var(--primary)" /> Group overseer
            </h3>
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginTop: -8, marginBottom: 18 }}>
              When you send your monthly report, MyReport opens your email or WhatsApp with these details filled in.
            </p>
            <div className="form-group">
              <label htmlFor="overseerName">Name</label>
              <input id="overseerName" type="text" name="overseerName" value={formData.overseerName} onChange={handleChange} placeholder="Brother…" />
            </div>
            <div className="grid-responsive-1-1" style={{ gap: 16, marginTop: 18 }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label htmlFor="overseerEmail">Email</label>
                <input id="overseerEmail" type="email" name="overseerEmail" value={formData.overseerEmail} onChange={handleChange} placeholder="overseer@example.com" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label htmlFor="overseerPhone">WhatsApp number</label>
                <input id="overseerPhone" type="tel" name="overseerPhone" value={formData.overseerPhone} onChange={handleChange} placeholder="+234 801 234 5678" />
              </div>
            </div>
            <p className="field-hint">Include the country code in the WhatsApp number.</p>
          </section>

          {divider}

          <section>
            <h3 style={sectionTitle}>
              <MapPin size={20} color="var(--primary)" /> Congregation field service
            </h3>
            <div style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "4px 14px", marginBottom: 20 }}>
              {DAYS.map((day, i) => {
                const daySchedule = formData.congregationSchedule.find((s) => s.day === day);
                return (
                  <div key={day} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
                    <label htmlFor={`time-${day}`} style={{ fontSize: "0.9375rem", margin: 0, fontWeight: 500 }}>{day}</label>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <input
                        id={`time-${day}`}
                        type="time"
                        value={daySchedule?.startTime || ""}
                        onChange={(e) => updateSchedule(day, e.target.value)}
                        style={{ width: "auto", padding: "6px 10px", borderRadius: "8px", fontSize: "0.875rem" }}
                      />
                      {daySchedule?.startTime && (
                        <button type="button" className="icon-btn" onClick={() => updateSchedule(day, "")} aria-label={`Clear ${day}`}>
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="form-group">
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Calendar size={16} /> Days you like to go
              </label>
              <div className="chip-row">
                {DAYS.map((day) => (
                  <button key={day} type="button" onClick={() => togglePreferredDay(day)} className={`chip${formData.preferredDays.includes(day) ? " selected" : ""}`}>
                    {day}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {divider}

          <section>
            <h3 style={sectionTitle}>
              <CalendarPlus size={20} color="var(--primary)" /> Reminders
            </h3>
            <div style={{ backgroundColor: "var(--secondary)", padding: "20px 22px", borderRadius: "16px", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <p style={{ fontWeight: 600, marginBottom: "4px" }}>Add field service to your calendar</p>
                <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
                  Your phone&apos;s calendar reminds you an hour before each meeting for field service. It&apos;s free and works even when MyReport is closed.
                </p>
              </div>
              <button type="button" className="btn btn-outline" onClick={addToCalendar} disabled={!formData.congregationSchedule.length}>
                <CalendarPlus size={18} /> Add to calendar
              </button>
            </div>
            {!formData.congregationSchedule.length && <p className="field-hint">Set at least one day and time above first.</p>}
          </section>

          {error && (
            <div className="notice error" style={{ marginTop: 28 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{error}</span>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: 32, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" style={{ padding: "12px 32px" }} disabled={status === "saving"}>
              {status === "saving" ? "Saving…" : "Save settings"}
            </button>
            {status === "saved" && (
              <span className="animate-fade" style={{ color: "#10b981", display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                <Check size={20} /> Saved
              </span>
            )}
          </div>
        </form>

        <div className="card" style={{ marginTop: "24px", backgroundColor: "#f5f3ff", border: "1px solid #ddd6fe" }}>
          <div style={{ display: "flex", gap: "16px" }}>
            <Shield size={24} color="var(--primary)" style={{ flexShrink: 0 }} />
            <div>
              <h4 style={{ color: "#5b21b6", marginBottom: "4px" }}>Your data</h4>
              <p style={{ fontSize: "0.875rem", color: "#6d28d9" }}>
                Your reports and students are stored in your own private account. Nothing is shared with anyone until you send a report yourself.
              </p>
            </div>
          </div>
        </div>
      </div>
    </LayoutWrapper>
  );
}
