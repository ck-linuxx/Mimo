# components/calendar/

Calendário de transações como eventos (tela `app/(stack)/transactionsCalendar.tsx`, acessada pelo card na Settings).

| Arquivo | Responsabilidade |
|---|---|
| `MonthCalendar.tsx` | Header com navegação de mês, grid 7 colunas. Barra amarela nos dias com transação; outline no bloco do dia selecionado (inicia em hoje); número de hoje com contorno circular; domingos em vermelho (`expenseColor`). |
| `DayEvents.tsx` | Eventos do dia selecionado: total gasto (despesas, sem canceladas) + `TransactionItem`s. |

Lógica pura em `utils/calendar.ts`; dados via `hooks/transactions/useCalendarTransactions.ts` (por `transactions.date`, mês corrente).
Chaves de dia `YYYY-MM-DD` em fuso local.

| `TopSpendingDays.tsx` | Os 3 dias do mês com maior gasto (despesas). Tocar seleciona o dia no calendário. Em tela grande ocupa a largura inteira acima do calendário e das transações. |
