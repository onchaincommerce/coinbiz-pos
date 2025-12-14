import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'orders.json');

export type OrderStatus = 'CREATED' | 'ACTIVE' | 'PAID' | 'FAILED' | 'EXPIRED';

export interface Order {
  id: string;
  amount: string;
  currency: string;
  network: string;
  description?: string;
  customerPhone?: string;
  customerEmail?: string;
  status: OrderStatus;
  createdAt: string;
  paymentLinkId?: string;
  paymentUrl?: string;
  expiresAt?: string;
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize DB file if it doesn't exist
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([]));
}

function readOrders(): Order[] {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading orders DB:', error);
    return [];
  }
}

function writeOrders(orders: Order[]) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2));
  } catch (error) {
    console.error('Error writing orders DB:', error);
  }
}

export const db = {
  saveOrder: (order: Order) => {
    const orders = readOrders();
    const index = orders.findIndex((o) => o.id === order.id);
    if (index !== -1) {
      orders[index] = order;
    } else {
      orders.push(order);
    }
    writeOrders(orders);
    return order;
  },

  getOrder: (id: string): Order | undefined => {
    const orders = readOrders();
    return orders.find((o) => o.id === id);
  },

  updateOrderStatus: (id: string, status: OrderStatus) => {
    const orders = readOrders();
    const index = orders.findIndex((o) => o.id === id);
    if (index !== -1) {
      orders[index].status = status;
      writeOrders(orders);
      return orders[index];
    }
    return null;
  },

  getRecentOrders: (limit = 50): Order[] => {
    const orders = readOrders();
    // Sort by createdAt desc
    return orders
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  },

  getOrdersByCustomerPhone: (phoneNumber: string): Order[] => {
    const orders = readOrders();
    return orders
      .filter(order => order.customerPhone === phoneNumber)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getOrdersByCustomerEmail: (email: string): Order[] => {
    const orders = readOrders();
    return orders
      .filter(order => order.customerEmail === email)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
};
