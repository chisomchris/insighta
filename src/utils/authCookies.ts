import type { Response } from "express";

export const sendAuthCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
) => {
  // Access Token Cookie
  res.cookie("accessToken", tokens.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 3 * 60 * 1000, // 15 mins
  });

  // Refresh Token Cookie
  res.cookie("refreshToken", tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/refresh", // Limit scope to refresh calls
    maxAge: 5 * 60 * 1000, // 7 days
  });

  // CSRF Token (Accessible to JS so the frontend can read it)
  const csrfToken = crypto.randomUUID();
  res.cookie("csrf-token", csrfToken, {
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
  });
};
