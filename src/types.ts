export interface Product {
  id: number;
  name: string;
  nameEn?: string;
  priceUsd: number;
  duration?: string;
  image: string;
  category: 'rent' | 'credit' | 'server';
  minQty?: number;
  maxQty?: number;
  sizeOptions?: string[];
  sizePrices?: { [key: string]: number };
  tooltip?: string;
  requiresSN?: boolean;
  requiresUsername?: boolean;
  requiresEmail?: boolean;
  downloadLink?: string;
  isAvailable?: boolean;
  sortOrder?: number;
  hideQuantity?: boolean;
  apiProvider?: 'gsmmanager';
  apiServiceId?: string;
  apiServiceType?: 'IMEI' | 'SERVER' | 'REMOTE';
  apiCostUsd?: number;
  apiGroupName?: string;
}

export interface Order {
  id: number;
  productName: string;
  productImage: string;
  category: Product['category'];
  priceUsd: number;
  quantity: number;
  totalPrice: string;
  status: OrderStatus;
  timestamp: number;
  paymentType: PaymentType;
  details: {
    sn?: string;
    username?: string;
    email?: string;
    whatsappNumber?: string;
    remoteTool?: RemoteTool;
    ultraId?: string;
    anyDeskId?: string;
    size?: string;
  };
  apiProvider?: 'gsmmanager';
  apiServiceId?: string;
  apiReferenceId?: string;
  apiStatus?: string;
  apiReply?: string;
}

export interface GsmApiSettings {
  enabled: boolean;
  apiUrl: string;
  markupPercent: number;
  markupFixedUsd: number;
  autoSubmitOnAccept: boolean;
  defaultCategory: Product['category'];
  updatedAt?: number;
}

export interface GsmServiceItem {
  serviceId: string;
  groupName: string;
  name: string;
  priceUsd: number;
  time: string;
  serviceType: 'IMEI' | 'SERVER' | 'REMOTE';
  minQnt: number;
  maxQnt: number;
  requiresSN: boolean;
  requiresUsername: boolean;
  requiresEmail: boolean;
  info: string;
}

export type Language = 'ar' | 'en';
export type Currency = 'USD' | 'EGP';
export type OrderStatus = 'pending' | 'accepted' | 'rejected';
export type RemoteTool = 'ultra' | 'anydesk';
export type PaymentType = 'vodafone' | 'binance' | 'instapay';
