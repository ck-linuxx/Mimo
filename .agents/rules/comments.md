# Regra: Apenas comentários de documentação (`/** ... */`)

## Obrigatório

Adicione **somente** comentários de documentação JSDoc (`/** ... */`), escritos em **inglês** (ex.: documentando funções públicas, hooks, tipos, props ou parâmetros).

```ts
/** Applies the mask when "hide values" is enabled. */
export function mask(text: string, hidden: boolean): string {
  return hidden ? HIDDEN_MASK : text;
}
```

---

## Proibido

Qualquer outro tipo de comentário **não deve** ser adicionado ao código:

- Comentários de linha (`// ...`)
- Comentários de bloco não-doc (`/* ... */`)
- Comentários JSX (`{/* ... */}`)

```ts
// ❌ Nunca adicione comentários inline ou de bloco no código
const total = items.reduce((acc, item) => acc + item.amount, 0);

/* ❌ Nunca adicione comentários de bloco comuns */
```

```tsx
{/* ❌ Nunca adicione comentários em JSX */}
<View />
```

---

## Única exceção

Diretivas de compilador/linter (`// @ts-ignore`, `// @ts-expect-error`, `// eslint-disable-next-line ...`, `// eslint-disable-line ...`) são permitidas apenas quando estritamente necessárias.
