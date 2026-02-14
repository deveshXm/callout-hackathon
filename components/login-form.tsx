"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const { sendOtp, verifyOtp } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSendOtp() {
    setLoading(true);
    setError("");
    try {
      const fullPhone = phone.startsWith("+") ? phone : `+91${phone}`;
      await sendOtp(fullPhone);
      setStep("otp");
    } catch (e: any) {
      setError(e.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    setLoading(true);
    setError("");
    try {
      await verifyOtp(code);
      router.push("/chat");
    } catch (e: any) {
      setError(e.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  }

  if (step === "phone") {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!loading && phone) handleSendOtp();
        }}
      >
        <div className="flex gap-2">
          <span className="flex items-center rounded-md border px-3 text-sm text-muted-foreground">
            +91
          </span>
          <Input
            placeholder="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={loading}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={loading || !phone}>
          {loading ? "Sending..." : "Send OTP"}
        </Button>
      </form>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!loading && code.length >= 6) handleVerify();
      }}
    >
      <Input
        placeholder="Enter 6-digit OTP"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        maxLength={6}
        disabled={loading}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading || code.length < 6}>
        {loading ? "Verifying..." : "Verify"}
      </Button>
      <Button type="button" variant="ghost" onClick={() => setStep("phone")} disabled={loading}>
        Change number
      </Button>
    </form>
  );
}
