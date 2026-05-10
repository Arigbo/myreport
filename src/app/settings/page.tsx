"use client";

import React, { useState, useEffect } from "react";
import LayoutWrapper from "@/components/LayoutWrapper";
import { useApp, Role } from "@/context/AppContext";
import {
  User,
  Mail,
  Shield,
  Check,
  Bell,
  Smartphone,
  AlertCircle,
  MapPin,
  Calendar,
  X,
} from "lucide-react";
import { messaging } from "@/lib/firebase";
import { getToken } from "firebase/messaging";

export default function Settings() {
  const { user, updateUser } = useApp();

  const [formData, setFormData] = useState({
    name: user?.name || "",
    role: user?.role || "baptised",
    overseerName: user?.overseerName || "",
    overseerEmail: user?.overseerEmail || "",
    congregationSchedule: user?.congregationSchedule || [],
    preferredDays: user?.preferredDays || [],
    notificationsEnabled: user?.notificationsEnabled || false,
    emailRemindersEnabled: user?.emailRemindersEnabled || false,
  });

  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name,
        role: user.role,
        overseerName: user.overseerName || "",
        overseerEmail: user.overseerEmail,
        congregationSchedule: user.congregationSchedule || [],
        preferredDays: user.preferredDays || [],
        notificationsEnabled: user.notificationsEnabled || false,
        emailRemindersEnabled: user.emailRemindersEnabled || false,
      });
    }
  }, [user]);

  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          alert('Notification permission denied. Please allow notifications in your browser settings.');
          return;
        }

        let token = '';
        if (messaging) {
          try {
            token = await getToken(messaging, {
              vapidKey: "BBv-hCfIcL7pOlMSSuIYT7Tsf2aYWTkhQYWPagOkP2zp2JyBsd6Bww2NajvvZOjgQKGew4qx-4DApdEKDUCaZuk",
            });
          } catch (tokenErr) {
            console.warn('FCM token failed, using browser-only notifications:', tokenErr);
          }
        }

        // Immediately save to Firestore — don't wait for Save button
        await updateUser({ notificationsEnabled: true, fcmToken: token || undefined });
        setFormData(prev => ({ ...prev, notificationsEnabled: true, fcmToken: token }));

        // Show immediate confirmation notification right in the browser
        new Notification('✅ Alerts Activated!', {
          body: 'You will now receive reminders 1 hour before your scheduled field service.',
          icon: '/favicon.ico'
        });

      } catch (err) {
        console.error('Error enabling notifications:', err);
        alert('Could not enable notifications. Please try again.');
      }
    } else {
      await updateUser({ notificationsEnabled: false });
      setFormData(prev => ({ ...prev, notificationsEnabled: false }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUser(formData);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const updateSchedule = (day: string, startTime: string) => {
    setFormData(prev => {
      const schedule = prev.congregationSchedule;
      if (startTime) {
        const existing = schedule.find(s => s.day === day);
        if (existing) {
          return { ...prev, congregationSchedule: schedule.map(s => s.day === day ? { ...s, startTime } : s) };
        }
        return { ...prev, congregationSchedule: [...schedule, { day, startTime }] };
      } else {
        return { ...prev, congregationSchedule: schedule.filter(s => s.day !== day) };
      }
    });
  };

  const togglePreferredDay = (day: string) => {
    setFormData(prev => ({
      ...prev,
      preferredDays: prev.preferredDays.includes(day) 
        ? prev.preferredDays.filter(d => d !== day) 
        : [...prev.preferredDays, day]
    }));
  };

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <header style={{ marginBottom: "40px" }}>
          <h2 style={{ fontSize: "1.75rem" }}>Account Settings</h2>
          <p style={{ color: "var(--text-muted)" }}>
            Configure your publisher role and overseer contact details.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="glass card"
          style={{ padding: "40px" }}
        >
          <section style={{ marginBottom: "40px" }}>
            <h3
              style={{
                fontSize: "1.25rem",
                marginBottom: "24px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <User size={20} className="color-primary" /> Personal Information
            </h3>

            <div className="form-group" style={{ marginBottom: "20px" }}>
              <label>Your Full Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your name"
                required
              />
            </div>

            <div className="form-group">
              <label>Publisher Role</label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
                style={{ padding: "12px" }}
              >
                <option value="baptised">Baptised Publisher</option>
                <option value="auxiliary">Auxiliary Pioneer</option>
                <option value="regular">Regular Pioneer</option>
                <option value="special">Special Pioneer</option>
              </select>
            </div>
          </section>

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--border)",
              margin: "40px 0",
            }}
          />

          <section style={{ marginBottom: "40px" }}>
            <h3
              style={{
                fontSize: "1.25rem",
                marginBottom: "24px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <Mail size={20} className="color-primary" /> Group Overseer
              Details
            </h3>

            <div className="form-group" style={{ marginBottom: "24px" }}>
              <label>Overseer Name</label>
              <input
                type="text"
                name="overseerName"
                value={formData.overseerName}
                onChange={handleChange}
                placeholder="Br. Overseer"
                required
              />
            </div>

            <div className="form-group">
              <label>Overseer Email Address</label>
              <p
                style={{
                  fontSize: "0.875rem",
                  color: "var(--text-muted)",
                  marginBottom: "12px",
                }}
              >
                Your monthly report will be sent to this email address.
              </p>
              <input
                type="email"
                name="overseerEmail"
                value={formData.overseerEmail}
                onChange={handleChange}
                placeholder="overseer@example.com"
                required
              />
            </div>
          </section>

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--border)",
              margin: "40px 0",
            }}
          />

          <section style={{ marginBottom: "40px" }}>
            <h3
              style={{
                fontSize: "1.25rem",
                marginBottom: "24px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <MapPin size={20} className="color-primary" /> Congregation Field Service Day and Time
            </h3>
            
            <div style={{ marginBottom: '24px' }}>
              <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '12px', padding: '12px' }}>
                {days.map(day => {
                  const daySchedule = formData.congregationSchedule.find(s => s.day === day);
                  return (
                    <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontSize: '0.875rem' }}>{day}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input 
                          type="time" 
                          value={daySchedule?.startTime || ''}
                          onChange={(e) => updateSchedule(day, e.target.value)}
                          style={{ width: 'auto', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem' }}
                        />
                        {daySchedule?.startTime && (
                          <button 
                            type="button" 
                            onClick={() => updateSchedule(day, '')}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Clear time"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Calendar size={16} /> Days You Like to Go
              </h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {days.map(day => {
                  const isSelected = formData.preferredDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => togglePreferredDay(day)}
                      style={{
                        padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem',
                        border: '1px solid', borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                        backgroundColor: isSelected ? 'var(--secondary)' : 'white',
                        color: isSelected ? 'var(--primary)' : 'var(--text-muted)'
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--border)",
              margin: "40px 0",
            }}
          />

          <section style={{ marginBottom: "40px" }}>
            <h3
              style={{
                fontSize: "1.25rem",
                marginBottom: "24px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <Smartphone size={20} className="color-primary" /> Phone Reminders & Alerts
            </h3>
            <div
              style={{
                backgroundColor: "var(--secondary)",
                padding: "24px",
                borderRadius: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: formData.notificationsEnabled ? "16px" : "0",
                }}
              >
                <div>
                  <p style={{ fontWeight: 600, marginBottom: "4px" }}>
                    Push Notifications
                  </p>
                  <p
                    style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}
                  >
                    Get a reminder on your phone 1 hour before service starts.
                  </p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={formData.notificationsEnabled}
                    onChange={(e) => handleNotificationToggle(e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
              </div>
              {formData.notificationsEnabled && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "#059669",
                    fontSize: "0.875rem",
                    backgroundColor: "#ecfdf5",
                    padding: "12px",
                    borderRadius: "8px",
                  }}
                >
                  <Check size={16} />
                  Phone notifications are active for this device.
                </div>
              )}

            </div>
          </section>

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--border)",
              margin: "40px 0",
            }}
          />

          <section style={{ marginBottom: "40px" }}>
            <h3
              style={{
                fontSize: "1.25rem",
                marginBottom: "24px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <Mail size={20} className="color-primary" /> Email Settings
            </h3>
            <div
              style={{
                backgroundColor: "var(--secondary)",
                padding: "24px",
                borderRadius: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <p style={{ fontWeight: 600, marginBottom: "4px" }}>
                    Email Reminders
                  </p>
                  <p
                    style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}
                  >
                    Receive an email 1 hour before service starts.
                  </p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    name="emailRemindersEnabled"
                    checked={formData.emailRemindersEnabled}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setFormData(prev => ({ ...prev, emailRemindersEnabled: enabled }));
                      updateUser({ emailRemindersEnabled: enabled });
                    }}
                  />
                  <span className="slider round"></span>
                </label>
              </div>
            </div>
          </section>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: "12px 32px" }}
            >
              Save Settings
            </button>
            {saved && (
              <span
                className="animate-fade"
                style={{
                  color: "#10b981",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontWeight: 600,
                }}
              >
                <Check size={20} /> Settings saved successfully!
              </span>
            )}
          </div>
        </form>

        <div
          className="card"
          style={{
            marginTop: "24px",
            backgroundColor: "#fff7ed",
            border: "1px solid #ffedd5",
          }}
        >
          <div style={{ display: "flex", gap: "16px" }}>
            <Shield size={24} style={{ color: "#f97316" }} />
            <div>
              <h4 style={{ color: "#9a3412", marginBottom: "4px" }}>
                Data Privacy
              </h4>
              <p style={{ fontSize: "0.875rem", color: "#c2410c" }}>
                Your data is stored securely in your private Firebase Cloud
                account. Reports are only shared with your overseer when they
                are automatically finalized at the end of each month.
              </p>
            </div>
          </div>
        </div>
      </div>
    </LayoutWrapper>
  );
}
