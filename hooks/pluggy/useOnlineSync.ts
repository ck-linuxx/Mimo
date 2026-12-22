import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { syncAllPluggyData } from 'services/pluggy/syncService';
import { registerPluggyBackgroundSync } from 'services/pluggy/backgroundTask';
import { configurePluggyNotifications } from 'services/pluggy/notifications';

/**
 * Automatically syncs when the device is connected to the internet:
 * - On app startup (if network is available)
 * - When connection transitions from offline -> online
 * - When the app returns to the foreground (active) and network is available
 * Respects the 15-minute minimum throttle in `syncAllPluggyData({ force: false })`.
 * Also redirects to `/pluggyInbox` when tapping the local notification.
 */
export function useOnlineSync(enabled = true): { isOnline: boolean } {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const wasOnlineRef = useRef<boolean | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    if (!enabled) return;

    configurePluggyNotifications();
    registerPluggyBackgroundSync().catch(() => {});

    const triggerSafeSync = () => {
      syncAllPluggyData({ force: false }).catch(() => {
      });
    };

    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      const prev = wasOnlineRef.current;
      wasOnlineRef.current = online;

      if (online && (prev === false || prev === null)) {
        triggerSafeSync();
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (prev !== 'active' && nextState === 'active' && wasOnlineRef.current !== false) {
        triggerSafeSync();
      }
    });

    const notifSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = response.notification.request.content.data?.route;
      if (typeof route === 'string' && route.length > 0) {
        router.push(route as '/pluggyInbox');
      }
    });

    return () => {
      unsubscribeNet();
      appStateSub.remove();
      notifSub.remove();
    };
  }, [enabled, router]);

  return { isOnline };
}
