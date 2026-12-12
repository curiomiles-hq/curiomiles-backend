import mongoose from 'mongoose';

export interface ConnectToDatabaseOptions {
  url: string;
  name: string;
}

export async function connectToDatabase({ url, name }: ConnectToDatabaseOptions): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(url, { dbName: name });
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect();
}
