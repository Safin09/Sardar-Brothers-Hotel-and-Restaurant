export type FoodItemStatus = "AVAILABLE" | "UNAVAILABLE";

export type ExpenseCategory =
  | "EMPLOYEE_SALARIES"
  | "ELECTRICITY_BILLS"
  | "GAS_BILLS"
  | "RENT"
  | "TRANSPORTATION"
  | "PACKAGING"
  | "OTHER_EXPENSES";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "EMPLOYEE_SALARIES",
  "ELECTRICITY_BILLS",
  "GAS_BILLS",
  "RENT",
  "TRANSPORTATION",
  "PACKAGING",
  "OTHER_EXPENSES",
];

export type DateFormatOption = "DD/MM/YYYY" | "YYYY-MM-DD" | "MMM DD, YYYY";
export type ThemeOption = "light" | "dark" | "system";
export type LanguageOption = "en" | "bn";

export type DashboardPreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_7_days"
  | "this_month"
  | "last_month"
  | "this_year"
  | "custom";

export interface FoodItemDTO {
  id: number;
  name: string;
  category: string;
  productionCost: number;
  sellingPrice: number;
  expectedProfitPerUnit: number;
  status: FoodItemStatus;
  description: string | null;
  imageUrl: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EntryComputedMetrics {
  totalProductionCost: number;
  totalRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  unsoldQuantity: number;
  overSoldQuantity: number;
  remainingUnsoldQuantity: number;
  wastageCost: number;
  remainingUnsoldValue: number;
  unsoldInventoryValue: number;
}

export interface DailyEntryDTO extends EntryComputedMetrics {
  id: number;
  date: string;
  foodItemId: number | null;
  itemNameSnapshot: string;
  categorySnapshot: string;
  unitProductionCost: number;
  unitSellingPrice: number;
  producedQuantity: number;
  soldQuantity: number;
  discardedQuantity: number;
  allowOversellOverride: boolean;
  batchLabel: string | null;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseDTO {
  id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FinancialTotals {
  totalProducedQuantity: number;
  totalSoldQuantity: number;
  totalUnsoldQuantity: number;
  totalDiscardedQuantity: number;
  totalRemainingUnsoldQuantity: number;
  totalProductionCost: number;
  totalRevenue: number;
  totalCostOfSoldItems: number;
  grossProfit: number;
  additionalExpenses: number;
  netProfit: number;
  totalWastageCost: number;
  totalRemainingUnsoldValue: number;
  totalUnsoldInventoryValue: number;
  entryCount: number;
  expenseCount: number;
}

export interface ItemBreakdownRow {
  key: string;
  foodItemId: number | null;
  itemName: string;
  category: string;
  totalProduced: number;
  totalSold: number;
  totalUnsold: number;
  totalDiscarded: number;
  totalRemainingUnsold: number;
  totalRevenue: number;
  totalProductionCost: number;
  totalCostOfSoldItems: number;
  grossProfit: number;
  wastageCost: number;
  avgUnitSellingPrice: number;
  avgUnitProductionCost: number;
}

export interface DashboardSummaryResponse {
  preset: DashboardPreset;
  range: {
    from: string;
    to: string;
    today: string;
    month: number;
    year: number;
  };
  periodTotals: FinancialTotals;
  todayTotals: FinancialTotals;
  monthlyTotals: FinancialTotals;
  yearlyTotals: FinancialTotals;
  dailyTrend: Array<{
    date: string;
    revenue: number;
    productionCost: number;
    costOfSoldItems: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    soldQuantity: number;
    producedQuantity: number;
  }>;
  monthlyComparison: Array<{
    month: number;
    revenue: number;
    productionCost: number;
    costOfSoldItems: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
  }>;
  bestSellingItems: ItemBreakdownRow[];
}

export interface PeriodReportResponse {
  preset: DashboardPreset;
  from: string;
  to: string;
  totals: FinancialTotals;
  itemBreakdown: ItemBreakdownRow[];
  expenseBreakdown: Array<{
    category: ExpenseCategory;
    amount: number;
    count: number;
  }>;
  dailySeries: Array<{
    date: string;
    revenue: number;
    productionCost: number;
    costOfSoldItems: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    soldQuantity: number;
  }>;
}

export interface MonthlyReportResponse {
  year: number;
  month: number;
  from: string;
  to: string;
  totals: FinancialTotals;
  itemBreakdown: ItemBreakdownRow[];
  expenseBreakdown: Array<{
    category: ExpenseCategory;
    amount: number;
    count: number;
  }>;
  dailySeries: Array<{
    date: string;
    revenue: number;
    productionCost: number;
    costOfSoldItems: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    soldQuantity: number;
  }>;
}

export interface YearlyReportResponse {
  year: number;
  totals: FinancialTotals;
  months: Array<{
    month: number;
    totalProducedQuantity: number;
    totalSoldQuantity: number;
    totalUnsoldQuantity: number;
    totalDiscardedQuantity: number;
    revenue: number;
    productionCost: number;
    costOfSoldItems: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
  }>;
  itemBreakdown: ItemBreakdownRow[];
  expenseBreakdown: Array<{
    category: ExpenseCategory;
    amount: number;
    count: number;
  }>;
}

export interface RestaurantMenuDTO {
  id: number;
  title: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
  notes: string | null;
  isActive: boolean;
  uploadedAt: string;
  updatedAt: string;
}

export interface AppSettingsDTO {
  id: number;
  restaurantName: string;
  logoUrl: string | null;
  address: string;
  contactNumber: string;
  currencyCode: string;
  currencySymbol: string;
  dateFormat: DateFormatOption;
  theme: ThemeOption;
  language: LanguageOption;
  updatedAt: string;
  hasDemoData?: boolean;
  demoCounts?: {
    foodItems: number;
    dailyEntries: number;
    expenses: number;
  };
}
