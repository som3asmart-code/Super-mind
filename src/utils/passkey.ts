import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { AuthSessionUser, PasskeyCredentialMeta } from '../types/exams';
import { api, setAuthToken } from './api';

export function isFingerprintSupported(): boolean {
  try {
    return typeof window !== 'undefined' && browserSupportsWebAuthn();
  } catch {
    return false;
  }
}

export function formatPasskeyError(err: unknown): string {
  if (err && typeof err === 'object') {
    const name = 'name' in err ? String((err as { name?: unknown }).name) : '';
    const msg = 'message' in err ? String((err as { message?: unknown }).message) : '';
    if (name === 'NotAllowedError') {
      return 'تم إلغاء عملية البصمة أو أن المتصفح يمنعها داخل الإطار. جرّب فتح الرابط مباشرة في متصفح الجهاز.';
    }
    if (name === 'SecurityError') {
      return 'البصمة تحتاج فتح الصفحة مباشرة عبر رابط آمن (HTTPS) في متصفح الهاتف أو الكمبيوتر.';
    }
    if (name === 'InvalidStateError') {
      return 'البصمة مسجلة بالفعل على هذا الجهاز.';
    }
    if (name === 'NotSupportedError') {
      return 'هذا الجهاز أو المتصفح لا يدعم تسجيل الدخول بالبصمة.';
    }
    if (msg) return msg;
  }
  return 'تعذر إتمام عملية البصمة. حاول مرة أخرى أو استخدم كلمة المرور.';
}

export async function registerDevicePasskey(label?: string): Promise<PasskeyCredentialMeta> {
  if (!isFingerprintSupported()) {
    throw new Error('هذا الجهاز أو المتصفح لا يدعم تسجيل الدخول بالبصمة.');
  }
  const { options, challengeKey } = await api.webauthnRegisterOptions();
  const attestation = await startRegistration({
    optionsJSON: options as Parameters<typeof startRegistration>[0]['optionsJSON'],
  });
  const res = await api.webauthnRegisterVerify({
    challengeKey,
    response: attestation,
    label: label?.trim() || 'بصمة الجهاز',
  });
  return res.credential;
}

export async function loginWithPasskey(
  role: 'owner' | 'student',
  username?: string
): Promise<AuthSessionUser> {
  if (!isFingerprintSupported()) {
    throw new Error('هذا الجهاز أو المتصفح لا يدعم تسجيل الدخول بالبصمة.');
  }
  const { options, challengeKey } = await api.webauthnLoginOptions({
    role,
    ...(role === 'student' && username?.trim() ? { username: username.trim() } : {}),
  });
  const assertion = await startAuthentication({
    optionsJSON: options as Parameters<typeof startAuthentication>[0]['optionsJSON'],
  });
  const res = await api.webauthnLoginVerify({
    challengeKey,
    response: assertion,
  });
  setAuthToken(res.token);
  return res.user;
}
