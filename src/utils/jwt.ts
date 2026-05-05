import jwt from "jsonwebtoken";
import { env } from "../config/env";

const ACCESS_SECRET = env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = env.JWT_REFRESH_SECRET;

export const generateTokens = (user: any) => {
  const payload = { id: user.id, role: user.role };

  const accessToken = jwt.sign(payload, ACCESS_SECRET, { expiresIn: "3m" });
  const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: "5m" });

  return { accessToken, refreshToken };
};

export const verifyAccessToken = (token: string) => {
  return jwt.verify(token, ACCESS_SECRET) as { id: string; role: string };
};

export const verifyRefreshToken = (token: string) => {
  return jwt.verify(token, REFRESH_SECRET) as { id: string; role: string };
};
