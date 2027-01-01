import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { AddTransactionForm } from '../(tabs)/addTransaction';

/**
 * Stack screen wrapper for adding a transaction directly from inside a shared group,
 * ensuring both the header back button and post-creation navigation return to the group screen.
 */
export default function SharedGroupAddTransactionScreen() {
  const { sharedGroupId } = useLocalSearchParams<{ sharedGroupId?: string }>();
  return <AddTransactionForm stackSharedGroupId={sharedGroupId} />;
}
