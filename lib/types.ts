export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  phone?: string | null;
  department?: string | null;
  designation?: string | null;
  employeeCode?: string | null;
  image?: string | null;
}

export interface StoreOption {
  id: number;
  name: string;
  domain: string;
}

export interface OrderStats {
  totalOrders?: number;
  totalRevenue?: number;
  averageOrderValue?: number;
}

export interface OrderRow {
  id: number;
  number: string;
  customer: string;
  email?: string;
  phone?: string;
  status: string;
  total: number;
  items?: number;
  date?: string;
  dateLabel?: string;
  paymentMethod?: string;
  city?: string;
  assigneeName?: string | null;
  courierConsignmentId?: string | null;
  courierTrackingCode?: string | null;
}

export interface OrdersResponse {
  orders: OrderRow[];
  page: number;
  perPage: number;
  hasMore: boolean;
  totalPages: number;
  totalResults: number;
  stats?: OrderStats;
  currencySymbol?: string;
  warnings?: string[];
}

export interface OrderItem {
  id: number;
  name: string;
  sku?: string;
  size?: string;
  quantity: number;
  price: number;
  subtotal?: number;
  total?: number;
}

export interface OrderNote {
  id: number | string;
  note: string;
  dateLabel?: string;
  customerNote?: boolean;
}

export interface OrderDetail {
  id: number;
  number: string;
  status: string;
  total: number;
  codCap?: number;
  subtotal?: number;
  shippingTotal?: number;
  discountTotal?: number;
  refundedTotal?: number;
  paid?: boolean;
  currency?: string;
  currencySymbol?: string;
  dateLabel?: string;
  datePaidLabel?: string | null;
  dateCompletedLabel?: string | null;
  customerName: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  paymentMethod?: string;
  paymentMethodId?: string;
  transactionId?: string;
  customerNote?: string;
  productName?: string;
  invoice?: string;
  size?: string;
  items: OrderItem[];
  courier?: {
    consignmentId?: string | null;
    trackingCode?: string | null;
    status?: string | null;
  } | null;
  notes?: OrderNote[];
  steadfastBooking?: { booked?: boolean; consignmentId?: string; reason?: string };
}

export interface OrderAssignment {
  id: number;
  orderId: number;
  storeId?: number;
  assigneeId: string;
  assigneeName?: string | null;
  status: string;
  note?: string | null;
  createdBy?: string | null;
  doneAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  orderNumber?: string;
  customerName?: string;
  orderStatus?: string;
}

export interface OrderTimelineEntry {
  id: number;
  type?: string;
  actor?: string | null;
  message: string;
  createdAt: string;
}

export interface AssignableEmployee {
  id: string;
  name: string;
  permitted: boolean;
}

export interface DashboardMetric {
  label: string;
  value?: number | null;
  amount?: number | null;
  tone?: string;
  note?: string;
  subtitle?: string;
  percentage?: number | null;
}

export interface DashboardData {
  generatedAt?: string;
  currencySymbol?: string;
  orderOverview?: DashboardMetric[];
  financial?: DashboardMetric[];
  stockHealth?: { totalProducts?: number; lowStock?: number; outOfStock?: number };
  sales?: {
    daily?: Array<{ label: string; amount: number }>;
    weekly?: Array<{ label: string; amount: number }>;
    monthly?: Array<{ label: string; amount: number }>;
  };
  salesAvailable?: boolean;
  recentOrders?: Array<{
    id: number;
    number: string;
    customer: string;
    status: string;
    total: number;
    date?: string;
    dateLabel?: string;
  }>;
  topProducts?: Array<{ id: number; name: string; quantity: number; revenue: number }>;
  steadfastMetrics?: DashboardMetric[];
  steadfastBalance?: number | null;
  delivery?: DashboardMetric[];
  todayReminders?: Array<{
    id: number;
    type: string;
    referenceId?: string;
    dueAt?: string;
    status?: string;
    note?: string;
  }>;
  warnings?: string[];
}

export interface CourierBookingRow {
  consignmentId: string;
  trackingCode?: string | null;
  invoice: string;
  orderId?: number | null;
  recipientName: string;
  recipientPhone: string;
  recipientAddress?: string;
  codAmount: number;
  status: string;
  stateLabel?: string;
  createdAt?: string;
  productName?: string;
  size?: string;
  note?: string;
}

export interface CourierStateSummary {
  count: number;
  cod_amount?: number;
}

export interface CourierResponse {
  balance?: number | null;
  states?: Record<string, CourierStateSummary>;
  bookings: CourierBookingRow[];
  filter?: string;
  range?: string;
  page?: number;
  totalPages?: number;
  totalResults?: number;
  currencySymbol?: string;
  warnings?: string[];
}

export interface UnbookedOrder {
  id: number;
  number: string;
  customerName: string;
  phone?: string;
  address?: string;
  codAmount: number;
  dateCreated?: string;
}

export interface CourierTrackResponse {
  query?: string;
  mode?: string;
  deliveryStatus?: string;
  returnStatus?: string;
  consignmentId?: string;
  trackingCode?: string;
  invoice?: string;
  steps?: Array<{ text: string; createdAt?: string }>;
}

export interface ReturnRequestItem {
  id: number | string;
  consignmentId?: string;
  invoice?: string;
  trackingCode?: string;
  orderId?: number | null;
  reason?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ScanResult {
  scanId: number;
  consignmentId?: string;
  trackingCode?: string;
  invoice?: string;
  orderId?: number | null;
  scannedBy?: string;
  device?: string;
  scannedAt?: string;
  returnStatus?: string;
  parcelStatus?: string;
  items: Array<{ productId?: number | null; name: string; quantity: number }>;
}

export interface ScanHistoryRow {
  id: number;
  consignmentId?: string;
  trackingCode?: string;
  invoice?: string;
  orderId?: number | null;
  scannedBy?: string;
  device?: string;
  returnStatus?: string;
  parcelStatus?: string;
  scannedAt?: string;
  items?: Array<{ productId?: number | null; name: string; quantity: number }>;
}

export interface ScanHistoryResponse {
  rows: ScanHistoryRow[];
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  filters?: { q?: string; range?: string };
}

export interface NotificationRow {
  id: number;
  userId?: string;
  storeId?: number | null;
  type?: string;
  title: string;
  message?: string;
  link?: string | null;
  isRead: boolean;
  eventKey?: string;
  createdAt: string;
}

export interface NotificationListResponse {
  rows: NotificationRow[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export interface BackupSummary {
  id: number;
  fileName: string;
  trigger: string;
  status: string;
  size: number;
  recordCount: number;
  error?: string | null;
  createdAt: string;
  hasPayload: boolean;
}

export interface BackupSchedule {
  frequency: "off" | "daily" | "weekly";
  retention: number;
  time: string;
  timeZone: string;
  lastScheduledAt?: string | null;
}

export interface BackupListResponse {
  backups: BackupSummary[];
  schedule: BackupSchedule;
}

export interface BackupDownloadResponse {
  fileName: string;
  content: string;
  size: number;
}

export interface AttendanceRow {
  id: number;
  userId: string;
  dateKey: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status: string;
  note?: string | null;
  user?: { id: string; name: string; email?: string; department?: string | null } | null;
}

export interface AttendanceResponse {
  items: AttendanceRow[];
  dateKey: string;
  status?: string;
}

export interface EmployeeTask {
  id: number;
  userId: string;
  title: string;
  detail?: string | null;
  orderId?: number | null;
  status: string;
  dueAt?: string | null;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AccountsData {
  currencySymbol?: string;
  range?: { key: string; label: string; startDate: string; endDate: string };
  revenue: number;
  orders: number;
  averageOrderValue: number;
  productRevenue?: number;
  cogs?: number;
  costedRevenue?: number;
  grossProfit: number;
  expensesTotal: number;
  returnCharges?: number;
  payoutReceived?: number;
  receivable?: number;
  netProfit: number;
  coverage?: number;
  monthly?: Array<{
    key: string;
    label: string;
    orders: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  productRows?: Array<{
    productId: number | string;
    name: string;
    quantity: number;
    revenue: number;
    cost?: number | null;
    profit?: number | null;
    costKnown?: boolean;
  }>;
  balance?: number | null;
  codInTransit?: number;
  payouts?: Array<{
    id: number | string;
    amount: number;
    method?: string;
    parcels?: number | null;
    dateLabel?: string;
  }>;
  payoutsTotal?: number;
  page?: number;
  totalPages?: number;
  warnings?: string[];
  notes?: string[];
}

export interface PaymentParcel {
  consignmentId?: string;
  invoice?: string;
  trackingCode?: string;
  amount?: number;
  status?: string;
}

export interface PaymentDetail {
  id: number | string;
  amount: number;
  method?: string;
  status?: string;
  dateLabel?: string;
  parcels?: PaymentParcel[];
}

export interface ExpenseCategory {
  id: number;
  name: string;
  createdBy?: string | null;
  createdAt?: string;
}

export interface ExpenseItem {
  id: number;
  date: string;
  category: string;
  amount: number;
  paymentMethod?: string;
  referenceId?: string;
  note?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface ExpensesResponse {
  items: ExpenseItem[];
  totalAmount: number;
  dbConnected?: boolean;
}

export interface ReportsData {
  rangeKey?: string;
  rangeLabel?: string;
  fromDate?: string;
  toDate?: string;
  generatedAt?: string;
  currencySymbol?: string;
  totalSales: number;
  totalOrders: number;
  topProducts?: Array<{ name: string; quantity: number; revenue: number }>;
  topCustomers?: Array<{ name?: string; phone?: string; orders?: number; totalSpent?: number; revenue?: number }>;
  sales?: {
    daily?: Array<{ label: string; amount: number }>;
    weekly?: Array<{ label: string; amount: number }>;
    monthly?: Array<{ label: string; amount: number }>;
  };
  salesAvailable?: boolean;
  salesNote?: string;
  delivery?: Array<{ label: string; value?: number; count?: number; percentage?: number | null }>;
  deliveryNote?: string;
  courierStats?: {
    total?: number;
    delivered?: number;
    partial?: number;
    cancelled?: number;
    pending?: number;
    successRate?: number;
    cancelRate?: number;
    returnRequestsCount?: number;
  };
  operationStats?: {
    exchangeCount?: number;
    rescheduleCount?: number;
    receivedCount?: number;
    returnChargeTotal?: number;
    barcodeReturnRatio?: number;
  };
  employeePerformance?: Array<{ name: string; assigned: number; completed: number }>;
  warnings?: string[];
}

export interface CustomerListItem {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  ordersCount: number;
  cancelledCount: number;
  totalSpent: number;
  lastOrderDate?: string;
  lastOrderId?: number | null;
  assigneeName?: string | null;
}

export interface CustomersResponse {
  customers: CustomerListItem[];
  filters?: { q?: string; filter?: string; sort?: string; page?: number };
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  stats?: {
    totalCustomers: number;
    repeatCustomers: number;
    totalOrders: number;
    customersWithCancellations: number;
  };
  currencySymbol?: string;
  warnings?: string[];
}

export interface CustomerNote {
  id: number;
  customerKey?: string;
  note: string;
  createdBy?: string | null;
  phone?: string | null;
  createdAt: string;
}

export interface CustomerOrderSummary {
  id: number;
  number: string;
  status: string;
  dateCreated?: string;
  total: number;
  itemsCount?: number;
  paymentMethod?: string;
}

export interface CustomerDetailData {
  customer: CustomerListItem;
  orders: CustomerOrderSummary[];
  cancelledOrders?: CustomerOrderSummary[];
  fraudScore?: {
    deliveryRatio: number | null;
    cancellationRatio: number | null;
    totalReports?: number;
    volumeBand?: string | null;
  } | null;
  currencySymbol?: string;
  insights?: {
    assignedEmployee?: { id: string; name: string } | null;
    averageOrderValue?: number;
    firstOrderDate?: string;
    lastOrderDate?: string;
    daysSinceLastOrder?: number | null;
    repeat?: boolean;
    refundedTotal?: number;
    codCount?: number;
    prepaidCount?: number;
    preferredPaymentMethod?: string;
    topProducts?: Array<{ name: string; quantity: number; revenue: number }>;
  };
}

export interface ProductListItem {
  id: number;
  name: string;
  sku?: string;
  type?: string;
  status?: string;
  price?: number;
  stockQuantity?: number;
  stockStatus?: string;
  lowStockAmount?: number | null;
  variationCount?: number;
  attributes?: string[];
  image?: string | null;
  dateCreated?: string;
}

export interface ProductsResponse {
  products: ProductListItem[];
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  stats?: { total: number; inStock: number; outOfStock: number; variable: number };
  currencySymbol?: string;
  warnings?: string[];
}

export interface ProductVariation {
  id: number;
  sku?: string;
  price?: number;
  regularPrice?: number;
  stockQuantity?: number;
  stockStatus?: string;
  attributes?: Array<{ name: string; value: string }>;
  image?: string | null;
}

export interface ProductDetailData extends ProductListItem {
  description?: string;
  shortDescription?: string;
  images?: string[];
  regularPrice?: number;
  salePrice?: number;
  categories?: string[];
  attributeOptions?: Array<{ name: string; options: string[] }>;
  variations?: ProductVariation[];
}

export interface ProductCategory {
  id: number;
  name: string;
  slug?: string;
  parent?: number;
  description?: string;
  count?: number;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  phone?: string | null;
  department?: string | null;
  designation?: string | null;
  employeeCode?: string | null;
  createdAt?: string;
  lastLoginAt?: string | null;
  orderAssignments?: number;
  customerAssignments?: number;
}

export interface UsersResponse {
  users: UserRow[];
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
  stats?: {
    total: number;
    admins: number;
    employees: number;
    users: number;
    active: number;
    suspended: number;
  };
}

export interface OrderAssignmentRow {
  id: number;
  orderId: number;
  orderNumber?: string;
  customerName?: string;
  assigneeId: string;
  assigneeName?: string | null;
  status: string;
  note?: string | null;
  createdBy?: string | null;
  doneAt?: string | null;
  createdAt?: string;
}

export interface CustomerAssignmentRow {
  id: number;
  customerKey: string;
  customerName?: string | null;
  assigneeId: string;
  assigneeName?: string | null;
  status: string;
  note?: string | null;
  doneAt?: string | null;
  createdAt?: string;
}

export interface AssignmentPage {
  rows: Array<OrderAssignmentRow | CustomerAssignmentRow>;
  page: number;
  totalPages: number;
  totalResults: number;
  stats?: { total: number; done: number; pending: number };
}

export interface ReminderItem {
  id: number;
  type: string;
  referenceId?: string | null;
  dueAt: string;
  status: string;
  note?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PoliceStation {
  id: number;
  name: string;
  district: string;
  searchTags?: string;
}

export interface PickupResult {
  status?: string;
  message?: string;
  pickupId?: number;
  createdAt?: string;
  estimQty?: number;
  note?: string;
}

export interface SettingsData {
  settings: Record<string, string>;
  dbConnected?: boolean;
}

export interface ActivityItem {
  id: number;
  storeId?: number | null;
  actor?: string;
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  meta?: unknown;
  createdAt: string;
}

export interface ActivityResponse {
  items: ActivityItem[];
  page: number;
  perPage: number;
  totalPages: number;
  totalResults: number;
}

export interface StoreIntegrationView {
  id: number;
  name: string;
  domain?: string;
  currency?: string;
  currencySymbol?: string;
  timeZone?: string;
  isActive: boolean;
  woocommerce?: {
    domain?: string;
    consumerKey?: string;
    hasConsumerSecret?: boolean;
    consumerSecretMasked?: string;
    hasWebhookSecret?: boolean;
    webhookSecretMasked?: string;
    wordpressUsername?: string;
    hasWordpressPassword?: boolean;
    wordpressPasswordMasked?: string;
    status?: string;
    lastError?: string | null;
    lastCheckedAt?: string | null;
  };
  steadfast?: {
    name?: string;
    apiKey?: string;
    hasSecretKey?: boolean;
    secretKeyMasked?: string;
    hasWebhookToken?: boolean;
    webhookTokenMasked?: string;
    baseUrl?: string;
    autoBook?: boolean;
    pickupAddressId?: number | null;
    status?: string;
    lastError?: string | null;
    lastCheckedAt?: string | null;
  };
}

export interface StoresResponse {
  stores: StoreIntegrationView[];
  activeStoreId?: number | null;
}

export interface PermissionDefinition {
  key: string;
  label: string;
  description?: string;
}

export interface PermissionUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastLoginAt?: string | null;
  values: Record<string, boolean>;
  storeIds: number[];
}

export interface PermissionsAdminResponse {
  permissions: PermissionDefinition[];
  stores: Array<{ id: number; name: string }>;
  users: PermissionUserRow[];
}
