import { gql } from '@apollo/client';

export const GETEXPENSECATEGORIES = gql`
  query GETEXPENSECATEGORY {
    getExpenseCategories {
      id
      name
      color
      icon
    }
  }
`;

export const GET_EXPENSE_CATEGORIES_BY_USAGE = gql`
  query GetExpenseCategoriesByUsage {
    getExpenseCategories(orderByUsage: true) {
      id
      name
      color
      icon
    }
  }
`;
