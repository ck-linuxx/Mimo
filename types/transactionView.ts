import type {
  Transaction,
  Category,
  TransactionGroup,
  SharedGroup,
  SharedGroupMember,
} from 'db/schema';

export interface TransactionWithCategory extends Transaction {
  category: Category | null;
  group: TransactionGroup | null;
  sharedGroup?: SharedGroup | null;
  sharedMember?: SharedGroupMember | null;
}
