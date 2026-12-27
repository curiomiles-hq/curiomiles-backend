import { Schema, model } from 'mongoose';

const importErrorSchema = new Schema(
  {
    stage: { type: String, required: true },
    file: { type: String, default: '' },
    line: { type: Number, default: null },
    geonameId: { type: Number, default: null },
    message: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { _id: false },
);

const importJobSchema = new Schema(
  {
    source: { type: String, enum: ['geonames'], required: true, default: 'geonames' },
    countryCode: { type: String, required: true, uppercase: true, index: true },
    dryRun: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'completed_with_errors', 'failed'],
      required: true,
      default: 'queued',
      index: true,
    },
    stage: { type: String, default: 'queued' },
    totalRecords: { type: Number, default: 0 },
    processedRecords: { type: Number, default: 0 },
    insertedRecords: { type: Number, default: 0 },
    updatedRecords: { type: Number, default: 0 },
    skippedRecords: { type: Number, default: 0 },
    failedRecords: { type: Number, default: 0 },
    stageTotalRecords: { type: Number, default: 0 },
    stageProcessedRecords: { type: Number, default: 0 },
    startTime: { type: String, default: null },
    completionTime: { type: String, default: null },
    errorLog: { type: [importErrorSchema], default: [] },
    retryOf: { type: String, default: null },
    createdBy: { type: String, default: null },
  },
  { collection: 'importJobs', timestamps: true },
);

importJobSchema.index({ status: 1, createdAt: -1 });
importJobSchema.index({ countryCode: 1, createdAt: -1 });

export const ImportJobModel = model('ImportJob', importJobSchema);
