# Regra: Cards sem subtítulos por padrão

## Obrigatório

Cards das telas **não devem** conter subtítulos descritivos abaixo do título por padrão. Mantenha os cards limpos, exibindo apenas título, ícone, badges/status e ações necessárias.

---

## Proibido

```tsx
// ❌ Não adicione prop subtitle ou texto descritivo abaixo do título do card
<View className="gap-1">
  <Text className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">
    Integrações
  </Text>
  <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
    Pluggy (Open Finance) e brapi (mercado)
  </Text>
</View>
```

```tsx
// ✅ Correto — apenas título e elementos essenciais
<Text className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">
  Integrações
</Text>
```

---

## Exceções

Somente quando o texto secundário for **dado/métrica** essencial de identificação (ex.: competência da fatura no acordeão ou quantidade/classe de um ativo) ou exigido explicitamente pelo usuário.
