export interface IGetExpenseCategories {
  getExpenseCategories: Category[];
}
interface Category {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
}
