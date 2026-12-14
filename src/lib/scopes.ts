/**
 * Plain-language descriptions for OnePass OAuth scopes.
 * Keys mirror the scopes OnePass core supports (OAuthController::$supportedScopes).
 * Unknown scopes are shown raw in a monospace pill — never hidden.
 */

export interface ScopeInfo {
  label: string;
  description: string;
  /** True when the scope grants sensitive data or actions. */
  sensitive?: boolean;
}

export const SCOPE_INFO: Record<string, ScopeInfo> = {
  openid: {
    label: "Sign-in identity",
    description: "Confirms who you are using OnePass sign-in.",
  },
  profile: {
    label: "Basic profile",
    description: "Your name and basic profile details.",
  },
  "profile:name": {
    label: "Name",
    description: "Your full name.",
  },
  "profile:photo": {
    label: "Profile photo",
    description: "Your profile picture.",
  },
  picture: {
    label: "Profile photo",
    description: "Your profile picture.",
  },
  avatar: {
    label: "Profile photo",
    description: "Your profile picture.",
  },
  email: {
    label: "Email address",
    description: "Your institutional email address.",
    sensitive: true,
  },
  student_id: {
    label: "Student number",
    description: "Your student ID number.",
    sensitive: true,
  },
  "student:id": {
    label: "Student number",
    description: "Your student ID number.",
    sensitive: true,
  },
  qr: {
    label: "Digital ID QR",
    description: "Verification data from your digital ID QR code for check-ins.",
  },
  contact: {
    label: "Contact details",
    description: "Your phone screenshots and contact information on file.",
    sensitive: true,
  },
  membership: {
    label: "Membership status",
    description: "Whether your ICS membership is active this semester.",
  },
  verification: {
    label: "Membership verification",
    description: "Verified membership status only — no personal details.",
  },
  anonymous: {
    label: "Anonymous participation",
    description: "Participates without revealing your name. OnePass links it privately for moderation.",
  },
  "notification.send": {
    label: "Send you notifications",
    description: "This app can send notifications to you through OnePass.",
  },
  "admin.notification.send": {
    label: "Send admin notifications",
    description: "Administrative notifications for ICS officers.",
    sensitive: true,
  },
  "operator.access": {
    label: "Tool operator access",
    description: "Lets designated operators run check-in and scanning tools for this app.",
    sensitive: true,
  },
  "admin.identity.read": {
    label: "Read member identity (admin)",
    description: "Administrator-only identity lookup for governance.",
    sensitive: true,
  },
  "account.delete.request": {
    label: "Request account deletion",
    description: "Ask OnePass to schedule deletion of your account when you delete it in this app.",
    sensitive: true,
  },
  "consent.revoke.self": {
    label: "Revoke its own access",
    description: "Lets this app revoke your connection when you delete your data there.",
  },
};

export function scopeInfo(scope: string): ScopeInfo {
  return (
    SCOPE_INFO[scope] ?? {
      label: scope,
      description: "Access declared by this application in OnePass.",
    }
  );
}

/** Scopes an app needs for the connect flow: declared scopes, with openid always present. */
export function connectScopes(declared: string[]): string[] {
  const unique = Array.from(new Set(declared.filter(Boolean)));
  if (!unique.includes("openid")) unique.unshift("openid");
  return unique;
}
