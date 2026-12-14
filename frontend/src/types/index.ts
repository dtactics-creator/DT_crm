export interface AuditFields {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface MasterItem extends AuditFields {
  category: string;
  label: string;
  value: string;
  color: string | null;
  symbol?: string | null;
  sort_order: number;
  is_active: boolean;
  description?: string | null;
  percent?: number | null;
  gst_percent?: number | null;
}

export interface Role extends AuditFields {
  name: string;
  type: string;
  description: string | null;
  status: string;
}

export interface Template extends AuditFields {
  title: string;
  category: string;
  channel: string;
  body: string;
  status: string;
  sort_order: number;
}

export interface ProjectUrl {
  id?: string;
  type: string;
  url: string;
  tracking_enabled?: boolean;
  tracking_token?: string;
  first_opened_at?: string | null;
  last_opened_at?: string | null;
  total_visits?: number;
  unique_visitors?: number;
  unique_pages?: number;
}

export interface UrlVisit {
  id: string;
  lead_id: string;
  lead_url_id: string;
  tracking_token: string;
  session_id: string;
  visited_at: string;
  full_url?: string | null;
  path: string;
  ip_address?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string | null;
  device_type?: string | null;
  operating_system?: string | null;
  browser?: string | null;
  user_agent?: string | null;
  referrer?: string | null;
  duration_seconds?: number;
}

export interface UrlPageView {
  id: string;
  visit_id?: string | null;
  lead_id: string;
  lead_url_id: string;
  tracking_token: string;
  session_id: string;
  path: string;
  full_url?: string | null;
  viewed_at: string;
  duration_seconds: number;
  referrer?: string | null;
}

export interface UrlPathAnalytics {
  path: string;
  views: number;
  first_viewed: string;
  last_viewed: string;
  avg_duration_seconds: number;
}

export interface LeadUrlAnalytics {
  lead: {
    id: string;
    lead_no: string | null;
    customer_name: string;
    company: string | null;
  };
  url: ProjectUrl;
  summary: {
    first_opened_at: string | null;
    last_opened_at: string | null;
    total_visits: number;
    unique_visitors: number;
    unique_pages: number;
  };
  pages: UrlPathAnalytics[];
  visits: UrlVisit[];
}

export interface Employee extends AuditFields {
  employee_name: string;
  role: string;
  phone: string | null;
  email: string;
  status: string;
}

export interface Lead extends AuditFields {
  lead_no: string | null;
  customer_name: string;
  company: string | null;
  sales_manager_id: string | null;
  assigned_employee_id: string | null;
  source_person: string | null;
  primary_phone: string | null;
  secondary_phone: string | null;
  tertiary_phone: string | null;
  primary_email: string | null;
  secondary_email: string | null;
  project_type: string | null;
  source: string;
  industry: string | null;
  budget: number;
  status: string;
  priority: string;
  lead_received_date: string | null;
  next_follow_up: string | null;
  address: string | null;
  remarks: string | null;
  converted_project_id: string | null;
  converted_at: string | null;
  urls?: ProjectUrl[];
  sales_manager?: Employee | null;
  assigned_employee?: Employee | null;
}

export interface Project extends AuditFields {
  project_no: string | null;
  project_name: string;
  client: string;
  client_id?: string | null;
  lead_id: string | null;
  lead_no: string | null;
  project_type: string | null;
  industry: string | null;
  project_manager_id: string | null;
  assigned_employee_id: string | null;
  technology_stack: string[];
  urls: ProjectUrl[];
  project_cost: number;
  status: string;
  priority: string;
  progress: number;
  start_date: string | null;
  expected_delivery: string | null;
  next_follow_up: string | null;
  remarks: string | null;
  manager?: Employee | null;
  assigned_employee?: Employee | null;
  lead_coordinator?: Employee | null;
  lead?: { id: string; lead_no: string | null; customer_name: string; company: string | null } | null;
}

export interface TaskAttachment {
  name: string;
  url: string;
  size?: number;
}

export interface TaskUpdate {
  id: string;
  task_id: string;
  employee_id: string | null;
  update_note: string;
  status_from: string | null;
  status_to: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface Task extends AuditFields {
  task_no: string | null;
  project_id: string;
  title: string;
  description: string | null;
  module: string | null;
  assigned_employee_id: string | null;
  status: string;
  priority: string;
  start_date: string | null;
  due_date: string | null;
  scheduled_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  estimated_hours: number;
  logged_hours?: number;
  completed_at: string | null;
  attachments: TaskAttachment[];
  additional_notes: string | null;
  assigned_employee?: Employee | null;
  assigned_employee_ids?: string[];
  assigned_employees?: Employee[];
  project?: Partial<Project> | null;
  updates?: TaskUpdate[];
}

export interface TaskTimeLog {
  id: string;
  task_id: string;
  employee_id: string | null;
  log_date: string;
  start_time: string | null;
  end_time: string | null;
  hours: number;
  notes: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface TaskReportData {
  summary: {
    scheduledHours: number;
    estimatedHours: number;
    loggedHours: number;
    utilizationRate: number;
  };
  employeeUtilization: Array<{
    employee_id: string;
    employee_name: string;
    scheduledHours: number;
    estimatedHours: number;
    loggedHours: number;
    utilizationRate: number;
  }>;
  projectVariance: Array<{
    project_id: string;
    project_name: string;
    taskCount: number;
    estimatedHours: number;
    loggedHours: number;
    variance: number;
  }>;
  taskVariance: Array<{
    task_id: string;
    task_no: string | null;
    title: string;
    project_name: string;
    employee_name: string;
    scheduled_date: string | null;
    start_time: string | null;
    end_time: string | null;
    estimatedHours: number;
    loggedHours: number;
    variance: number;
    status: string;
  }>;
}

export interface DashboardStats {
  totalLeads: number;
  newLeads: number;
  newLeadsThisMonth: number;
  wonLeads: number;
  lostLeads: number;
  conversionRate: number;
  pipelineValue: number;
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  onHoldProjects: number;
  totalProjectBudget: number;
  avgProjectProgress: number;
  leadsByStatus: { status: string; count: number; color: string }[];
  leadsBySource: { source: string; count: number; color: string }[];
  projectsByStatus: { status: string; count: number; color: string }[];
  monthlyTrend: { month: string; leads: number; won: number }[];
  recentLeads: Lead[];
  recentProjects: Project[];
}

export interface ReportData {
  summary: {
    leadCount: number;
    wonLeads: number;
    lostLeads: number;
    projectCount: number;
    activeProjects: number;
    completedProjects: number;
  };
  conversionFunnel: { stage: string; count: number; color: string }[];
  sourcePerformance: { source: string; total: number; won: number; value: number }[];
  revenueByType: { type: string; budget: number; count: number }[];
  monthlyRevenue: { month: string; revenue: number; projects: number }[];
  leadValueByStatus: { status: string; value: number; color: string }[];
  employeeLoad: { name: string; leads: number; projects: number }[];
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  username: string | null;
  user_email: string | null;
  user_role: string | null;
  action: string;
  module: string;
  entity: string | null;
  entity_id: string | null;
  description: string | null;
  old_values: Record<string, any> | null;
  new_values: Record<string, any> | null;
  ip_address: string | null;
  user_agent: string | null;
  http_method: string | null;
  endpoint: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface QuotationCharge extends AuditFields {
  service_area_id: string;
  charge_name: string;
  basis: string | null;
  currency: string;
  rate: number;
  sort_order: number;
}

export interface QuotationMilestone extends AuditFields {
  version_id: string;
  label: string;
  description?: string;
  percent: number;
  base_amount?: number;
  gst_percent?: number;
  gst_amount?: number;
  amount: number;
  sort_order: number;
}

export interface QuotationCommercialItem extends AuditFields {
  version_id: string;
  project_type: string | null;
  description: string;
  base_amount: number;
  gst_percent: number;
  gst_amount: number;
  amount_inc_gst: number;
  sort_order: number;
  exclude_from_milestone?: boolean;
}

export interface ServiceArea extends AuditFields {
  version_id: string;
  name: string;
  location: string | null;
  remarks: string | null;
  sort_order: number;
  charges?: QuotationCharge[];
}

export interface QuotationVersion extends AuditFields {
  quotation_id: string;
  version_number: number;
  template: string;
  date: string | null;
  valid_until: string | null;
  enquiry_no: string | null;
  department: string | null;
  service_type: string | null;
  project_type_description: string | null;
  from_location: string | null;
  to_location: string | null;
  customer_name: string | null;
  company: string | null;
  lead_source: string | null;
  lead_status: string | null;
  primary_phone: string | null;
  secondary_phone: string | null;
  tertiary_phone: string | null;
  primary_email: string | null;
  secondary_email: string | null;
  budget: number | null;
  source_person: string | null;
  lead_received_date: string | null;
  address: string | null;
  lead_remarks: string | null;
  currency: string;
  payment_terms: string | null;
  notes: string | null;
  terms: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  grand_total: number;
  is_accepted: boolean;
  service_areas?: ServiceArea[];
  commercial_items?: QuotationCommercialItem[];
  milestones?: QuotationMilestone[];
  quotation?: Partial<Quotation>;
}

export interface Quotation extends AuditFields {
  quotation_no: string;
  lead_id: string | null;
  client_id?: string | null;
  project_id?: string | null;
  status: string;
  lead?: { customer_name: string; company: string | null; lead_no?: string };
  client?: { company_name: string; contact_person: string | null };
  project?: { project_name: string; project_no: string };
  versions?: QuotationVersion[];
}

export interface ClientAmc extends AuditFields {
  client_id: string;
  project_id?: string | null;
  amc_name: string;
  description: string | null;
  amc_amount: number;
  start_date: string | null;
  end_date: string | null;
  renewal_date: string | null;
  status: string;
  notes: string | null;
  project?: { project_name: string };
}

export interface ClientContact extends AuditFields {
  client_id: string;
  full_name: string;
  department: string | null;
  mobile: string | null;
  landline: string | null;
  email: string | null;
  remarks: string | null;
  is_primary: boolean;
}

export interface Client extends AuditFields {
  client_no: string | null;
  customer_name: string | null;
  company_name: string;
  vat_gst_no: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  website: string | null;
  status: string;
  notes: string | null;
  lead_id: string | null;
  project_count?: number;
  projects?: Project[];
  amcs?: ClientAmc[];
  contacts?: ClientContact[];
  lead?: Lead;
  quotations?: any[];
  audit_logs?: any[];
}

export interface CompetitionReward {
  place: number;
  title: string;
  amount?: string;
  description?: string;
}

export interface Competition extends AuditFields {
  competition_no?: string | null;
  name: string;
  slug: string;
  subdomain?: string | null;
  custom_domain?: string | null;
  category: string;
  type: string;
  description?: string | null;
  description_ta?: string | null;
  rules?: string | null;
  rules_ta?: string | null;
  eligibility?: string | null;
  eligibility_ta?: string | null;
  banner_url?: string | null;
  logo_url?: string | null;
  primary_color?: string | null;
  project_id?: string | null;
  campaign_id?: string | null;
  registration_start_date?: string | null;
  registration_end_date?: string | null;
  submission_start_date?: string | null;
  submission_end_date?: string | null;
  voting_start_date?: string | null;
  voting_end_date?: string | null;
  max_entries_per_participant: number;
  allowed_formats: string[];
  max_file_size_mb: number;
  winner_selection_method: string;
  tie_breaker_rule: string;
  status: 'draft' | 'scheduled' | 'active' | 'voting_closed' | 'completed' | 'archived';
  rewards?: CompetitionReward[];
  metadata?: Record<string, any>;
  created_by?: string | null;
  project?: { id: string; project_no?: string; project_name: string; client?: string };
  campaign?: { id: string; title: string; type?: string };
  total_participants?: number;
  total_submissions?: number;
  total_likes?: number;
}

export interface CompetitionRegistration extends AuditFields {
  competition_id: string;
  user_id?: string | null;
  participant_name: string;
  email: string;
  phone?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  status: 'active' | 'suspended' | 'withdrawn';
  suspension_reason?: string | null;
  social_profiles?: Record<string, string>;
  registered_at: string;
  submission_count?: number;
  report_count?: number;
}

export interface CompetitionSubmission extends AuditFields {
  submission_no?: string;
  competition_id: string;
  registration_id: string;
  participant_id?: string | null;
  title: string;
  description?: string | null;
  media_type: 'image' | 'video';
  media_url: string;
  thumbnail_url?: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'removed';
  moderated_by?: string | null;
  moderator_name?: string | null;
  moderated_at?: string | null;
  rejection_reason?: string | null;
  likes_count: number;
  comments_count: number;
  views_count: number;
  jury_score?: number;
  rank?: number;
  is_winner?: boolean;
  participant_name?: string;
  participant_email?: string;
  participant_avatar?: string;
  participant_status?: string;
}

export interface CompetitionComment {
  id: string;
  competition_id: string;
  submission_id: string;
  user_id?: string | null;
  author_name: string;
  author_email: string;
  author_avatar?: string | null;
  comment_text: string;
  status: string;
  created_at: string;
}

export interface CompetitionReport {
  id: string;
  competition_id: string;
  target_type: 'submission' | 'participant' | 'comment';
  target_id: string;
  reported_by_email?: string | null;
  reason: string;
  details?: string | null;
  status: 'pending' | 'reviewed' | 'dismissed' | 'action_taken';
  action_taken?: string | null;
  reviewed_by?: string | null;
  reviewer_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface CompetitionWinner {
  id: string;
  competition_id: string;
  place: number;
  prize_title: string;
  prize_amount?: string | null;
  submission_id?: string | null;
  submission_title?: string;
  media_url?: string;
  media_type?: string;
  registration_id?: string | null;
  participant_name: string;
  participant_avatar?: string;
  final_likes: number;
  final_score: number;
  announced_at: string;
  published_by?: string | null;
  notes?: string | null;
}

export interface CompetitionDashboardStats {
  total_registrations: number;
  total_participants: number;
  total_submissions: number;
  approved_submissions: number;
  pending_submissions: number;
  rejected_submissions: number;
  total_likes: number;
  total_comments: number;
  total_views: number;
  pending_reports: number;
  topSubmissions: CompetitionSubmission[];
  recentActivities: {
    id: string;
    activity_type: string;
    actor_name?: string;
    actor_email?: string;
    description: string;
    created_at: string;
  }[];
  winners: CompetitionWinner[];
}
