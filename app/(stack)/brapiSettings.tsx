import React, { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { useBrapiToken } from 'hooks/brapi/useBrapiToken';
import { BrapiError } from 'services/brapi/types';
import { HeaderIconButton } from 'components/HeaderIconButton';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { CustomAlert } from 'components/CustomAlert';
import { AppButton } from 'components/AppButton';
import { MaterialSymbol } from 'components/MaterialSymbol';
import { TextInput } from 'components/TextInput';

const BRAPI_DASHBOARD_URL = 'https://brapi.dev/dashboard';

export default function BrapiSettingsScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet } = useBreakpoint();
  const router = useRouter();

  const {
    alertConfig,
    visible: alertVisible,
    hideAlert,
    showDestructive,
    showError,
    showSuccess,
  } = useCustomAlert();
  const { loading, configured, token, setToken, saveAndTest, remove } = useBrapiToken();

  const [saving, setSaving] = useState(false);

  const {
    animStyle: linkAnimStyle,
    onPressIn: handleLinkPressIn,
    onPressOut: handleLinkPressOut,
  } = usePressAnimation({
    scaleTo: PRESS_PRESETS.link.scale,
    opacityTo: PRESS_PRESETS.link.opacity,
  });

  const handleSaveAndTest = useCallback(async () => {
    if (!token.trim() || saving) return;
    setSaving(true);
    try {
      await saveAndTest();
      showSuccess('brapi conectada!', 'Token validado e salvo com segurança neste dispositivo.');
    } catch (e) {
      const msg =
        e instanceof BrapiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Não foi possível validar o token.';
      showError('Falha ao conectar com a brapi', msg);
    } finally {
      setSaving(false);
    }
  }, [saveAndTest, saving, showError, showSuccess, token]);

  const handleRemove = useCallback(() => {
    showDestructive(
      'Remover token da brapi?',
      'O token será apagado deste dispositivo. As telas de detalhe e relatórios ficarão sem dados de mercado até um novo token ser configurado.',
      async () => {
        await remove();
        showSuccess('Token removido', 'Integração com a brapi desconectada.');
      },
      undefined,
      'Remover'
    );
  }, [remove, showDestructive, showSuccess]);

  const handleOpenDashboard = useCallback(() => {
    void Linking.openURL(BRAPI_DASHBOARD_URL);
  }, []);

  return (
    <ScreenWrapper maxWidth={448}>
      <View className="flex-row items-center gap-3 border-b border-light-border-color px-4 py-3 dark:border-dark-border-color">
        <HeaderIconButton
          icon="arrow_back"
          onPress={() => router.back()}
          accessibilityLabel="Voltar"
          color={colors.textPrimary}
        />
        <View className="flex-1 gap-1">
          <Text
            className={`${isTablet ? 'text-title-lg' : 'text-title-md'} font-semibold text-light-text-primary dark:text-dark-text-primary`}>
            brapi
          </Text>
          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            Cotações, histórico de 3 meses e proventos
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 24,
        }}
        keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-center gap-3">
            <View
              className={
                configured
                  ? 'h-2.5 w-2.5 rounded-full bg-light-income-color dark:bg-dark-income-color'
                  : 'h-2.5 w-2.5 rounded-full bg-light-disabled dark:bg-dark-disabled'
              }
            />
            <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
              {loading ? 'Verificando...' : configured ? 'Token configurado' : 'Não configurado'}
            </Text>
          </View>
          <MaterialSymbol name="shield" size={18} color={colors.textSecondary} />
        </View>

        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="gap-1.5">
            <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
              Token da API (BRAPI_TOKEN)
            </Text>
            <TextInput
              placeholder={
                configured ? 'Digite um novo token para substituir' : 'Cole seu token da brapi'
              }
              value={token}
              onChangeText={setToken}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            O token é salvo apenas no armazenamento seguro do dispositivo (SecureStore) e nunca é
            incluído em backups.
          </Text>

          <AppButton
            pill
            label="Salvar e testar"
            loadingLabel="Validando..."
            onPress={() => void handleSaveAndTest()}
            disabled={!token.trim() || saving}
            loading={saving}
          />

          {configured && (
            <AppButton
              pill
              label="Remover token"
              variant="danger"
              onPress={handleRemove}
              disabled={saving}
            />
          )}
        </View>

        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-center gap-2">
            <MaterialSymbol name="info" size={18} color={colors.primaryGold} />
            <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
              Sobre os limites da brapi
            </Text>
          </View>

          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            • Plano Gratuito: 1.000 requisições/mês, 1 ativo por chamada e histórico de até 3 meses.
            {'\n'}• Proventos de FIIs e fundos podem exigir o plano Pro.
            {'\n'}• O app mantém cache local (15 min para cotações e 24 h para histórico/proventos)
            para economizar sua cota.
          </Text>

          <Animated.View style={linkAnimStyle}>
            <Pressable
              onPress={handleOpenDashboard}
              onPressIn={handleLinkPressIn}
              onPressOut={handleLinkPressOut}
              accessibilityRole="link"
              className="flex-row items-center gap-1.5 self-start pt-1">
              <Text className="text-body-sm font-semibold text-light-primary-gold dark:text-dark-primary-gold">
                Obter chave em brapi.dev/dashboard
              </Text>
              <MaterialSymbol name="open_in_new" size={16} color={colors.primaryGold} />
            </Pressable>
          </Animated.View>
        </View>
      </ScrollView>

      {alertConfig && (
        <CustomAlert
          visible={alertVisible}
          type={alertConfig.type}
          title={alertConfig.title}
          message={alertConfig.message}
          buttons={alertConfig.buttons}
          onClose={hideAlert}
          autoClose={alertConfig.autoClose}
        />
      )}
    </ScreenWrapper>
  );
}
