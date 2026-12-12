/**
 * Public representation of a user. Deliberately excludes the password hash.
 */
export interface UserDTO {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedUsersDTO {
  data: UserDTO[];
  meta: {
    total: number;
    limit: number;
    offset: number;
  };
}
