export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
  image: string | null;
}

export interface Spec {
  key: string;
  value: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: { id: number; name: string; slug: string };
  priceCents: number;
  stock: number;
  image: string;
  specs: Spec[];
  featured: boolean;
  active: boolean;
  rating: { average: number; count: number };
  createdAt: string;
}

export interface Review {
  id: number;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  edited: boolean;
  userName: string;
  verified: boolean;
  mine: boolean;
}

export interface ProductDetail {
  product: Product;
  reviews: Review[];
}

export interface ProductsResponse {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  sort?: string;
}

export interface CartItem {
  productId: number;
  quantity: number;
  lineTotalCents: number;
  product: Product;
}

export interface Cart {
  items: CartItem[];
  count: number;
  subtotalCents: number;
}

export interface Totals {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  couponCode: string | null;
  percentOff: number;
  freeShippingThresholdCents: number;
  shippingFlatCents: number;
  taxRate: number;
}

export interface CouponInfo {
  code: string;
  percentOff: number;
  minSubtotalCents: number;
}

export interface PreviewResponse {
  totals: Totals;
  coupon: CouponInfo | null;
  couponError: string | null;
  cart: { count: number; subtotalCents: number };
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  productId: number | null;
  name: string;
  slug: string | null;
  image: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface Order {
  id: number;
  number: string;
  status: OrderStatus;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  couponCode: string | null;
  shippingAddress: ShippingAddress;
  customerEmail: string;
  customerName: string;
  userId: number;
  createdAt: string;
  paidAt: string | null;
  paymentIntentId: string | null;
  items: OrderItem[];
}

export interface CheckoutSessionResponse {
  url: string;
  orderId: number;
  mode: 'stripe' | 'mock';
}

export interface PasswordPolicyResult {
  valid: boolean;
  score: number;
  failed: { id: string; label: string }[];
}

export interface AdminLowStockProduct {
  id: number;
  name: string;
  slug: string;
  image: string;
  stock: number;
  priceCents: number;
  active: boolean;
}

export interface AdminStats {
  revenueCents: number;
  discountCents: number;
  paidOrders: number;
  totalOrders: number;
  customers: number;
  activeProducts: number;
  lowStock: AdminLowStockProduct[];
  recentOrders: Order[];
  topProducts: { name: string; image: string | null; units: number; revenueCents: number }[];
}

export interface AdminOrdersResponse {
  orders: Order[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminOrderDetail {
  order: Order;
  allowedTransitions: OrderStatus[];
}

export type ToastKind = 'success' | 'error' | 'info';
