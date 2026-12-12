import { FreshLead } from '../domain/entities/fresh-lead.entity.js';
import { Opportunity } from '../domain/entities/opportunity.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import {
  toPersistenceFreshLead,
  toPersistenceOpportunity,
} from '../infrastructure/database/mongoose/mappers/crm.mapper.js';
import {
  CrmFreshLeadModel,
  CrmOpportunityModel,
} from '../infrastructure/database/mongoose/models/crm.models.js';
import { createLogger } from '../infrastructure/logging/logger.js';

interface SampleLead {
  id: string;
  name: string;
  phoneNumber: string;
  destination: string;
  email: string;
  minutesAgo: number;
  leadSourceUrl: string;
  leadSourcePosition: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmId: string;
  ad: string;
  adId: string;
  adName: string;
  campaignId: string;
  campaignName: string;
  campaignType: string;
}

const SAMPLE_LEADS: SampleLead[] = [
  {
    id: '08fc17a6-dd8e-4dfe-8b66-cc8b618e92bb',
    name: 'Aarav Mehta',
    phoneNumber: '+91 98765 43210',
    destination: 'Maldives',
    email: 'aarav.mehta@example.com',
    minutesAgo: 8,
    leadSourceUrl: 'https://curiomiles.com/honeymoon/maldives',
    leadSourcePosition: 'Hero enquiry form',
    utmSource: 'google',
    utmMedium: 'cpc',
    utmCampaign: 'honeymoon-maldives-2027',
    utmTerm: 'maldives honeymoon package',
    utmId: 'utm_8f21',
    ad: 'Maldives Honeymoon',
    adId: 'ad_4012',
    adName: 'Overwater Villa Escape',
    campaignId: 'cmp_7710',
    campaignName: 'Maldives Honeymoon 2027',
    campaignType: 'search',
  },
  {
    id: 'c1d0373e-1804-4814-990d-5f3dce941e4a',
    name: 'Sophia Williams',
    phoneNumber: '+44 7700 900123',
    destination: 'Bali',
    email: 'sophia.williams@example.com',
    minutesAgo: 24,
    leadSourceUrl: 'https://instagram.com/p/curiomiles-bali',
    leadSourcePosition: 'Instagram bio link',
    utmSource: 'instagram',
    utmMedium: 'social',
    utmCampaign: 'bali-reels-q4',
    utmTerm: '',
    utmId: 'utm_ig_bali',
    ad: 'Bali Reel',
    adId: 'ig_ad_8821',
    adName: 'Bali Jungle & Beach Reel',
    campaignId: 'ig_cmp_5501',
    campaignName: 'Bali Social Push',
    campaignType: 'social',
  },
  {
    id: 'c976ac6e-53be-4ec5-8bd2-ff84ab6258b0',
    name: 'Rohan Kapoor',
    phoneNumber: '+91 99887 76655',
    destination: 'Switzerland',
    email: 'rohan.kapoor@example.com',
    minutesAgo: 52,
    leadSourceUrl: 'https://curiomiles.com/europe/switzerland',
    leadSourcePosition: 'Search ad sitelink',
    utmSource: 'google',
    utmMedium: 'cpc',
    utmCampaign: 'europe-summer-2027',
    utmTerm: 'switzerland tour package',
    utmId: 'utm_fam_33',
    ad: 'Switzerland Family Tour',
    adId: 'ad_5520',
    adName: 'Swiss Alps Family Escape',
    campaignId: 'cmp_8812',
    campaignName: 'Europe Summer 2027',
    campaignType: 'search',
  },
  {
    id: '34efef15-3b0d-4465-8d21-d76788aaebb1',
    name: 'Emma Johnson',
    phoneNumber: '+1 415 555 0188',
    destination: 'Japan',
    email: 'emma.johnson@example.com',
    minutesAgo: 95,
    leadSourceUrl: 'https://facebook.com/curiomiles/leads',
    leadSourcePosition: 'Facebook instant form',
    utmSource: 'facebook',
    utmMedium: 'paid_social',
    utmCampaign: 'japan-cherry-blossom',
    utmTerm: 'japan spring tour',
    utmId: 'fb_utm_21',
    ad: 'Japan Cherry Blossom',
    adId: 'fb_ad_9011',
    adName: 'Japan Spring Escape',
    campaignId: 'fb_cmp_6612',
    campaignName: 'Japan Cherry Blossom 2027',
    campaignType: 'lead_gen',
  },
  {
    id: 'bf94242f-da86-4356-8ab9-68a34105380b',
    name: 'Kabir Shah',
    phoneNumber: '+91 91234 56780',
    destination: 'Dubai',
    email: 'kabir.shah@example.com',
    minutesAgo: 140,
    leadSourceUrl: 'https://wa.me/919000000000',
    leadSourcePosition: 'WhatsApp campaign button',
    utmSource: 'whatsapp',
    utmMedium: 'messaging',
    utmCampaign: 'dubai-weekend',
    utmTerm: '',
    utmId: '',
    ad: '',
    adId: '',
    adName: '',
    campaignId: 'wa_cmp_102',
    campaignName: 'Dubai Weekend Offer',
    campaignType: 'messaging',
  },
  {
    id: '312b3465-e55d-4614-9d05-8caf2450cd3c',
    name: 'Ananya Rao',
    phoneNumber: '+91 90000 11223',
    destination: 'Kerala',
    email: 'ananya.rao@example.com',
    minutesAgo: 2 * 24 * 60,
    leadSourceUrl: 'https://curiomiles.com/india/kerala-backwaters',
    leadSourcePosition: 'Organic destination page',
    utmSource: 'google',
    utmMedium: 'organic',
    utmCampaign: '',
    utmTerm: 'kerala backwaters package',
    utmId: '',
    ad: '',
    adId: '',
    adName: '',
    campaignId: '',
    campaignName: '',
    campaignType: '',
  },
  {
    id: '9f26488b-8fbb-4932-8a62-fb7355384085',
    name: 'Liam Brown',
    phoneNumber: '+44 7700 900456',
    destination: 'Italy',
    email: 'liam.brown@example.com',
    minutesAgo: 5 * 24 * 60,
    leadSourceUrl: 'https://curiomiles.com/newsletter',
    leadSourcePosition: 'Newsletter footer CTA',
    utmSource: 'newsletter',
    utmMedium: 'email',
    utmCampaign: 'italy-rail-journeys',
    utmTerm: '',
    utmId: 'nl_2027_03',
    ad: '',
    adId: '',
    adName: '',
    campaignId: 'nl_cmp_312',
    campaignName: 'Italy by Rail',
    campaignType: 'email',
  },
  {
    id: '4ef89c32-f42a-4095-8de1-bd02662cb038',
    name: 'Neha Verma',
    phoneNumber: '+91 98111 22334',
    destination: 'Andaman Islands',
    email: 'neha.verma@example.com',
    minutesAgo: 10 * 24 * 60,
    leadSourceUrl: 'https://curiomiles.com/partners/referral',
    leadSourcePosition: 'Partner referral link',
    utmSource: 'referral',
    utmMedium: 'partner',
    utmCampaign: 'andaman-island-escapes',
    utmTerm: '',
    utmId: 'ref_934',
    ad: '',
    adId: '',
    adName: '',
    campaignId: 'ref_cmp_09',
    campaignName: 'Andaman Partner Program',
    campaignType: 'referral',
  },
  {
    id: '33a39882-f39c-481e-a2be-7cc4929ea2ee',
    name: 'Lucas Martin',
    phoneNumber: '+33 6 12 34 56 78',
    destination: 'France',
    email: 'lucas.martin@example.com',
    minutesAgo: 20 * 24 * 60,
    leadSourceUrl: 'https://curiomiles.com/europe/france',
    leadSourcePosition: 'Google search result',
    utmSource: 'google',
    utmMedium: 'organic',
    utmCampaign: 'france-heritage',
    utmTerm: 'france heritage tours',
    utmId: '',
    ad: '',
    adId: '',
    adName: '',
    campaignId: '',
    campaignName: '',
    campaignType: '',
  },
  {
    id: 'f4a11478-508d-4580-a8c4-b281815d2000',
    name: 'Ishita Singh',
    phoneNumber: '+91 98700 44556',
    destination: 'Bhutan',
    email: 'ishita.singh@example.com',
    minutesAgo: 760,
    leadSourceUrl: 'https://curiomiles.com/himalayas/bhutan',
    leadSourcePosition: 'Exit intent popup',
    utmSource: 'google',
    utmMedium: 'cpc',
    utmCampaign: 'himalaya-escapes',
    utmTerm: 'bhutan cultural tour',
    utmId: 'utm_him_7',
    ad: 'Bhutan Cultural Journey',
    adId: 'ad_7721',
    adName: 'Bhutan Culture & Valleys',
    campaignId: 'cmp_9921',
    campaignName: 'Himalaya Escapes 2027',
    campaignType: 'display',
  },
];

const SAMPLE_OPPORTUNITIES = [
  {
    id: '5395efbc-cae5-47d0-ba17-49d0e4eef351',
    name: 'Maldives Honeymoon - Aarav Mehta',
    contactName: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phoneNumber: '+91 98765 43210',
    destination: 'Maldives',
    estimatedValue: 450_000,
    stage: 'qualified' as const,
    notes: 'Interested in a 6-night overwater villa stay for two.',
    hoursAgo: 5,
  },
  {
    id: 'f94e4484-01f4-493a-bf3e-9610d12e24f5',
    name: 'Switzerland Family Escape - Rohan Kapoor',
    contactName: 'Rohan Kapoor',
    email: 'rohan.kapoor@example.com',
    phoneNumber: '+91 99887 76655',
    destination: 'Switzerland',
    estimatedValue: 780_000,
    stage: 'proposal' as const,
    notes: 'Family of four, July travel window, proposal shared.',
    hoursAgo: 26,
  },
];

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when configuration comes from the process environment.
  }

  const env = loadEnv();
  const logger = createLogger(env);
  const now = new Date();

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  await Promise.all([CrmFreshLeadModel.init(), CrmOpportunityModel.init()]);

  let leadsCreated = 0;
  let leadsSkipped = 0;
  let opportunitiesCreated = 0;
  let opportunitiesSkipped = 0;

  try {
    for (const sample of SAMPLE_LEADS) {
      const createdAt = new Date(now.getTime() - sample.minutesAgo * 60_000);
      const lead = FreshLead.create({
        id: sample.id,
        now: createdAt,
        leadInfo: {
          name: sample.name,
          phoneNumber: sample.phoneNumber,
          destination: sample.destination,
          email: sample.email,
          autoLeadCreationTime: createdAt.toISOString(),
        },
        leadSource: {
          leadSourceUrl: sample.leadSourceUrl,
          leadSourcePosition: sample.leadSourcePosition,
        },
        leadUtmSource: {
          utmSource: sample.utmSource,
          utmMedium: sample.utmMedium,
          utmCampaign: sample.utmCampaign,
          utmTerm: sample.utmTerm,
          utmId: sample.utmId,
          ad: sample.ad,
          adId: sample.adId,
          adName: sample.adName,
          campaignId: sample.campaignId,
          campaignName: sample.campaignName,
          campaignType: sample.campaignType,
        },
      });

      const result = await CrmFreshLeadModel.updateOne(
        { _id: lead.id },
        { $setOnInsert: toPersistenceFreshLead(lead) },
        { upsert: true },
      ).exec();

      if (result.upsertedCount > 0) {
        leadsCreated += 1;
      } else {
        leadsSkipped += 1;
      }
    }

    for (const sample of SAMPLE_OPPORTUNITIES) {
      const createdAt = new Date(now.getTime() - sample.hoursAgo * 3_600_000);
      const opportunity = Opportunity.create({
        id: sample.id,
        now: createdAt,
        name: sample.name,
        contactName: sample.contactName,
        email: sample.email,
        phoneNumber: sample.phoneNumber,
        destination: sample.destination,
        estimatedValue: sample.estimatedValue,
        stage: sample.stage,
        notes: sample.notes,
      });

      const result = await CrmOpportunityModel.updateOne(
        { _id: opportunity.id },
        { $setOnInsert: toPersistenceOpportunity(opportunity) },
        { upsert: true },
      ).exec();

      if (result.upsertedCount > 0) {
        opportunitiesCreated += 1;
      } else {
        opportunitiesSkipped += 1;
      }
    }

    logger.info(
      {
        leadsCreated,
        leadsSkipped,
        opportunitiesCreated,
        opportunitiesSkipped,
      },
      'CRM sample seed complete.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed CRM sample data.', error);
  process.exit(1);
});
