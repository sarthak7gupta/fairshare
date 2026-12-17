export const CATEGORY_LABELS: Record<string, string> = {
  groceries: "Groceries",
  food_dining: "Food & dining",
  transport: "Transport",
  rent_housing: "Rent & housing",
  utilities: "Utilities & bills",
  entertainment: "Entertainment",
  travel: "Travel",
  healthcare: "Healthcare",
  shopping: "Shopping",
  personal_care: "Personal care",
  education: "Education",
  subscriptions: "Subscriptions",
  fees_charges: "Fees & taxes",
  office_work: "Office & work",
  wedding_events: "Wedding & events",
  other: "Other",
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}));
