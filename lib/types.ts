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
