import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { syncAllPluggyData } from './syncService';

export const PLUGGY_BACKGROUND_SYNC_TASK = 'PLUGGY_BACKGROUND_SYNC_TASK';

if (!TaskManager.isTaskDefined(PLUGGY_BACKGROUND_SYNC_TASK)) {
  TaskManager.defineTask(PLUGGY_BACKGROUND_SYNC_TASK, async () => {
    try {
      await syncAllPluggyData({ force: false });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Registers (or updates) the periodic background task (~60 min).
 * Opportunistic: the OS decides the actual execution window.
 */
export async function registerPluggyBackgroundSync(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(PLUGGY_BACKGROUND_SYNC_TASK);
    if (!isRegistered) {
      await BackgroundTask.registerTaskAsync(PLUGGY_BACKGROUND_SYNC_TASK, {
        minimumInterval: 60,
      });
    }
  } catch {
  }
}

export async function unregisterPluggyBackgroundSync(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(PLUGGY_BACKGROUND_SYNC_TASK);
    if (isRegistered) {
      await BackgroundTask.unregisterTaskAsync(PLUGGY_BACKGROUND_SYNC_TASK);
    }
  } catch {
  }
}
