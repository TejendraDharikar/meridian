-- Account settings (ADR 0017): changing the password ends other sessions with its own reason, and
-- changing the email is confirmed with a code of its own purpose. Adding enum values is additive,
-- so the API running before this deploy keeps working.
ALTER TYPE "RefreshTokenRevokedReason" ADD VALUE 'PASSWORD_CHANGE';
ALTER TYPE "VerificationCodePurpose" ADD VALUE 'EMAIL_CHANGE';
