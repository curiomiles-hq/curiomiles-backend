import type { NamedRefDTO } from './ref.dto.js';

export interface UserDTO {
  id: string;
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designation: NamedRefDTO;
  department: NamedRefDTO;
}

export interface UserListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
