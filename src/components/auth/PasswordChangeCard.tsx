"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";

interface PasswordChangeCardProps {
  onSuccessToast?: (message: string) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function PasswordChangeCard({
  onSuccessToast,
  title = "Account Security & Password",
  subtitle = "Verify your current password before setting a new login password.",
  compact = false,
}: PasswordChangeCardProps) {
  const [oldPassword, setOldPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [showOld, setShowOld] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const [isUpdating, setIsUpdating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setSuccessMessage(null);

    if (!oldPassword) {
      setError("Please enter your current (old) password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword === oldPassword) {
      setError("New password must be different from your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setIsUpdating(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || "Could not update password.");
        return;
      }

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const msg = data?.message || "Password updated successfully.";
      setSuccessMessage(msg);
      onSuccessToast?.(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while updating password.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!isUpdating && oldPassword && newPassword && confirmPassword) {
        void handleSubmit();
      }
    }
  };

  return (
    <div
      onKeyDown={handleKeyDown}
      className={
        compact
          ? "rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 space-y-4"
          : "p-6 rounded-2xl bg-white border border-[#E7E7EB] space-y-4"
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={
            compact
              ? "w-8 h-8 rounded-lg bg-[#EEF2FF] text-[#5145CD] flex items-center justify-center shrink-0"
              : "w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#5145CD] flex items-center justify-center shrink-0"
          }
        >
          <KeyRound className={compact ? "w-4 h-4" : "w-5 h-5"} />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#18181B]">{title}</h3>
          <p className="text-xs text-[#73737C] mt-0.5">{subtitle}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[#BA1A1A] text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16834A] text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className={compact ? "space-y-3" : "grid grid-cols-1 md:grid-cols-3 gap-4 pt-1"}>
        <div className="space-y-1.5">
          <label
            htmlFor={compact ? "student-old-password" : "mentor-old-password"}
            className="block text-xs font-semibold text-[#18181B]"
          >
            Current (Old) Password
          </label>
          <div className="relative">
            <input
              id={compact ? "student-old-password" : "mentor-old-password"}
              type={showOld ? "text" : "password"}
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] text-xs text-[#18181B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5145CD]/20 focus:border-[#5145CD] transition-colors"
            />
            <button
              type="button"
              aria-label={showOld ? "Hide current password" : "Show current password"}
              onClick={() => setShowOld((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#73737C] hover:text-[#18181B] cursor-pointer"
            >
              {showOld ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={compact ? "student-new-password" : "mentor-new-password"}
            className="block text-xs font-semibold text-[#18181B]"
          >
            New Password
          </label>
          <div className="relative">
            <input
              id={compact ? "student-new-password" : "mentor-new-password"}
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] text-xs text-[#18181B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5145CD]/20 focus:border-[#5145CD] transition-colors"
            />
            <button
              type="button"
              aria-label={showNew ? "Hide new password" : "Show new password"}
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#73737C] hover:text-[#18181B] cursor-pointer"
            >
              {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={compact ? "student-confirm-password" : "mentor-confirm-password"}
            className="block text-xs font-semibold text-[#18181B]"
          >
            Confirm New Password
          </label>
          <div className="relative">
            <input
              id={compact ? "student-confirm-password" : "mentor-confirm-password"}
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] text-xs text-[#18181B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5145CD]/20 focus:border-[#5145CD] transition-colors"
            />
            <button
              type="button"
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#73737C] hover:text-[#18181B] cursor-pointer"
            >
              {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      <div
        className={
          compact ? "pt-1 space-y-2" : "flex flex-wrap items-center justify-between gap-3 pt-1"
        }
      >
        <p className="text-[11px] text-[#73737C]">
          Verifies current password via Supabase Auth before updating session.
        </p>
        <button
          type="button"
          disabled={isUpdating || !oldPassword || !newPassword || !confirmPassword}
          onClick={handleSubmit}
          className={
            compact
              ? "tactile w-full rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-white px-3.5 py-2.5 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
              : "tactile px-5 py-2.5 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
          }
        >
          {isUpdating ? "Verifying & Updating..." : "Update Password"}
        </button>
      </div>
    </div>
  );
}
