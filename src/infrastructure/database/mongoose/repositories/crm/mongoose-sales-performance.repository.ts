import type { PipelineStage } from 'mongoose';

import type {
  BookingSalespersonMetrics,
  DestinationBookingMetrics,
  LeadSalespersonMetrics,
  SalesPerformanceRepository,
  SalesPerformanceSnapshot,
} from '../../../../../domain/repositories/sales-performance.repository.js';
import { CrmFreshLeadModel } from '../../models/crm.models.js';

interface PerformanceFacets {
  totals: Array<{
    totalLeads: number;
    assignedLeads: number;
    wonLeads: number;
  }>;
  bookingTotals: Array<{
    totalBookings: number;
    totalRevenue: number;
  }>;
  destinations: Array<{
    _id: string;
    bookings: number;
    revenue: number;
  }>;
  leadSalespeople: Array<{
    _id: string;
    name: string;
    assignedLeads: number;
    wonLeads: number;
  }>;
  bookingSalespeople: Array<{
    _id: string;
    name: string;
    bookings: number;
    revenue: number;
  }>;
}

const PERFORMANCE_PIPELINE: PipelineStage[] = [
  {
    $facet: {
      totals: [
        {
          $group: {
            _id: null,
            totalLeads: { $sum: 1 },
            assignedLeads: {
              $sum: { $cond: [{ $ne: ['$assignedTo', null] }, 1, 0] },
            },
            wonLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'won'] }, 1, 0] },
            },
          },
        },
      ],
      bookingTotals: [
        { $unwind: '$bookings' },
        {
          $group: {
            _id: null,
            totalBookings: { $sum: 1 },
            totalRevenue: { $sum: { $ifNull: ['$bookings.amount', 0] } },
          },
        },
      ],
      destinations: [
        { $unwind: '$bookings' },
        {
          $group: {
            _id: { $ifNull: ['$bookings.destination', ''] },
            bookings: { $sum: 1 },
            revenue: { $sum: { $ifNull: ['$bookings.amount', 0] } },
          },
        },
      ],
      leadSalespeople: [
        { $match: { assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo.userId',
            name: { $first: '$assignedTo.name' },
            assignedLeads: { $sum: 1 },
            wonLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'won'] }, 1, 0] },
            },
          },
        },
      ],
      bookingSalespeople: [
        { $unwind: '$bookings' },
        {
          $group: {
            _id: '$bookings.createdBy.userId',
            name: { $first: '$bookings.createdBy.name' },
            bookings: { $sum: 1 },
            revenue: { $sum: { $ifNull: ['$bookings.amount', 0] } },
          },
        },
      ],
    },
  },
];

export class MongooseSalesPerformanceRepository implements SalesPerformanceRepository {
  async getSnapshot(): Promise<SalesPerformanceSnapshot> {
    const [facets] =
      await CrmFreshLeadModel.aggregate<PerformanceFacets>(PERFORMANCE_PIPELINE).exec();

    const totals = facets?.totals[0];
    const bookingTotals = facets?.bookingTotals[0];

    return {
      totalLeads: totals?.totalLeads ?? 0,
      assignedLeads: totals?.assignedLeads ?? 0,
      wonLeads: totals?.wonLeads ?? 0,
      totalBookings: bookingTotals?.totalBookings ?? 0,
      totalRevenue: bookingTotals?.totalRevenue ?? 0,
      destinations: (facets?.destinations ?? []).map((row): DestinationBookingMetrics => ({
        destination: row._id ?? '',
        bookings: row.bookings,
        revenue: row.revenue,
      })),
      leadSalespeople: (facets?.leadSalespeople ?? []).map((row): LeadSalespersonMetrics => ({
        userId: row._id,
        name: row.name ?? '',
        assignedLeads: row.assignedLeads,
        wonLeads: row.wonLeads,
      })),
      bookingSalespeople: (facets?.bookingSalespeople ?? []).map(
        (row): BookingSalespersonMetrics => ({
          userId: row._id,
          name: row.name ?? '',
          bookings: row.bookings,
          revenue: row.revenue,
        }),
      ),
    };
  }
}
