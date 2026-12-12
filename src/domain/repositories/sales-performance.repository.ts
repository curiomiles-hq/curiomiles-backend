export interface DestinationBookingMetrics {
  destination: string;
  bookings: number;
  revenue: number;
}

export interface LeadSalespersonMetrics {
  userId: string;
  name: string;
  assignedLeads: number;
  wonLeads: number;
}

export interface BookingSalespersonMetrics {
  userId: string;
  name: string;
  bookings: number;
  revenue: number;
}

export interface SalesPerformanceSnapshot {
  totalLeads: number;
  assignedLeads: number;
  wonLeads: number;
  totalBookings: number;
  totalRevenue: number;
  destinations: DestinationBookingMetrics[];
  leadSalespeople: LeadSalespersonMetrics[];
  bookingSalespeople: BookingSalespersonMetrics[];
}

export interface SalesPerformanceRepository {
  getSnapshot(): Promise<SalesPerformanceSnapshot>;
}
