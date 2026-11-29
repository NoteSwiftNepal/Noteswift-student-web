import api from "@/api/axios";
import { getWebSessionId } from "@/lib/webSessionId";
import type { ApiResponse } from "@/types/api";
import type { Student } from "@/types/student";

// Wrappers mirror the mobile app's api/student/auth.ts request/response
// shapes exactly (blueprint §5.2) — the backend is shared across both.

export const sendPhoneOtp = async (
  phone_number: string
): Promise<ApiResponse<{ message: string; otpDigits?: number }>> => {
  const res = await api.post(
    "/auth/send-phone-otp",
    // Ask for a 4-digit code; the reply's otpDigits says what was sent
    // (a backend from before 4-digit codes sends 6).
    { phone_number, otp_digits: 4 },
    // Not logged in yet, so the request interceptor's auth header doesn't
    // apply here — attach the web-session id explicitly instead.
    { headers: { "x-device-fingerprint": getWebSessionId() } }
  );
  return res.data;
};

export type VerifyPhoneOtpResult =
  | { isNewUser: true; message: string }
  | {
      isNewUser: false;
      activeSessionExists: boolean;
      user: Student;
      accessToken: string;
      refreshToken: string;
    };

export const verifyPhoneOtp = async (
  phone_number: string,
  otp_code: string
): Promise<ApiResponse<VerifyPhoneOtpResult>> => {
  const res = await api.post(
    "/auth/verify-phone-otp",
    { phone_number, otp_code },
    { headers: { "x-device-fingerprint": getWebSessionId() } }
  );
  return res.data;
};

export interface CompleteRegistrationPayload {
  phone_number: string;
  full_name: string;
  grade: number;
  gender?: "male" | "female" | "other";
  dateOfBirth?: string; // ISO string
  province?: string;
  district?: string;
  institution?: string;
  municipality?: string;
  ward?: number;
  schoolId?: string;
}

// Registered schools for the signup dropdown (public, pre-auth), as mobile.
export interface RegistrationSchool {
  _id: string;
  name: string;
  shortCode: string;
}

export const getSchoolsForRegistration = async (): Promise<RegistrationSchool[]> => {
  const res = await api.get("/auth/schools");
  if (res.data?.error) throw new Error(res.data.message || "Failed to load schools");
  return res.data?.result?.schools ?? [];
};

export interface CompleteRegistrationResult {
  isNewUser: false;
  user: Student;
  accessToken: string;
  refreshToken: string;
  message: string;
}

export const completeRegistration = async (
  payload: CompleteRegistrationPayload
): Promise<ApiResponse<CompleteRegistrationResult>> => {
  const res = await api.post("/auth/complete-registration", payload, {
    headers: { "x-device-fingerprint": getWebSessionId() },
  });
  return res.data;
};

export const logoutStudent = async (): Promise<ApiResponse<{ message: string }>> => {
  const res = await api.post("/auth/logout");
  return res.data;
};

export const getCurrentStudent = async (): Promise<
  ApiResponse<{ student: Student }>
> => {
  const res = await api.get("/auth/me");
  return res.data;
};

// ─── QR login (scan from the mobile app) ──────────────────────────────────

export const createQrLogin = async (): Promise<
  ApiResponse<{ code: string; expiresInMs: number }>
> => {
  const res = await api.post("/auth/qr/create");
  return res.data;
};

export type QrLoginStatus =
  | { status: "pending" | "expired" }
  | { status: "approved"; user: Student; accessToken: string; refreshToken: string };

export const getQrLoginStatus = async (code: string): Promise<ApiResponse<QrLoginStatus>> => {
  const res = await api.get(`/auth/qr/${encodeURIComponent(code)}/status`);
  return res.data;
};
