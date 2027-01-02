export interface NativeAppInfo {
  versionCode: number;
  versionName: string;
  packageName: string;
}

export interface SuperMindNativeBridge {
  getAppVersion: () => string; // JSON string matching NativeAppInfo
  hasNotificationPermission: () => boolean;
  requestNotificationPermission: () => void;
  showUpdateNotification: (title: string, body: string, versionCode: number) => void;
  showStatusNotification: (title: string, body: string) => void;
  downloadAndInstallApk: (url: string, expectedSha256: string, versionName: string) => void;
  isNotificationsEnabled: () => boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
}

declare global {
  interface Window {
    __supermindUpdateSW?: (reloadPage?: boolean) => Promise<void>;
    SuperMindNative?: SuperMindNativeBridge;
  }
}

export function getInstalledNativeInfo(): NativeAppInfo | null {
  try {
    const raw = window.SuperMindNative?.getAppVersion?.();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NativeAppInfo>;
    if (typeof parsed.versionCode === 'number' && typeof parsed.versionName === 'string') {
      return {
        versionCode: parsed.versionCode,
        versionName: parsed.versionName,
        packageName: parsed.packageName || 'com.supermind.fatmaeldeep',
      };
    }
  } catch {
    // Fallback to web mode
  }
  return null;
}
