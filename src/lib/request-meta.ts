import { createHash } from "crypto";
import { DeviceType, type DeviceType as DeviceTypeValue } from "@/lib/types";

const MOBILE_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

export function detectDeviceType(userAgent: string | null): DeviceTypeValue {
  if (userAgent && MOBILE_RE.test(userAgent)) {
    return DeviceType.Mobile;
  }
  return DeviceType.Desktop;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

export function getRequestMeta(request: Request) {
  const userAgent = request.headers.get("user-agent");
  const ip = getClientIp(request);
  return {
    userAgent,
    ipHash: hashIp(ip),
    deviceType: detectDeviceType(userAgent),
  };
}
