import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { WebView } from 'react-native-webview';
import floatingInSpaceImg from '../../assets/floating-in-space.png';
import { ActionButton } from 'components/ActionButton';
import { AppButton } from 'components/AppButton';
import { AppImage } from 'components/AppImage';
import { buildInvestidor10Url, type InvestmentClass } from 'utils/investments/investments';

interface InvestmentInvestidor10CardProps {
  cls: InvestmentClass;
  ticker: string | null;
}

export function InvestmentInvestidor10Card({ cls, ticker }: InvestmentInvestidor10CardProps) {
  const url = useMemo(() => buildInvestidor10Url(cls, ticker), [cls, ticker]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (!url) {
    return null;
  }

  const handleOpenExternal = () => {
    void Linking.openURL(url);
  };

  const renderEmbed = () => {
    if (Platform.OS === 'web') {
      return (
        <iframe
          src={url}
          title={`Investidor10 - ${ticker ?? 'Ativo'}`}
          style={{ width: '100%', height: '100%', border: 0 }}
          onLoad={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setHasError(true);
          }}
        />
      );
    }

    return (
      <WebView
        source={{ uri: url }}
        nestedScrollEnabled
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setHasError(true);
        }}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode >= 400) {
            setLoading(false);
            setHasError(true);
          }
        }}
        style={{ flex: 1 }}
      />
    );
  };

  const renderBody = () => {
    if (hasError) {
      return (
        <View className="items-center justify-center gap-3 py-4">
          <AppImage source={floatingInSpaceImg} />
          <Text className="text-center text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            Não foi possível carregar a página do Investidor10.
          </Text>
          <AppButton pill label="Abrir no navegador" onPress={handleOpenExternal} />
        </View>
      );
    }

    return (
      <View className="relative h-[560px] w-full overflow-hidden rounded-xl border border-light-border-color dark:border-dark-border-color">
        {renderEmbed()}

        {loading && (
          <View className="pointer-events-none absolute inset-0 items-center justify-center bg-light-card-background/80 dark:bg-dark-card-background/80">
            <ActivityIndicator />
          </View>
        )}
      </View>
    );
  };

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
          Dados do {ticker?.trim()?.toUpperCase()}
        </Text>

        <ActionButton
          icon="external-link"
          onPress={handleOpenExternal}
          accessibilityLabel="Abrir no Investidor10"
        />
      </View>

      {renderBody()}
    </View>
  );
}
