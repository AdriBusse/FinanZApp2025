import { gql } from '@apollo/client';

export const GET_EXPENSE_TRANSACTION_TITLE_SUGGESTIONS = gql`
  query GetExpenseTransactionTitleSuggestions($prefix: String!) {
    getExpenseTransactionTitleSuggestions(prefix: $prefix)
  }
`;
