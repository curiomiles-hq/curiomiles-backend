import type {
  DestinationPerformanceDTO,
  SalesPerformanceDTO,
  SalespersonPerformanceDTO,
} from '../../dtos/crm.dto.js';
import type { SalesPerformanceRepository } from '../../../domain/repositories/sales-performance.repository.js';

function conversionRate(wonLeads: number, totalLeads: number): number {
  if (totalLeads === 0) {
    return 0;
  }
  return Math.round((wonLeads / totalLeads) * 1_000) / 10;
}

export class GetSalesPerformanceUseCase {
  constructor(private readonly performance: SalesPerformanceRepository) {}

  async execute(): Promise<SalesPerformanceDTO> {
    const snapshot = await this.performance.getSnapshot();
    const salespeople = new Map<string, SalespersonPerformanceDTO>();

    const getSalesperson = (userId: string, name: string): SalespersonPerformanceDTO => {
      const existing = salespeople.get(userId);
      if (existing) {
        if (!existing.name && name) {
          existing.name = name;
        }
        return existing;
      }

      const created: SalespersonPerformanceDTO = {
        userId,
        name,
        assignedLeads: 0,
        wonLeads: 0,
        conversionRate: 0,
        bookings: 0,
        revenue: 0,
      };
      salespeople.set(userId, created);
      return created;
    };

    for (const lead of snapshot.leadSalespeople) {
      const salesperson = getSalesperson(lead.userId, lead.name);
      salesperson.assignedLeads += lead.assignedLeads;
      salesperson.wonLeads += lead.wonLeads;
    }

    for (const booking of snapshot.bookingSalespeople) {
      const salesperson = getSalesperson(booking.userId, booking.name);
      salesperson.bookings += booking.bookings;
      salesperson.revenue += booking.revenue;
    }

    const destinationMap = new Map<string, DestinationPerformanceDTO>();
    for (const destination of snapshot.destinations) {
      const name = destination.destination.trim() || 'Unspecified';
      const existing = destinationMap.get(name);
      if (existing) {
        existing.bookings += destination.bookings;
        existing.revenue += destination.revenue;
      } else {
        destinationMap.set(name, { ...destination, destination: name });
      }
    }

    return {
      totals: {
        totalLeads: snapshot.totalLeads,
        assignedLeads: snapshot.assignedLeads,
        wonLeads: snapshot.wonLeads,
        conversionRate: conversionRate(snapshot.wonLeads, snapshot.totalLeads),
        totalBookings: snapshot.totalBookings,
        totalRevenue: snapshot.totalRevenue,
      },
      destinations: [...destinationMap.values()].sort(
        (left, right) =>
          right.revenue - left.revenue ||
          right.bookings - left.bookings ||
          left.destination.localeCompare(right.destination),
      ),
      salespeople: [...salespeople.values()]
        .map((salesperson) => ({
          ...salesperson,
          conversionRate: conversionRate(salesperson.wonLeads, salesperson.assignedLeads),
        }))
        .sort(
          (left, right) =>
            right.revenue - left.revenue ||
            right.bookings - left.bookings ||
            right.wonLeads - left.wonLeads ||
            right.assignedLeads - left.assignedLeads ||
            left.name.localeCompare(right.name),
        ),
    };
  }
}
