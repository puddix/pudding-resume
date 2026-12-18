export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  avatar: string;
  role: string;
  status: string;
  created_at: string;
  last_login_at: string;
  resume_count: number;
  max_resumes: number;
  export_count: number;
  daily_limit_tokens: number;
  monthly_limit_tokens: number;
  deleted_at: string;
}

export interface AdminUserQuery {
  page?: number;
  size?: number;
  search?: string;
  status?: 'active' | 'deleted' | '';
  role?: 'admin' | 'user' | '';
  sort?: 'username' | 'created_at' | 'last_login_at';
  direction?: 'asc' | 'desc';
}

export interface AdminUserListResponse {
  users: AdminUserItem[];
  total: number;
  page: number;
  size: number;
}

export interface UpdateUserQuotaRequest {
  max_resumes?: number;
  export_count?: number;
  daily_limit_tokens?: number;
  monthly_limit_tokens?: number;
}
