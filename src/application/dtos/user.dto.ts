export interface UserDTO {
  id: string;
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designation: string;
  department: string;
}

export interface UserListFacetsDTO {
  departments: string[];
  designations: string[];
}

export interface UserListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  facets: UserListFacetsDTO;
}
