import { Schema, model } from 'mongoose';

const stayPhotoSchema = new Schema(
  {
    url: { type: String, required: true },
    tag: { type: String, required: true },
    alt: { type: String, default: null },
  },
  { _id: false },
);

const staySchema = new Schema(
  {
    name: { type: String, required: true },
    destinationId: { type: String, default: null, index: true },
    destination: { type: String, required: true },
    locationId: { type: String, default: null, index: true },
    location: { type: String, default: '' },
    typeId: { type: String, required: true, index: true },
    hotelCategoryId: { type: String, required: true, index: true },
    starRating: { type: Number, required: true },
    roomOptionIds: { type: [String], default: [], index: true },
    mapPinUrl: { type: String, default: '' },
    amenityIds: { type: [String], default: [], index: true },
    photos: { type: [stayPhotoSchema], default: [] },
    status: { type: String, required: true, default: 'Active' },
    vendorPocName: { type: String, required: true },
    vendorPocCountryCode: { type: String, required: true },
    vendorPocNumber: { type: String, required: true },
  },
  { collection: 'supply_stays', timestamps: true },
);

export const StayModel = model('Stay', staySchema);
